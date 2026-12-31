"""The IMAP side of an export: sign in to the source, list its folders, copy each
mail into the staging folder of the export, then build the archive.

The source is only read: folders are opened with EXAMINE and mails fetched with
BODY.PEEK[], so an unread mail stays unread. Each mail is written to disk as soon
as it is fetched, so an export that stops takes up again where it was.
"""

import base64
import datetime
import imaplib
import ipaddress
import json
import os
import re
import shutil
import socket
import ssl
import time
import zipfile

FORMAT = "simply-mailbox-export"
FORMAT_VERSION = 1
BATCH = 25
RETRIES = 5
TIMEOUT = 120

SPECIAL_USE = ("\\Sent", "\\Drafts", "\\Trash", "\\Junk", "\\Archive")
VIRTUAL = ("\\All", "\\Flagged", "\\Important")
NOT_SELECTABLE = ("\\noselect", "\\nonexistent")

# Servers that do not announce SPECIAL-USE still name their folders in a known
# way, in the language of the account.
SPECIAL_NAMES = {
    "\\Sent": ("sent", "sent items", "sent messages", "sent mail", "éléments envoyés", "envoyés", "messages envoyés"),
    "\\Drafts": ("drafts", "brouillons"),
    "\\Trash": ("trash", "deleted items", "deleted messages", "bin", "corbeille", "éléments supprimés"),
    "\\Junk": ("junk", "junk email", "junk e-mail", "spam", "bulk mail", "courrier indésirable", "indésirables"),
    "\\Archive": ("archive", "archives"),
}

MONTHS = {m: i for i, m in enumerate(("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"), 1)}

LIST_LINE = re.compile(rb'^\((?P<attrs>[^)]*)\) (?P<delim>NIL|"(?:[^"\\]|\\.)*") ?(?P<name>.*)$', re.S)
FETCH_UID = re.compile(rb"\bUID (\d+)")
FETCH_FLAGS = re.compile(rb"\bFLAGS \(([^)]*)\)")
FETCH_DATE = re.compile(rb'\bINTERNALDATE "([^"]+)"')
STATUS_MESSAGES = re.compile(rb"\bMESSAGES (\d+)")
STATUS_VALIDITY = re.compile(rb"\bUIDVALIDITY (\d+)")


class Refused(Exception):
    """The source or this server refused. code names the reason for the page, detail is the server's own words."""

    def __init__(self, code, detail=None):
        super().__init__(code if detail is None else f"{code}: {detail}")
        self.code = code
        self.detail = detail


class Unreachable(Refused):
    """The source cannot be reached right now: worth trying again."""


class Stopped(Exception):
    """The export was deleted while it ran."""


def words_of(error):
    text = error.args[0] if error.args else str(error)
    if isinstance(text, bytes):
        text = text.decode(errors="replace")
    return str(text)


def utf7_decode(raw):
    """IMAP modified UTF-7 (RFC 3501 5.1.3) to text."""
    out, i = [], 0
    try:
        while i < len(raw):
            if raw[i] != "&":
                out.append(raw[i])
                i += 1
                continue
            end = raw.index("-", i)
            chunk = raw[i + 1 : end]
            if not chunk:
                out.append("&")
            else:
                data = chunk.replace(",", "/")
                data += "=" * (-len(data) % 4)
                out.append(base64.b64decode(data).decode("utf-16-be"))
            i = end + 1
    except (ValueError, UnicodeDecodeError):
        return raw
    return "".join(out)


def unquote(token):
    if token.startswith(b'"') and token.endswith(b'"'):
        return re.sub(rb"\\(.)", rb"\1", token[1:-1])
    return token


def quote(name):
    return '"' + name.replace("\\", "\\\\").replace('"', '\\"') + '"'


