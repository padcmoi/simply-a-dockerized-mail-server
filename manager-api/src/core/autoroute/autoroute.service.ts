import { HttpStatus, Injectable } from "@nestjs/common";
import { randomBytes } from "crypto";
import { chown, mkdir, open, readdir, readFile, readlink, rename, rm, stat, writeFile } from "fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "path";
import { ApiError } from "../common/api-error";
import { withMailboxLock } from "./mailbox-lock";
import { decodeMaildirFolder } from "./modified-utf7";

// The list images/dovecot/conf/sieve/auto-route.sieve stops on, compared the
// same case-insensitive way: a move into one of them never writes a rule.
const SYSTEM_FOLDERS = new Set(["inbox", "drafts", "sent", "junk", "trash", "archive", "archives", "keep"]);
// Dovecot's own state at the Maildir++ root (.dovecot.lda-dupes.locks) is a
// directory named like a folder.
const DOVECOT_STATE_PREFIX = ".dovecot.";
// Read by images/dovecot/conf/sieve/bin/auto-route-pipe.sh, one folder per line.
const FOLDERS_FILE = join("sieve", "autoroute.folders");
// The Dovecot GUID of each folder the rules or the enabled list name, one
// `<guid>\t<name>` per line: a folder renamed from a mail client keeps its GUID
// (the `G` field heading its dovecot-uidlist), which is how its rules follow it.
const GUIDS_FILE = join("sieve", "autoroute.guids");
const UIDLIST_GUID = /\bG([0-9a-f]{32})\b/;
// A folder moved under one of these was thrown away, not renamed: Thunderbird
// deletes a folder by moving it into the Trash, Apple Mail into Deleted Messages.
const DISCARD_FOLDERS = new Set(["trash", "junk", "deleted messages", "deleted items"]);
const ACTIVE_SCRIPT_LINK = ".dovecot.sieve";
const RULE_MARKER = "# rule:[AUTOROUTER ";
const FILEINTO = /fileinto\s+(?::\w+\s+)*"((?:[^"\\]|\\.)*)"/;
const FILEINTO_ALL = new RegExp(FILEINTO.source, "g");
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

export interface PruneReport {
  renamed: { from: string; to: string; senders: string[] }[];
  deleted: { folder: string; senders: string[] }[];
  unlisted: string[];
}

function isMissing(err: unknown) {
  return err instanceof Error && "code" in err && err.code === "ENOENT";
}

function unescapeSieve(value: string) {
  return value.replace(/\\(.)/g, "$1");
}

function sieveString(value: string) {
  return `"${value.replace(/[\\"]/g, "\\$&")}"`;
}

