import { HttpStatus, Injectable } from "@nestjs/common";
import { chown, mkdir, readdir, readFile, readlink, rename, rm, stat, writeFile } from "fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "path";
import { ApiError } from "../common/api-error";
import { decodeMaildirFolder } from "./modified-utf7";

// The list images/dovecot/conf/sieve/auto-route.sieve stops on, compared the
// same case-insensitive way: a move into one of them never writes a rule.
const SYSTEM_FOLDERS = new Set(["inbox", "drafts", "sent", "junk", "trash", "archive", "archives", "keep"]);
// Dovecot's own state at the Maildir++ root (.dovecot.lda-dupes.locks) is a
// directory named like a folder.
const DOVECOT_STATE_PREFIX = ".dovecot.";
// Read by images/dovecot/conf/sieve/bin/auto-route-pipe.sh, one folder per line.
const FOLDERS_FILE = join("sieve", "autoroute.folders");
const ACTIVE_SCRIPT_LINK = ".dovecot.sieve";
const RULE_MARKER = "# rule:[AUTOROUTER ";
const FILEINTO = /fileinto\s+(?::\w+\s+)*"((?:[^"\\]|\\.)*)"/;
// Roundcube keeps a disabled filter by prefixing its test with `false #`.
const DISABLED_PREFIX = /^false\s*#\s*/;

export interface AutorouteRule {
  sender: string;
  folder: string;
  // The condition as the owner rewrote it in Roundcube, null while it is still
  // the generated `address :is "From" "<sender>"`.
  condition: string | null;
  disabled: boolean;
}

function isMissing(err: unknown) {
  return err instanceof Error && "code" in err && err.code === "ENOENT";
}

// Each AUTOROUTER rule with the lines it spans: from its marker to the `}`
// closing its block, the span the Dovecot undo hook removes too.
function autorouteBlocks(lines: string[]) {
  const blocks: { rule: AutorouteRule; start: number; end: number }[] = [];
  lines.forEach((line, index) => {
    if (!line.startsWith(RULE_MARKER) || !line.endsWith("]")) return;
    const label = line.slice(RULE_MARKER.length, -1);
    const cut = label.lastIndexOf(" ");
    if (cut <= 0) return;
    const sender = label.slice(cut + 1);
    let folder = label.slice(0, cut);
    let test = "";
    let filed = false;
    let end = index;
    for (let at = index + 1; at < lines.length; at += 1) {
      const next = lines[at] ?? "";
      if (next.startsWith("# rule:[")) break;
      end = at;
      if (test === "" && next.startsWith("if ")) test = next.slice(3).trim();
      const into = filed ? null : FILEINTO.exec(next);
      if (into?.[1] !== undefined) {
        folder = into[1].replace(/\\(.)/g, "$1");
        filed = true;
      }
      if (next === "}") break;
    }
    const active = test.replace(DISABLED_PREFIX, "");
    const generated = `allof (address :is "From" "${sender}")`;
    blocks.push({
      rule: {
        sender,
        folder,
        condition: active.toLowerCase() === generated.toLowerCase() ? null : active,
        disabled: active !== test,
      },
      start: index,
      end,
    });
  });
  return blocks;
}

function splitLines(text: string) {
  return text.split("\n").map((line) => line.replace(/\r$/, ""));
}

export function parseAutorouteRules(text: string) {
  return autorouteBlocks(splitLines(text)).map((block) => block.rule);
}

// The script without the AUTOROUTER rules filing into one of `folders`, line
// endings kept as they were (Roundcube writes CRLF).
export function withoutFolderRules(text: string, folders: ReadonlySet<string>) {
  const lines = splitLines(text);
  const dropped = new Set<number>();
  let removed = 0;
  for (const block of autorouteBlocks(lines)) {
    if (!folders.has(block.rule.folder)) continue;
    removed += 1;
    for (let at = block.start; at <= block.end; at += 1) dropped.add(at);
  }
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return { text: lines.filter((_, at) => !dropped.has(at)).join(eol), removed };
}

// A mailbox's auto-routing as its owner manages it: which of its folders take
// auto-routing, and the AUTOROUTER rules its active Sieve script holds. Both
// live in the mailbox itself, next to its mail, so they follow it through a
// backup, a move to another server or its deletion.
@Injectable()
export class AutorouteService {
  private get vhostsRoot() {
    return join(process.env.MAIL_VOLUME_PATH ?? "/var/mail", "vhosts");
  }