def internal_date(text):
    match = re.match(r"\s*(\d{1,2})-([A-Za-z]{3})-(\d{4}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2})", text or "")
    if not match or match.group(2).capitalize() not in MONTHS:
        return None
    day, month, year, hour, minute, second, sign, off_h, off_m = match.groups()
    offset = datetime.timedelta(hours=int(off_h), minutes=int(off_m))
    zone = datetime.timezone(offset if sign == "+" else -offset)
    try:
        return datetime.datetime(int(year), MONTHS[month.capitalize()], int(day), int(hour), int(minute), int(second), tzinfo=zone)
    except ValueError:
        return None


def resolve(host, port, allow_private):
    """The address to connect to, refused when it is not on the Internet, so the page cannot reach this server's neighbours."""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except socket.gaierror as error:
        if error.errno == socket.EAI_AGAIN:
            raise Unreachable("unreachable", host) from None
        raise Refused("unknown_host", host) from None
    except UnicodeError:
        raise Refused("unknown_host", host) from None
    if not allow_private:
        for info in infos:
            if not ipaddress.ip_address(info[4][0].split("%")[0]).is_global:
                raise Refused("private_host", host)
    return infos[0][0], infos[0][4]


class PinnedIMAP4(imaplib.IMAP4):
    """Connects to the address resolve() checked, not to a second lookup of the name."""

    def __init__(self, host, port, pinned, timeout):
        self.pinned = pinned
        super().__init__(host, port, timeout=timeout)

    def _create_socket(self, timeout):
        family, address = self.pinned
        sock = socket.socket(family, socket.SOCK_STREAM)
        sock.settimeout(timeout)
        try:
            sock.connect(address)
        except OSError:
            sock.close()
            raise
        return sock


class PinnedIMAP4SSL(imaplib.IMAP4_SSL):
    def __init__(self, host, port, pinned, context, timeout):
        self.pinned = pinned
        super().__init__(host, port, ssl_context=context, timeout=timeout)

    def _create_socket(self, timeout):
        return self.ssl_context.wrap_socket(PinnedIMAP4._create_socket(self, timeout), server_hostname=self.host)


