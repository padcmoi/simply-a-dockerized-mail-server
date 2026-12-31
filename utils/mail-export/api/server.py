"""The API of the Simply mail export: a person exports a whole IMAP mailbox into a
zip archive and downloads it later, signed in again with the same password, or
signed in through Microsoft or Google when their keys are set.

Plain HTTP on the private network of the utility: the page (ui/) is the only
door from the outside, it serves HTTPS and passes /api here, with the address
of the client in X-Forwarded-For.

Standard library only. Settings come from the environment, see
docs/mail-export/README.md.
"""

import ipaddress
import json
import os
import re
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import exporter
import jobs
import oauth
import presets

DATA = os.environ.get("MAIL_EXPORT_DATA", "/data")
PORT = 8080
MAX_BODY = 64 * 1024
CHUNK = 1024 * 1024
FAILURES = 10
WINDOW = 15 * 60
EMAIL = re.compile(r"^[^@\s]+@[^@\s]+$")
PROVIDER_PATH = re.compile(r"/api/oauth/(microsoft|google)/(start|callback)")
HOST = re.compile(r"^[A-Za-z0-9.-]{1,253}$")
SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
}


def flag(name, default):
    return os.environ.get(name, default).strip().lower() in ("1", "yes", "true", "on")


def number(name, default):
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return int(default)


class Limiter:
    """Failed sign-ins and password checks per client address."""

    def __init__(self):
        self.failures = {}
        self.lock = threading.Lock()

    def wait(self, address):
        with self.lock:
            recent = [moment for moment in self.failures.get(address, []) if moment > time.time() - WINDOW]
            self.failures[address] = recent
            if len(recent) < FAILURES:
                return 0
            return int(recent[0] + WINDOW - time.time()) + 1

    def fail(self, address):
        with self.lock:
            self.failures.setdefault(address, []).append(time.time())


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64

    def handle_error(self, request, client_address):
        error = sys.exc_info()[1]
        if isinstance(error, (ConnectionError, TimeoutError)):
            return
        super().handle_error(request, client_address)