  // `maildir` is `<domain>/<local>/` from virtual_users, the mailbox's home.
  private home(maildir: string) {
    const root = this.vhostsRoot;
    const target = resolve(root, maildir);
    const rel = relative(root, target);
    if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) {
      throw new Error(`The mailbox path ${target} is not under ${root}`);
    }
    return target;
  }

  // Every folder of the mailbox, system ones included; null when the mailbox
  // has no home yet (it never received mail).
  private async diskFolders(maildir: string) {
    let entries;
    try {
      entries = await readdir(this.home(maildir), { withFileTypes: true });
    } catch (err) {
      if (isMissing(err)) return null;
      throw err;
    }
    const names: string[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(DOVECOT_STATE_PREFIX)) continue;
      const name = decodeMaildirFolder(entry.name);
      if (name !== null) names.push(name);
    }
    return names;
  }

  async folders(maildir: string) {
    const names = (await this.diskFolders(maildir)) ?? [];
    return names.filter((name) => !SYSTEM_FOLDERS.has(name.toLowerCase())).sort((a, b) => a.localeCompare(b));
  }

  async enabledFolders(maildir: string) {
    try {
      const text = await readFile(join(this.home(maildir), FOLDERS_FILE), "utf8");
      return [...new Set(text.split("\n").map((line) => line.replace(/\r$/, "")))].filter((line) => line !== "");
    } catch (err) {
      if (isMissing(err)) return [];
      throw err;
    }
  }

  // The active Sieve script `.dovecot.sieve` points to, null when the mailbox
  // has none or the link leaves its home.
  private async activeScript(maildir: string) {
    const home = this.home(maildir);
    const link = join(home, ACTIVE_SCRIPT_LINK);
    let script = link;
    try {
      script = resolve(home, await readlink(link));
    } catch (err) {
      // Anything but a missing link is an active script kept as a plain file.
      if (isMissing(err)) return null;
    }
    const rel = relative(home, script);
    return rel.startsWith("..") || isAbsolute(rel) ? null : script;
  }

  async rules(maildir: string) {
    const script = await this.activeScript(maildir);
    if (script === null) return [];
    try {
      return parseAutorouteRules(await readFile(script, "utf8"));
    } catch (err) {
      if (isMissing(err)) return [];
      throw err;
    }
  }

  // Rewritten as its owner (vmail); the compiled `.svbin` beside it is dropped
  // so Dovecot compiles the new script at the next delivery instead of trusting
  // a binary whose mtime may still look current.
  async deleteFolderRules(maildir: string, folders: string[]) {
    if (folders.length === 0) return 0;
    const script = await this.activeScript(maildir);
    if (script === null) return 0;
    let text;
    try {
      text = await readFile(script, "utf8");
    } catch (err) {
      if (isMissing(err)) return 0;
      throw err;
    }
    const next = withoutFolderRules(text, new Set(folders));
    if (next.removed === 0) return 0;
    const owner = await stat(script);
    const tmp = `${script}.${process.pid}.tmp`;
    await writeFile(tmp, next.text, { mode: owner.mode & 0o777 });
    await chown(tmp, owner.uid, owner.gid);
    await rename(tmp, script);
    await rm(script.replace(/\.sieve$/, ".svbin"), { force: true });
    return next.removed;
  }

  async state(maildir: string) {
    const [folders, enabled, rules] = await Promise.all([
      this.folders(maildir),
      this.enabledFolders(maildir),
      this.rules(maildir),
    ]);
    const open = new Set(enabled);
    return {
      folders: folders.map((name) => ({ name, enabled: open.has(name) })),
      rules: rules.map((rule) => ({ ...rule, folderEnabled: open.has(rule.folder) })),
    };
  }

  // A folder deleted or renamed from a mail client leaves AUTOROUTER rules filing
  // into nothing, and its name in the enabled list, where it would come back
  // enabled with a new folder of that name: both go.
  async prune(maildir: string) {
    const onDisk = await this.diskFolders(maildir);
    if (onDisk === null) return { deletedRules: 0, droppedFolders: 0 };
    const existing = new Set([...onDisk, "INBOX"]);
    const isGone = (name: string) => !existing.has(name) && name.toLowerCase() !== "inbox";
    const orphans = [...new Set((await this.rules(maildir)).map((rule) => rule.folder))].filter(isGone);
    const deletedRules = await this.deleteFolderRules(maildir, orphans);

    const enabled = await this.enabledFolders(maildir);
    const userFolders = new Set(await this.folders(maildir));
    const kept = enabled.filter((name) => userFolders.has(name));
    if (kept.length !== enabled.length) await this.writeEnabledFolders(maildir, kept);
    return { deletedRules, droppedFolders: enabled.length - kept.length };
  }

  private async writeEnabledFolders(maildir: string, kept: string[]) {
    const home = this.home(maildir);
    const file = join(home, FOLDERS_FILE);
    if (kept.length === 0) {
      await rm(file, { force: true });
      return;
    }
    const owner = await stat(home);
    const created = await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    if (created !== undefined) await chown(dirname(file), owner.uid, owner.gid);
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, `${kept.join("\n")}\n`, { mode: 0o600 });
    await chown(tmp, owner.uid, owner.gid);
    await rename(tmp, file);
  }

  // The file is written as the owner of the mailbox's home (vmail), the user
  // the Dovecot pipe that reads it runs as. `deleteRulesOf` are the folders the
  // owner switched off: their AUTOROUTER rules go with them.
  async setEnabledFolders(maildir: string, names: string[], deleteRulesOf: string[] = []) {
    const existing = await this.folders(maildir);
    const known = new Set(existing);
    const unknown = names.find((name) => !known.has(name));
    if (unknown !== undefined) {
      throw new ApiError(
        HttpStatus.BAD_REQUEST,
        "autoroute.unknownFolder",
        `${unknown} is not a folder of this mailbox that can take auto-routing`,
        { folder: unknown }
      );
    }
    const wanted = new Set(names);
    await this.writeEnabledFolders(
      maildir,
      existing.filter((name) => wanted.has(name))
    );
    const deletedRules = await this.deleteFolderRules(maildir, deleteRulesOf);
    return { state: await this.state(maildir), deletedRules };
  }
}