class Source:
    """One IMAP connection to the source, opened again after a drop.

    secret is the password, or for a sign-in through the provider a function that
    gives the access token of a mailbox, sent with XOAUTH2.
    """

    def __init__(self, settings, secret, allow_private):
        self.host = settings["host"]
        self.port = settings["port"]
        self.security = settings["security"]
        self.user = settings["user"]
        self.insecure = bool(settings.get("insecure"))
        self.secret = secret
        self.allow_private = allow_private
        self.imap = None
        self.folder = None
        self.opened = None
        self.validities = {}

    def context(self):
        ctx = ssl.create_default_context()
        if self.insecure:
            ctx.check_hostname = False
            ctx.verify_mode = ssl.CERT_NONE
        return ctx

    def connect(self):
        token = self.secret(self.user) if callable(self.secret) else None
        pinned = resolve(self.host, self.port, self.allow_private)
        where = f"{self.host}:{self.port}"
        try:
            if self.security == "tls":
                imap = PinnedIMAP4SSL(self.host, self.port, pinned, self.context(), TIMEOUT)
            else:
                imap = PinnedIMAP4(self.host, self.port, pinned, TIMEOUT)
                if self.security == "starttls":
                    imap.starttls(ssl_context=self.context())
        except ssl.SSLCertVerificationError as error:
            raise Refused("certificate", f"{where}: {error.verify_message}") from None
        except ssl.SSLError as error:
            raise Refused("tls", f"{where}: {error.reason or error}") from None
        except (socket.timeout, TimeoutError):
            raise Unreachable("timeout", where) from None
        except ConnectionRefusedError:
            raise Refused("refused", where) from None
        except imaplib.IMAP4.error as error:
            raise Refused("source", f"{where}: {words_of(error)}") from None
        except OSError as error:
            raise Unreachable("unreachable", f"{where}: {error.strerror or error}") from None
        sent = []

        def respond(_challenge):
            # A refusal can come back as a challenge, to be acknowledged with an empty line.
            if sent:
                return b""
            sent.append(True)
            if token is not None:
                return f"user={self.user}\x01auth=Bearer {token}\x01\x01".encode()
            return f"\0{self.user}\0{self.secret}".encode()

        try:
            if token is not None:
                imap.authenticate("XOAUTH2", respond)
            elif "AUTH=PLAIN" in imap.capabilities:
                # LOGIN sends its arguments as ASCII only; PLAIN carries any password.
                imap.authenticate("PLAIN", respond)
            else:
                imap.login(self.user, self.secret)
        except imaplib.IMAP4.error as error:
            self.drop(imap)
            raise Refused("signin", words_of(error)) from None
        except UnicodeEncodeError:
            self.drop(imap)
            raise Refused("ascii_password") from None
        except OSError as error:
            self.drop(imap)
            raise Unreachable("unreachable", f"{where}: {error}") from None
        self.imap = imap
        self.folder = None
        return imap

    @staticmethod
    def drop(imap):
        try:
            imap.shutdown()
        except OSError:
            pass

    def close(self):
        if self.imap is not None:
            try:
                self.imap.logout()
            except (imaplib.IMAP4.error, OSError):
                pass
        self.imap = None

    def examine(self, raw):
        typ, data = self.imap.select(quote(raw), readonly=True)
        if typ != "OK":
            raise imaplib.IMAP4.error((data[0] or b"").decode(errors="replace"))
        answer = self.imap.response("UIDVALIDITY")[1]
        validity = int(answer[0]) if answer and answer[0] else None
        # After a reconnection, UIDs of another UIDVALIDITY name other mails.
        if raw in self.validities and validity != self.validities[raw]:
            raise Refused("validity", raw)
        self.validities[raw] = validity
        self.folder = raw
        self.opened = (int(data[0] or 0), validity)

    def retry(self, raw, step):
        """Runs step(imap), on folder raw when given, opening the connection again after a drop."""
        for attempt in range(RETRIES + 1):
            try:
                if self.imap is None:
                    self.connect()
                if raw is not None and self.folder != raw:
                    self.examine(raw)
                return step(self.imap)
            except (imaplib.IMAP4.abort, Unreachable, OSError):
                if attempt == RETRIES:
                    raise
                if self.imap is not None:
                    self.drop(self.imap)
                self.imap = None
                time.sleep(2 ** attempt)
        return None


def parse_list(data):
    entries, i = [], 0
    while i < len(data):
        item = data[i]
        i += 1
        if item is None:
            continue
        literal = None
        if isinstance(item, tuple):
            item, literal = item
        match = LIST_LINE.match(item)
        if not match:
            continue
        attrs = match.group("attrs").decode(errors="replace").split()
        delim = match.group("delim")
        delim = None if delim == b"NIL" else unquote(delim).decode()
        raw = literal if literal is not None else unquote(match.group("name").strip())
        entries.append((attrs, delim, raw.decode("utf-8", errors="replace")))
    return entries


def list_folders(imap):
    # Most servers announce SPECIAL-USE only once signed in.
    typ, data = imap.capability()
    capabilities = (data[0] or b"").decode(errors="replace").upper().split() if typ == "OK" else []
    data = None
    if "SPECIAL-USE" in capabilities or "LIST-EXTENDED" in capabilities:
        try:
            # imaplib has no call for LIST-EXTENDED, its RETURN (SPECIAL-USE) included.
            typ, data = imap._simple_command("LIST", '""', '"*"', "RETURN", "(SPECIAL-USE)")
            typ, data = imap._untagged_response(typ, data, "LIST")
            if typ != "OK" or not data or data == [None]:
                data = None
        except imaplib.IMAP4.error:
            data = None
    if data is None:
        typ, data = imap.list('""', "*")
        if typ != "OK":
            raise imaplib.IMAP4.error("LIST refused")
    typ_sub, subscribed_data = imap.lsub('""', "*")
    subscribed = {entry[2] for entry in parse_list(subscribed_data if typ_sub == "OK" else [])}
    return [(attrs, delim, raw, raw in subscribed) for attrs, delim, raw in parse_list(data)]