class Handler(BaseHTTPRequestHandler):
    server_version = "simply-mail-export"
    sys_version = ""
    protocol_version = "HTTP/1.1"
    timeout = 120

    def log_message(self, fmt, *args):
        sys.stdout.write(f"{self.client()} {self.command} {urllib.parse.urlsplit(self.path).path} {args[1] if len(args) > 1 else ''}\n")

    def client(self):
        peer = self.client_address[0]
        headers = getattr(self, "headers", None)
        forwarded = headers.get("X-Forwarded-For") if headers else None
        if forwarded and not ipaddress.ip_address(peer).is_global:
            # Behind a proxy of this host, the last address it appended is the client.
            return forwarded.split(",")[-1].strip()
        return peer

    def send(self, status, body, content_type, extra=None):
        self.send_response(status)
        headers = dict(SECURITY_HEADERS)
        headers.update(extra or {})
        headers["Content-Type"] = content_type
        headers["Content-Length"] = str(len(body))
        for name, value in headers.items():
            self.send_header(name, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def json(self, status, payload, extra=None):
        headers = {"Cache-Control": "no-store"}
        headers.update(extra or {})
        self.send(status, json.dumps(payload, ensure_ascii=False).encode(), "application/json; charset=utf-8", headers)

    def problem(self, status, code, detail=None, extra=None):
        self.json(status, {"error": {"code": code, "detail": detail}}, extra)

    def body(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if length < 0 or length > MAX_BODY:
            return None
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            return None
        return payload if isinstance(payload, dict) else None

    def settings_of(self, payload, need_server):
        user = str(payload.get("user") or "").strip()
        if not EMAIL.match(user) or len(user) > 254:
            return None
        host = str(payload.get("host") or "").strip().rstrip(".").lower()
        if not HOST.match(host):
            return None
        security = payload.get("security") or "tls"
        if security not in ("tls", "starttls", "none"):
            return None
        try:
            port = int(payload.get("port") or (993 if security == "tls" else 143))
        except (TypeError, ValueError):
            return None
        if not 0 < port < 65536:
            return None
        if need_server and security == "none" and not self.server.settings["allow_private"]:
            return None
        return {"host": host, "port": port, "security": security, "user": user, "insecure": bool(payload.get("insecure"))}

    def password_of(self, payload):
        password = payload.get("password")
        if not isinstance(password, str) or not password or len(password) > 1024:
            return None
        return password

    def redirect(self, location):
        self.send(302, b"", "text/plain; charset=utf-8", {"Location": location, "Cache-Control": "no-store"})

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        url = urllib.parse.urlsplit(self.path)
        path = url.path
        if path == "/api/health":
            return self.json(200, {"ok": True})
        if path == "/api/presets":
            return self.json(200, {
                "presets": presets.PRESETS,
                "plainAllowed": self.server.settings["allow_private"],
                "signIn": self.server.providers.offered(),
            })
        match = PROVIDER_PATH.fullmatch(path)
        if match:
            query = {key: values[0] for key, values in urllib.parse.parse_qs(url.query).items()}
            if match.group(2) == "start":
                target = self.server.flows.begin(match.group(1), query.get("mode"))
                return self.redirect(target) if target else self.redirect("/#signin_error=signin_off")
            return self.callback(match.group(1), query)
        if path == "/api/session":
            grant = self.server.store.session(self.bearer())
            if grant is None:
                return self.problem(401, "session")
            return self.json(200, self.account(grant))
        match = re.fullmatch(r"/api/exports/([0-9a-f]{32})(/download)?", path)
        if match:
            query = urllib.parse.parse_qs(url.query)
            token = (query.get("token") or [None])[0] if match.group(2) else self.bearer()
            job = self.server.store.job_for(match.group(1), token)
            if job is None:
                return self.problem(404, "not_found")
            if match.group(2):
                return self.download(job)
            return self.json(200, {"export": self.server.store.view(job)})
        return self.problem(404, "not_found")

    def bearer(self):
        header = self.headers.get("Authorization") or ""
        return header[7:] if header.startswith("Bearer ") else None

    def callback(self, provider, query):
        address = self.client()
        if self.server.limiter.wait(address):
            return self.redirect("/#signin_error=too_many")
        if query.get("error") or not query.get("code"):
            return self.redirect("/#signin_error=signin_cancelled")
        try:
            mode, tokens, claims = self.server.flows.finish(provider, query.get("state"), query["code"])
            kind = "workspace" if provider == "google" and mode == "organization" else provider
            found = oauth.identity_of(provider, claims)
            if found is None:
                raise exporter.Refused("signin_failed", "no identity in the answer of the provider")
            owner, identity = found
            if kind == "workspace":
                # Only an administrator of the domain lists its users: the proof that this person may export them.
                check = oauth.Grant({"id": "check", "kind": kind, "owner": owner, "identity": identity}, None, self.server.providers)
                try:
                    check.mailboxes()
                except exporter.Refused as error:
                    raise exporter.Refused("not_admin", error.detail) from None
            _grant, session = self.server.store.sign_in(kind, mode, owner, identity, tokens)
        except exporter.Refused as error:
            self.server.limiter.fail(address)
            sys.stdout.write(f"sign-in through {provider} refused: {error}\n")
            return self.redirect(f"/#signin_error={error.code}")
        return self.redirect(f"/#session={session}")

    def account(self, grant):
        record = grant.record
        return {
            "account": {
                "kind": grant.kind,
                "mode": record.get("mode"),
                "email": record["identity"]["email"],
                "name": record["identity"].get("name") or "",
            },
            "exports": self.server.store.exports_of(grant),
        }

    def session_post(self, path):
        store = self.server.store
        grant = store.session(self.bearer())
        if grant is None:
            return self.problem(401, "session")
        payload = self.body()
        if payload is None:
            return self.problem(400, "invalid")
        if path == "/api/session/mailboxes":
            if grant.record.get("mode") != "organization":
                return self.problem(400, "invalid")
            try:
                return self.json(200, {"mailboxes": store.mailboxes(grant)})
            except exporter.Refused as error:
                return self.problem(422, error.code, error.detail)
        wanted = payload.get("mailboxes")
        if grant.record.get("mode") != "organization":
            wanted = [grant.record["identity"]["email"]]
        if not isinstance(wanted, list) or not wanted or len(wanted) > oauth.MAX_MAILBOXES:
            return self.problem(400, "invalid")
        addresses = []
        for item in wanted:
            address = str(item or "").strip()
            if not EMAIL.match(address) or len(address) > 254:
                return self.problem(400, "invalid")
            if address.lower() not in (known.lower() for known in addresses):
                addresses.append(address)
        errors = []
        for address in addresses:
            try:
                store.start_signed(grant, address, bool(payload.get("again")))
            except exporter.Refused as error:
                errors.append({"address": address, "error": {"code": "no_access" if error.code == "signin" else error.code, "detail": error.detail}})
        answer = self.account(grant)
        answer["errors"] = errors
        return self.json(200, answer)

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        if path in ("/api/session/mailboxes", "/api/session/exports"):
            return self.session_post(path)
        if path not in ("/api/exports", "/api/exports/lookup"):
            return self.problem(404, "not_found")
        address = self.client()
        wait = self.server.limiter.wait(address)
        if wait:
            return self.problem(429, "too_many", None, {"Retry-After": str(wait)})
        payload = self.body()
        if payload is None:
            return self.problem(400, "invalid")
        settings = self.settings_of(payload, path == "/api/exports")
        password = self.password_of(payload)
        if settings is None or password is None:
            return self.problem(400, "invalid")
        store = self.server.store
        if path == "/api/exports/lookup":
            job = store.lookup(settings, password)
            if job is None:
                self.server.limiter.fail(address)
                return self.problem(404, "no_export")
        else:
            try:
                job = store.start(settings, password, bool(payload.get("again")))
            except exporter.Refused as error:
                if error.code == "signin":
                    self.server.limiter.fail(address)
                return self.problem(401 if error.code == "signin" else 422, error.code, error.detail)
        return self.json(200, {"export": store.view(job), "token": store.token_for(job)})

    def do_DELETE(self):
        if urllib.parse.urlsplit(self.path).path == "/api/session":
            self.server.store.sign_out(self.bearer())
            return self.json(200, {"signedOut": True})
        match = re.fullmatch(r"/api/exports/([0-9a-f]{32})", urllib.parse.urlsplit(self.path).path)
        if not match:
            return self.problem(404, "not_found")
        job = self.server.store.job_for(match.group(1), self.bearer())
        if job is None:
            return self.problem(404, "not_found")
        self.server.store.remove(job)
        return self.json(200, {"deleted": True})

    def download(self, job):
        if job.record["state"] != "done" or not os.path.exists(job.archive):
            return self.problem(409, "not_ready")
        size = os.path.getsize(job.archive)
        start, end, status = 0, size - 1, 200
        wanted = self.headers.get("Range")
        if wanted:
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", wanted.strip())
            if not match or (not match.group(1) and not match.group(2)):
                return self.send(416, b"", "text/plain", {"Content-Range": f"bytes */{size}"})
            if match.group(1):
                start = int(match.group(1))
                end = min(int(match.group(2)), size - 1) if match.group(2) else size - 1
            else:
                start = max(size - int(match.group(2)), 0)
            if start > end or start >= size:
                return self.send(416, b"", "text/plain", {"Content-Range": f"bytes */{size}"})
            status = 206
        name = job.record["archive"]["name"]
        self.send_response(status)
        headers = dict(SECURITY_HEADERS)
        headers.update({
            "Content-Type": "application/zip",
            "Content-Length": str(end - start + 1),
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-store",
            "Content-Disposition": f"attachment; filename=\"{name}\"; filename*=UTF-8''{urllib.parse.quote(name)}",
        })
        if status == 206:
            headers["Content-Range"] = f"bytes {start}-{end}/{size}"
        for header, value in headers.items():
            self.send_header(header, value)
        self.end_headers()
        if self.command == "HEAD":
            return None
        # A slow download only waits on the client, never on a lock.
        self.request.settimeout(300)
        remaining = end - start + 1
        try:
            with open(job.archive, "rb") as handle:
                handle.seek(start)
                while remaining > 0:
                    chunk = handle.read(min(CHUNK, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (ConnectionError, TimeoutError):
            self.close_connection = True
        return None


def main():
    settings = {
        "parallel": max(1, number("MAIL_EXPORT_PARALLEL", "2")),
        "keep_days": max(1, number("MAIL_EXPORT_KEEP_DAYS", "7")),
        "min_free": max(0, number("MAIL_EXPORT_MIN_FREE_MB", "2048")) * 1024 * 1024,
        "allow_private": flag("MAIL_EXPORT_ALLOW_PRIVATE", "no"),
    }
    providers = oauth.Providers(os.environ, DATA)
    server = Server(("0.0.0.0", PORT), Handler)
    server.settings = settings
    server.limiter = Limiter()
    server.providers = providers
    server.flows = oauth.Flows(providers)
    server.store = jobs.Store(DATA, settings, providers)
    ways = [name for name, on in (("Microsoft", providers.microsoft), ("Google", providers.google), ("Google Workspace", providers.workspace)) if on]
    print(f"mail export API listening on {PORT}, {settings['parallel']} exports at a time, "
          f"sign-in through {', '.join(ways) or 'password only'}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