// Two writes of the same file at once, from this process or another, never
// share a temporary file.
function tmpBeside(file: string) {
  return `${file}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
}

async function readOptional(file: string) {
  try {
    return await readFile(file, "utf8");
  } catch (err) {
    if (isMissing(err)) return null;
    throw err;
  }
}

// The first line of a file without reading the rest: a dovecot-uidlist holds a
// line per message.
async function firstLine(file: string) {
  let handle;
  try {
    handle = await open(file, "r");
  } catch (err) {
    if (isMissing(err)) return null;
    throw err;
  }
  try {
    const buffer = Buffer.alloc(512);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead).toString("utf8").split("\n", 1)[0] ?? "";
  } finally {
    await handle.close();
  }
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
        folder = unescapeSieve(into[1]);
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

// The script without the AUTOROUTER rules filing into a `drop` folder, and
// with those filing into a `moves` key filing into its value, marker included;
// line endings kept as they were (Roundcube writes CRLF).
export function rewriteRules(text: string, drop: ReadonlySet<string>, moves: ReadonlyMap<string, string> = new Map()) {
  const lines = splitLines(text);
  const out = [...lines];
  const dropped = new Set<number>();
  const moved: { from: string; to: string; sender: string }[] = [];
  const removed: { folder: string; sender: string }[] = [];
  for (const block of autorouteBlocks(lines)) {
    const { folder, sender } = block.rule;
    if (drop.has(folder)) {
      removed.push({ folder, sender });
      for (let at = block.start; at <= block.end; at += 1) dropped.add(at);
      continue;
    }
    const to = moves.get(folder);
    if (to === undefined) continue;
    moved.push({ from: folder, to, sender });
    out[block.start] = `${RULE_MARKER}${to} ${sender}]`;
    for (let at = block.start + 1; at <= block.end; at += 1) {
      out[at] = (out[at] ?? "").replace(FILEINTO_ALL, (match: string, inner: string) =>
        unescapeSieve(inner) === folder ? `${match.slice(0, match.length - inner.length - 2)}${sieveString(to)}` : match
      );
    }
  }
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  return { text: out.filter((_, at) => !dropped.has(at)).join(eol), moved, removed };
}

export function withoutFolderRules(text: string, folders: ReadonlySet<string>) {
  const next = rewriteRules(text, folders);
  return { text: next.text, removed: next.removed.length };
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

  // Every folder of the mailbox, system ones included, with its Maildir++
  // entry; null when the mailbox has no home yet (it never received mail).
  private async diskFolders(maildir: string) {
    let entries;
    try {
      entries = await readdir(this.home(maildir), { withFileTypes: true });
    } catch (err) {
      if (isMissing(err)) return null;
      throw err;
    }
    const folders = new Map<string, string>();
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith(DOVECOT_STATE_PREFIX)) continue;
      const name = decodeMaildirFolder(entry.name);
      if (name !== null) folders.set(name, entry.name);
    }
    return folders;
  }

  async folders(maildir: string) {
    const names = [...((await this.diskFolders(maildir))?.keys() ?? [])];
    return names.filter((name) => !SYSTEM_FOLDERS.has(name.toLowerCase())).sort((a, b) => a.localeCompare(b));
  }

  async enabledFolders(maildir: string) {
    const text = await readOptional(join(this.home(maildir), FOLDERS_FILE));
    if (text === null) return [];
    return [...new Set(text.split("\n").map((line) => line.replace(/\r$/, "")))].filter((line) => line !== "");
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
    const text = script === null ? null : await readOptional(script);
    return text === null ? [] : parseAutorouteRules(text);
  }

  // Rewritten as its owner (vmail); the compiled `.svbin` beside it is dropped
  // so Dovecot compiles the new script at the next delivery instead of trusting
  // a binary whose mtime may still look current.
  private async writeScript(script: string, text: string) {
    const owner = await stat(script);
    const tmp = tmpBeside(script);
    await writeFile(tmp, text, { mode: owner.mode & 0o777 });
    await chown(tmp, owner.uid, owner.gid);
    await rename(tmp, script);
    await rm(script.replace(/\.sieve$/, ".svbin"), { force: true });
  }

  // Called with the mailbox's lock held.
  private async deleteFolderRules(maildir: string, folders: string[]) {
    if (folders.length === 0) return 0;
    const script = await this.activeScript(maildir);
    const text = script === null ? null : await readOptional(script);
    if (script === null || text === null) return 0;
    const next = withoutFolderRules(text, new Set(folders));
    if (next.removed > 0) await this.writeScript(script, next.text);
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

  // A folder renamed from a mail client takes its AUTOROUTER rules and its
  // place in the enabled list with it. A folder deleted, or thrown into the
  // Trash, leaves rules filing into nothing and a name that would come back
  // enabled with a new folder of that name: both go. Read without the lock
  // first, so a mailbox with nothing to change is never locked.
  async prune(maildir: string): Promise<PruneReport> {
    const dry = await this.reconcile(maildir, false);
    if (!dry.changed) return dry.report;
    return (await withMailboxLock(this.home(maildir), () => this.reconcile(maildir, true))).report;
  }

  private async reconcile(maildir: string, apply: boolean) {
    const report: PruneReport = { renamed: [], deleted: [], unlisted: [] };
    const disk = await this.diskFolders(maildir);
    if (disk === null) return { report, changed: false };
    const home = this.home(maildir);
    const guids = new Map<string, string | null>();
    const guidOf = async (name: string) => {
      const entry = disk.get(name);
      if (entry === undefined) return null;
      if (!guids.has(entry))
        guids.set(entry, UIDLIST_GUID.exec((await firstLine(join(home, entry, "dovecot-uidlist"))) ?? "")?.[1] ?? null);
      return guids.get(entry) ?? null;
    };

    const script = await this.activeScript(maildir);
    const text = script === null ? null : await readOptional(script);
    const rules = text === null ? [] : parseAutorouteRules(text);
    const enabled = await this.enabledFolders(maildir);
    const known = await this.readGuids(home);

    const isGone = (name: string) => !disk.has(name) && name.toLowerCase() !== "inbox";
    const gone = new Set([...rules.map((rule) => rule.folder), ...enabled].filter(isGone));
    const moves = new Map<string, string>();
    if (gone.size > 0 && known.size > 0) {
      const current = new Map<string, string>();
      for (const name of disk.keys()) {
        const guid = await guidOf(name);
        if (guid !== null) current.set(guid, name);
      }
      for (const [guid, before] of known) {
        const now = current.get(guid);
        if (now === undefined || !gone.has(before)) continue;
        if (DISCARD_FOLDERS.has((now.split("/")[0] ?? "").toLowerCase())) continue;
        moves.set(before, now);
      }
    }
    const drop = new Set([...gone].filter((name) => !moves.has(name)));

    const rewritten = text === null ? null : rewriteRules(text, drop, moves);
    for (const [from, to] of moves) {
      const senders = (rewritten?.moved ?? []).filter((rule) => rule.from === from).map((rule) => rule.sender);
      report.renamed.push({ from, to, senders });
    }
    for (const folder of drop) {
      const senders = (rewritten?.removed ?? []).filter((rule) => rule.folder === folder).map((rule) => rule.sender);
      if (senders.length > 0) report.deleted.push({ folder, senders });
    }

    const userFolders = new Set([...disk.keys()].filter((name) => !SYSTEM_FOLDERS.has(name.toLowerCase())));
    const nextEnabled = [...new Set(enabled.map((name) => moves.get(name) ?? name))].filter((name) => userFolders.has(name));
    report.unlisted = enabled.filter((name) => !moves.has(name) && !userFolders.has(name));

    const tracked = new Set([
      ...rules.filter((rule) => !drop.has(rule.folder)).map((rule) => moves.get(rule.folder) ?? rule.folder),
      ...nextEnabled,
    ]);
    const nextGuids = new Map<string, string>();
    for (const name of tracked) {
      const guid = await guidOf(name);
      if (guid !== null) nextGuids.set(guid, name);
    }

    const rulesChanged = rewritten !== null && (rewritten.moved.length > 0 || rewritten.removed.length > 0);
    const enabledChanged = nextEnabled.join("\n") !== enabled.join("\n");
    const guidsChanged = serializeGuids(nextGuids) !== serializeGuids(known);
    if (apply) {
      if (rulesChanged && script !== null && rewritten !== null) await this.writeScript(script, rewritten.text);
      if (enabledChanged) await this.writeEnabledFolders(maildir, nextEnabled);
      if (guidsChanged) await this.writeOwned(home, GUIDS_FILE, serializeGuids(nextGuids));
    }
    return { report, changed: rulesChanged || enabledChanged || guidsChanged };
  }

  private async readGuids(home: string) {
    const known = new Map<string, string>();
    for (const line of ((await readOptional(join(home, GUIDS_FILE))) ?? "").split("\n")) {
      const cut = line.indexOf("\t");
      if (cut > 0) known.set(line.slice(0, cut), line.slice(cut + 1));
    }
    return known;
  }

  private writeEnabledFolders(maildir: string, kept: string[]) {
    return this.writeOwned(this.home(maildir), FOLDERS_FILE, kept.length === 0 ? "" : `${kept.join("\n")}\n`);
  }

  // A file of the mailbox's sieve folder, written as the owner of its home
  // (vmail), the user the Dovecot pipe that reads it runs as; removed when empty.
  private async writeOwned(home: string, path: string, content: string) {
    const file = join(home, path);
    if (content === "") {
      await rm(file, { force: true });
      return;
    }
    const owner = await stat(home);
    const created = await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    if (created !== undefined) await chown(dirname(file), owner.uid, owner.gid);
    const tmp = tmpBeside(file);
    await writeFile(tmp, content, { mode: 0o600 });
    await chown(tmp, owner.uid, owner.gid);
    await rename(tmp, file);
  }

  // `deleteRulesOf` are the folders the owner switched off: their AUTOROUTER
  // rules go with them.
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
    if ((await this.diskFolders(maildir)) === null) return { state: await this.state(maildir), deletedRules: 0 };
    const wanted = new Set(names);
    const deletedRules = await withMailboxLock(this.home(maildir), async () => {
      await this.writeEnabledFolders(
        maildir,
        existing.filter((name) => wanted.has(name))
      );
      return this.deleteFolderRules(maildir, deleteRulesOf);
    });
    return { state: await this.state(maildir), deletedRules };
  }
}

function serializeGuids(guids: ReadonlyMap<string, string>) {
  return [...guids]
    .map(([guid, name]) => `${guid}\t${name}\n`)
    .sort()
    .join("");
}