def folder_parts(raw, delim):
    name = utf7_decode(raw) if "&" in raw else raw
    parts = name.split(delim) if delim else [name]
    if parts[0].upper() == "INBOX":
        parts[0] = "INBOX"
    return [part for part in parts if part != ""] or ["INBOX"]


def special_uses(listed):
    """The role of each folder: the one the server gives, else one guessed by name for a role nobody holds."""
    roles = {}
    for attrs, _delim, raw, _subscribed in listed:
        lowered = [attr.lower() for attr in attrs]
        role = next((flag for flag in SPECIAL_USE if flag.lower() in lowered), None)
        if role:
            roles[raw] = role
    taken = set(roles.values())
    for _attrs, delim, raw, _subscribed in listed:
        parts = folder_parts(raw, delim)
        if raw in roles or len(parts) != 1:
            continue
        for flag, names in SPECIAL_NAMES.items():
            if flag not in taken and parts[0].lower() in names:
                roles[raw] = flag
                taken.add(flag)
                break
    return roles


def status_of(imap, raw):
    typ, data = imap.status(quote(raw), "(MESSAGES UIDVALIDITY)")
    if typ != "OK":
        raise imaplib.IMAP4.error((data[0] or b"").decode(errors="replace") if data else "STATUS refused")
    line = b" ".join(part for item in data for part in (item if isinstance(item, tuple) else (item,)) if part)
    messages = STATUS_MESSAGES.search(line)
    validity = STATUS_VALIDITY.search(line)
    return int(messages.group(1)) if messages else 0, int(validity.group(1)) if validity else None


def fetch_index(imap):
    typ, data = imap.uid("FETCH", "1:*", "(UID FLAGS INTERNALDATE)")
    if typ != "OK":
        raise imaplib.IMAP4.error("FETCH of the folder index refused")
    index = {}
    for line in data:
        if isinstance(line, tuple):
            line = line[0]
        if not line:
            continue
        uid = FETCH_UID.search(line)
        if not uid:
            continue
        flags = FETCH_FLAGS.search(line)
        date = FETCH_DATE.search(line)
        index[int(uid.group(1))] = {
            "flags": [flag for flag in (flags.group(1).decode(errors="replace").split() if flags else []) if flag.lower() != "\\recent"],
            "internalDate": date.group(1).decode() if date else None,
        }
    return index


def fetch_bodies(imap, uids):
    typ, data = imap.uid("FETCH", ",".join(str(uid) for uid in uids), "(UID BODY.PEEK[])")
    if typ != "OK":
        raise imaplib.IMAP4.error("FETCH of the mails refused")
    bodies = {}
    for i, item in enumerate(data):
        if not isinstance(item, tuple):
            continue
        head, body = item
        uid = FETCH_UID.search(head)
        # A server may send UID after the literal, in the line that closes it.
        if not uid and i + 1 < len(data) and isinstance(data[i + 1], bytes):
            uid = FETCH_UID.search(data[i + 1])
        if uid:
            bodies[int(uid.group(1))] = body
    return bodies


