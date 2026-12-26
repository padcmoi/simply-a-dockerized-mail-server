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

export function parseAutorouteRules(text: string) {
  const lines = text.split("\n").map((line) => line.replace(/\r$/, ""));
  const rules: AutorouteRule[] = [];
  lines.forEach((line, index) => {
    if (!line.startsWith(RULE_MARKER) || !line.endsWith("]")) return;
    const label = line.slice(RULE_MARKER.length, -1);
    const cut = label.lastIndexOf(" ");
    if (cut <= 0) return;
    const sender = label.slice(cut + 1);
    let folder = label.slice(0, cut);
    let test = "";
    let filed = false;
    for (const next of lines.slice(index + 1)) {
      if (next.startsWith("# rule:[")) break;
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
    rules.push({
      sender,
      folder,
      condition: active.toLowerCase() === generated.toLowerCase() ? null : active,
      disabled: active !== test,
    });
  });
  return rules;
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

  async folders(maildir: string) {
    let entries;
    try {
      entries = await readdir(this.home(maildir), { withFileTypes: true });
    } catch (err) {
      if (isMissing(err)) return [];
      throw err;
    }
    const names: string[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(DOVECOT_STATE_PREFIX)) continue;
      const name = decodeMaildirFolder(entry.name);
      if (name !== null && !SYSTEM_FOLDERS.has(name.toLowerCase())) names.push(name);
    }
    return names.sort((a, b) => a.localeCompare(b));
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

  async rules(maildir: string) {
    const home = this.home(maildir);
    const link = join(home, ACTIVE_SCRIPT_LINK);
    let script = link;
    try {
      script = resolve(home, await readlink(link));
    } catch (err) {
      // Anything but a missing link is an active script kept as a plain file.
      if (isMissing(err)) return [];
    }
    const rel = relative(home, script);
    if (rel.startsWith("..") || isAbsolute(rel)) return [];
    try {
      return parseAutorouteRules(await readFile(script, "utf8"));
    } catch (err) {
      if (isMissing(err)) return [];
      throw err;
    }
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

  // The file is written as the owner of the mailbox's home (vmail), the user
  // the Dovecot pipe that reads it runs as.
  async setEnabledFolders(maildir: string, names: string[]) {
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
    const home = this.home(maildir);
    const file = join(home, FOLDERS_FILE);
    const wanted = new Set(names);
    const kept = existing.filter((name) => wanted.has(name));
    if (kept.length === 0) {
      await rm(file, { force: true });
      return this.state(maildir);
    }
    const owner = await stat(home);
    const created = await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    if (created !== undefined) await chown(dirname(file), owner.uid, owner.gid);
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, `${kept.join("\n")}\n`, { mode: 0o600 });
    await chown(tmp, owner.uid, owner.gid);
    await rename(tmp, file);
    return this.state(maildir);
  }
}