class Staging:
    """The mails of an export on disk until the archive is built: <n>/<uid>.eml and <n>.jsonl per folder."""

    def __init__(self, root):
        self.root = root
        os.makedirs(root, exist_ok=True)

    def folders(self):
        try:
            with open(os.path.join(self.root, "folders.json"), encoding="utf-8") as handle:
                return json.load(handle)
        except (OSError, ValueError):
            return []

    def save_folders(self, folders):
        path = os.path.join(self.root, "folders.json")
        with open(path + ".tmp", "w", encoding="utf-8") as handle:
            json.dump(folders, handle, ensure_ascii=False)
        os.replace(path + ".tmp", path)

    def directory(self, number):
        return os.path.join(self.root, f"{number:04d}")

    def done(self, number):
        copied = {}
        try:
            with open(os.path.join(self.root, f"{number:04d}.jsonl"), encoding="utf-8") as handle:
                for line in handle:
                    try:
                        meta = json.loads(line)
                    except ValueError:
                        continue
                    if os.path.exists(os.path.join(self.directory(number), f"{meta['uid']}.eml")):
                        copied[meta["uid"]] = meta
        except OSError:
            pass
        return copied

    def add(self, number, meta, body, stamp):
        folder = self.directory(number)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, f"{meta['uid']}.eml")
        with open(path + ".tmp", "wb") as handle:
            handle.write(body)
        os.replace(path + ".tmp", path)
        if stamp is not None:
            moment = stamp.timestamp()
            os.utime(path, (moment, moment))
        with open(os.path.join(self.root, f"{number:04d}.jsonl"), "a", encoding="utf-8") as handle:
            handle.write(json.dumps(meta, ensure_ascii=False) + "\n")

    def rewrite(self, number, copied):
        path = os.path.join(self.root, f"{number:04d}.jsonl")
        with open(path + ".tmp", "w", encoding="utf-8") as handle:
            for uid in sorted(copied):
                handle.write(json.dumps(copied[uid], ensure_ascii=False) + "\n")
        os.replace(path + ".tmp", path)

    def wipe(self, number):
        shutil.rmtree(self.directory(number), ignore_errors=True)
        try:
            os.remove(os.path.join(self.root, f"{number:04d}.jsonl"))
        except OSError:
            pass

    def size(self):
        total = 0
        for folder, _dirs, files in os.walk(self.root):
            for name in files:
                try:
                    total += os.path.getsize(os.path.join(folder, name))
                except OSError:
                    pass
        return total


def plan(source, staging):
    """The folders of the source, numbered as in the earlier runs of the same export."""
    listed = source.retry(None, list_folders)
    roles = special_uses(listed)
    known = {entry["raw"]: entry for entry in staging.folders()}
    number = max((entry["number"] for entry in known.values()), default=0)
    folders = []
    for attrs, delim, raw, subscribed in listed:
        parts = folder_parts(raw, delim)
        lowered = [attr.lower() for attr in attrs]
        entry = known.pop(raw, None)
        if entry is None:
            number += 1
            entry = {"number": number, "raw": raw}
        virtual = next((flag for flag in VIRTUAL if flag.lower() in lowered), None)
        entry.update({
            "name": "/".join(parts),
            "parts": parts,
            "specialUse": roles.get(raw),
            "subscribed": subscribed or parts == ["INBOX"],
            "selectable": not any(attr in lowered for attr in NOT_SELECTABLE),
            "virtual": virtual,
            "gone": False,
        })
        folders.append(entry)
    # A folder deleted at the source since an earlier run keeps what was copied.
    for entry in known.values():
        entry["gone"] = True
        folders.append(entry)
    folders.sort(key=lambda entry: entry["number"])
    staging.save_folders(folders)
    return folders


def copied(entry):
    return entry["selectable"] and not entry.get("virtual") and not entry.get("gone")


def copy_mailbox(source, staging, report, stopping, room_left):
    folders = plan(source, staging)
    total, done_total = 0, 0
    for entry in folders:
        if not copied(entry):
            continue
        try:
            messages, validity = source.retry(None, lambda imap, raw=entry["raw"]: status_of(imap, raw))
        except imaplib.IMAP4.abort:
            raise
        except imaplib.IMAP4.error as error:
            entry["error"] = words_of(error)
            continue
        if entry.get("uidValidity") not in (None, validity):
            staging.wipe(entry["number"])
        entry["uidValidity"] = validity
        source.validities[entry["raw"]] = validity
        entry["count"] = messages
        total += messages
        done_total += len(staging.done(entry["number"]))
    staging.save_folders(folders)
    selected = [entry for entry in folders if copied(entry) and "error" not in entry]
    report(folders=len(selected), foldersDone=0, messages=max(total, done_total), messagesDone=done_total, bytes=staging.size(), folder=None)

    written = staging.size()
    for position, entry in enumerate(selected, 1):
        raw = entry["raw"]
        report(folder=entry["name"])
        try:
            index = source.retry(raw, fetch_index) if entry["count"] else {}
        except imaplib.IMAP4.abort:
            raise
        except imaplib.IMAP4.error as error:
            entry["error"] = words_of(error)
            staging.save_folders(folders)
            report(foldersDone=position)
            continue
        have = staging.done(entry["number"])
        todo = [uid for uid in sorted(index) if uid not in have]
        missing = 0
        for start in range(0, len(todo), BATCH):
            if stopping():
                raise Stopped()
            if room_left() <= 0:
                raise Refused("disk_full")
            chunk = todo[start : start + BATCH]
            bodies = source.retry(raw, lambda imap, chunk=chunk: fetch_bodies(imap, chunk))
            for uid in chunk:
                body = bodies.get(uid)
                if body is None:
                    missing += 1
                    continue
                stamp = internal_date(index[uid]["internalDate"])
                meta = {
                    "uid": uid,
                    "flags": index[uid]["flags"],
                    "internalDate": stamp.isoformat() if stamp else None,
                    "size": len(body),
                }
                staging.add(entry["number"], meta, body, stamp)
                have[uid] = meta
                done_total += 1
                written += len(body)
            report(messagesDone=done_total, bytes=written)
        # Flags changed at the source since an earlier run are taken as they are now.
        changed = False
        for uid, meta in have.items():
            if uid in index and meta["flags"] != index[uid]["flags"]:
                meta["flags"] = index[uid]["flags"]
                changed = True
        if changed:
            staging.rewrite(entry["number"], have)
        entry["missing"] = missing
        staging.save_folders(folders)
        report(foldersDone=position)
    return folders


def zip_name(entry):
    return f"messages/{entry['number']:04d}"


def build_archive(staging, path, source_info, report, stopping):
    folders = staging.folders()
    manifest_folders, total_messages, total_bytes = [], 0, 0
    report(messagesDone=0)
    part = path + ".part"
    handle = os.fdopen(os.open(part, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb")
    with zipfile.ZipFile(handle, "w", compression=zipfile.ZIP_DEFLATED, allowZip64=True, strict_timestamps=False) as archive:
        for entry in folders:
            have = staging.done(entry["number"])
            messages = []
            for sequence, uid in enumerate(sorted(have), 1):
                if stopping():
                    raise Stopped()
                meta = have[uid]
                file_name = f"{sequence:06d}.eml"
                archive.write(os.path.join(staging.directory(entry["number"]), f"{uid}.eml"), f"{zip_name(entry)}/{file_name}")
                messages.append({
                    "file": file_name,
                    "uid": uid,
                    "flags": meta["flags"],
                    "internalDate": meta["internalDate"],
                    "size": meta["size"],
                })
                total_bytes += meta["size"]
                total_messages += 1
                if total_messages % 200 == 0:
                    report(messagesDone=total_messages)
            folder = {
                "dir": zip_name(entry),
                "name": entry["name"],
                "parts": entry["parts"],
                "specialUse": entry.get("specialUse"),
                "subscribed": entry.get("subscribed", False),
                "selectable": entry.get("selectable", True),
                "uidValidity": entry.get("uidValidity"),
                "messages": messages,
            }
            if entry.get("virtual"):
                folder["skipped"] = f"virtual folder {entry['virtual']}, its mails are in the other folders"
            if entry.get("gone"):
                folder["gone"] = True
            if entry.get("error"):
                folder["error"] = entry["error"]
            if entry.get("missing"):
                folder["missing"] = entry["missing"]
            manifest_folders.append(folder)
        manifest = {
            "format": FORMAT,
            "version": FORMAT_VERSION,
            "createdAt": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat(),
            "source": source_info,
            "totals": {"folders": len(manifest_folders), "messages": total_messages, "bytes": total_bytes},
            "folders": manifest_folders,
        }
        archive.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    os.replace(part, path)
    report(messagesDone=total_messages)
    return os.path.getsize(path)
