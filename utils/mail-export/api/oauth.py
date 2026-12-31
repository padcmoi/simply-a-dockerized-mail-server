"""Signing in through Microsoft or Google instead of a password: OAuth 2.0 in the
browser, XOAUTH2 over IMAP.

Each way is on only when its keys are set in the environment. One set of keys
serves every account of the provider in the world: the keys say which software
asks, the sign-in of a person says which mailboxes it may read.

- microsoft: a person signs in and exports their own mailbox, or every mailbox
  their account has full access to, listed through Microsoft Graph.
- google: a person signs in and exports their own Gmail.
- workspace: an administrator of Google Workspace signs in, and a service
  account the domain authorized (domain-wide delegation) reads each mailbox.
"""

import base64
import hashlib
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

import exporter

ENDPOINTS = {
    "microsoft_login": "https://login.microsoftonline.com",
    "graph": "https://graph.microsoft.com/v1.0",
    "google_authorize": "https://accounts.google.com/o/oauth2/v2/auth",
    "google_token": "https://oauth2.googleapis.com/token",
    "google_directory": "https://admin.googleapis.com/admin/directory/v1",
}
IMAP = {
    "microsoft": ("outlook.office365.com", 993),
    "google": ("imap.gmail.com", 993),
}
MICROSOFT_IMAP = "https://outlook.office.com/IMAP.AccessAsUser.All"
MICROSOFT_USERS = "https://graph.microsoft.com/User.ReadBasic.All"
GMAIL = "https://mail.google.com/"
DIRECTORY_USERS = "https://www.googleapis.com/auth/admin.directory.user.readonly"
FLOW_SECONDS = 600
MARGIN = 300
MAX_MAILBOXES = 500
SHA256_INFO = bytes.fromhex("3031300d060960864801650304020105000420")


class ProviderError(exporter.Refused):
    """The provider answered with an error. name is its own error code, as invalid_grant."""

    def __init__(self, status, payload):
        error = payload.get("error")
        if isinstance(error, dict):
            name = error.get("status") or error.get("code")
            words = error.get("message") or name
        else:
            name = error
            words = payload.get("error_description") or error
        super().__init__("provider", f"{status} {words}".strip())
        self.status = status
        self.name = name


def b64url(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def unb64url(text):
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def call(url, form=None, bearer=None):
    data = urllib.parse.urlencode(form).encode() if form is not None else None
    req = urllib.request.Request(url, data=data, headers={"Accept": "application/json"})
    if bearer:
        req.add_header("Authorization", f"Bearer {bearer}")
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            return json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as error:
        try:
            payload = json.loads(error.read() or b"{}")
        except ValueError:
            payload = {}
        raise ProviderError(error.code, payload if isinstance(payload, dict) else {}) from None
    except (urllib.error.URLError, OSError, ValueError) as error:
        raise exporter.Unreachable("unreachable", str(getattr(error, "reason", error))) from None


def claims_of(id_token):
    # Received straight from the token endpoint over TLS: its signature needs no check (OpenID Connect 3.1.3.7).
    try:
        return json.loads(unb64url(id_token.split(".")[1]))
    except (IndexError, ValueError):
        return {}


def der(data, pos):
    """One DER element at pos: (tag, value, next position)."""
    tag, length = data[pos], data[pos + 1]
    pos += 2
    if length & 0x80:
        size = length & 0x7F
        length = int.from_bytes(data[pos : pos + size], "big")
        pos += size
    return tag, data[pos : pos + length], pos + length


def rsa_key(pem):
    """n and d of a PKCS#8 RSA private key, as Google gives it for a service account."""
    body = "".join(line for line in pem.strip().splitlines() if not line.startswith("-----"))
    _tag, info, _end = der(base64.b64decode(body), 0)
    pos = der(info, 0)[2]
    pos = der(info, pos)[2]
    _tag, private, _end = der(info, pos)
    _tag, fields, _end = der(private, 0)
    values, pos = [], 0
    while pos < len(fields) and len(values) < 4:
        _tag, value, pos = der(fields, pos)
        values.append(int.from_bytes(value, "big"))
    return values[1], values[3]


def rs256(key, message):
    n, d = key
    size = (n.bit_length() + 7) // 8
    digest = SHA256_INFO + hashlib.sha256(message).digest()
    padded = b"\x00\x01" + b"\xff" * (size - len(digest) - 3) + b"\x00" + digest
    return pow(int.from_bytes(padded, "big"), d, n).to_bytes(size, "big")


class Providers:
    """The keys of each way of signing in, read from the environment."""

    def __init__(self, environ, data):
        self.public_url = (environ.get("MAIL_EXPORT_PUBLIC_URL") or "").strip().rstrip("/")
        self.microsoft = None
        self.google = None
        self.workspace = None
        microsoft_id = (environ.get("MAIL_EXPORT_MICROSOFT_CLIENT_ID") or "").strip()
        microsoft_secret = (environ.get("MAIL_EXPORT_MICROSOFT_CLIENT_SECRET") or "").strip()
        if self.public_url and microsoft_id and microsoft_secret:
            self.microsoft = {
                "id": microsoft_id,
                "secret": microsoft_secret,
                "tenant": (environ.get("MAIL_EXPORT_MICROSOFT_TENANT") or "common").strip(),
            }
        google_id = (environ.get("MAIL_EXPORT_GOOGLE_CLIENT_ID") or "").strip()
        google_secret = (environ.get("MAIL_EXPORT_GOOGLE_CLIENT_SECRET") or "").strip()
        if self.public_url and google_id and google_secret:
            self.google = {"id": google_id, "secret": google_secret}
        key_file = (environ.get("MAIL_EXPORT_GOOGLE_SERVICE_ACCOUNT") or "").strip()
        if self.google and key_file:
            path = key_file if os.path.isabs(key_file) else os.path.join(data, key_file)
            try:
                with open(path, encoding="utf-8") as handle:
                    account = json.load(handle)
                self.workspace = {
                    "email": account["client_email"],
                    "key": rsa_key(account["private_key"]),
                    "token_uri": account.get("token_uri") or ENDPOINTS["google_token"],
                }
            except (OSError, ValueError, KeyError, IndexError) as error:
                print(f"the Google service account cannot be read from {path}: {error!r}", flush=True)

    def offered(self):
        return {
            "microsoft": {"mailbox": bool(self.microsoft), "organization": bool(self.microsoft)},
            "google": {"mailbox": bool(self.google), "organization": bool(self.workspace)},
        }

    def redirect_uri(self, provider):
        return f"{self.public_url}/api/oauth/{provider}/callback"

    def microsoft_url(self, path):
        return f"{ENDPOINTS['microsoft_login']}/{self.microsoft['tenant']}/oauth2/v2.0/{path}"


class Flows:
    """Sign-ins sent to a provider and not back yet, kept in memory for ten minutes."""

    def __init__(self, providers):
        self.providers = providers
        self.pending = {}
        self.lock = threading.Lock()

    def begin(self, provider, mode):
        p = self.providers
        if mode not in ("mailbox", "organization"):
            return None
        if provider == "microsoft" and p.microsoft:
            scope = f"openid email profile offline_access {MICROSOFT_IMAP}"
            if mode == "organization":
                # The authorize step can ask the consent for two APIs; each token then names one.
                scope += f" {MICROSOFT_USERS}"
            base, client = p.microsoft_url("authorize"), p.microsoft["id"]
            extra = {"response_mode": "query", "prompt": "select_account"}
        elif provider == "google" and p.google and (mode == "mailbox" or p.workspace):
            scope = f"openid email {GMAIL}" if mode == "mailbox" else "openid email"
            base, client = ENDPOINTS["google_authorize"], p.google["id"]
            extra = {"access_type": "offline", "prompt": "consent select_account"} if mode == "mailbox" else {"prompt": "select_account"}
        else:
            return None
        state = secrets.token_urlsafe(24)
        verifier = secrets.token_urlsafe(48)
        with self.lock:
            moment = time.time()
            for key, flow in list(self.pending.items()):
                if flow["at"] < moment - FLOW_SECONDS:
                    del self.pending[key]
            self.pending[state] = {"provider": provider, "mode": mode, "verifier": verifier, "at": moment}
        query = {
            "client_id": client,
            "response_type": "code",
            "redirect_uri": p.redirect_uri(provider),
            "scope": scope,
            "state": state,
            "code_challenge": b64url(hashlib.sha256(verifier.encode()).digest()),
            "code_challenge_method": "S256",
        }
        query.update(extra)
        return f"{base}?{urllib.parse.urlencode(query)}"

    def finish(self, provider, state, code):
        """The tokens and the claims of a sign-in back from the provider."""
        with self.lock:
            flow = self.pending.pop(state or "", None)
        if flow is None or flow["provider"] != provider or flow["at"] < time.time() - FLOW_SECONDS:
            raise exporter.Refused("state")
        p = self.providers
        form = {
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": p.redirect_uri(provider),
            "code_verifier": flow["verifier"],
        }
        if provider == "microsoft":
            form.update(client_id=p.microsoft["id"], client_secret=p.microsoft["secret"], scope=f"openid email profile offline_access {MICROSOFT_IMAP}")
            tokens = call(p.microsoft_url("token"), form)
        else:
            form.update(client_id=p.google["id"], client_secret=p.google["secret"])
            tokens = call(ENDPOINTS["google_token"], form)
        return flow["mode"], tokens, claims_of(tokens.get("id_token") or "")


class Grant:
    """One sign-in: who signed in, and how to get a token for each mailbox they may read."""

    def __init__(self, record, folder, providers):
        self.record = record
        self.folder = folder
        self.providers = providers
        self.lock = threading.Lock()
        self.cache = {}

    @property
    def id(self):
        return self.record["id"]

    @property
    def kind(self):
        return self.record["kind"]

    @property
    def owner(self):
        return self.record["owner"]

    def imap(self):
        return IMAP["microsoft" if self.kind == "microsoft" else "google"]

    def save(self):
        self.record["updatedAt"] = int(time.time())
        path = os.path.join(self.folder, f"{self.id}.json")
        handle = os.fdopen(os.open(path + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8")
        with handle:
            json.dump(self.record, handle)
        os.replace(path + ".tmp", path)

    def cached(self, key, fetch):
        with self.lock:
            token = self.cache.get(key)
            if token and token[1] > time.time() + MARGIN:
                return token[0]
            answer = fetch()
            self.cache[key] = (answer["access_token"], time.time() + int(answer.get("expires_in") or 3600))
            return answer["access_token"]

    def refreshed(self, scope):
        p = self.providers
        form = {"grant_type": "refresh_token", "refresh_token": self.record.get("refresh") or ""}
        if self.kind == "microsoft":
            if not p.microsoft:
                raise exporter.Refused("signin_off")
            form.update(client_id=p.microsoft["id"], client_secret=p.microsoft["secret"], scope=scope)
            url = p.microsoft_url("token")
        else:
            if not p.google:
                raise exporter.Refused("signin_off")
            form.update(client_id=p.google["id"], client_secret=p.google["secret"])
            url = ENDPOINTS["google_token"]
        try:
            answer = call(url, form)
        except ProviderError as error:
            if error.name in ("invalid_grant", "interaction_required", "consent_required"):
                raise exporter.Refused("signin_expired", error.detail) from None
            raise
        if answer.get("refresh_token") and answer["refresh_token"] != self.record.get("refresh"):
            # Microsoft hands a new refresh token on each use.
            self.record["refresh"] = answer["refresh_token"]
            self.save()
        return answer

    def delegated(self, user, scope):
        account = self.providers.workspace
        if not account:
            raise exporter.Refused("signin_off")
        moment = int(time.time())
        head = b64url(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
        body = b64url(json.dumps({
            "iss": account["email"],
            "sub": user,
            "scope": scope,
            "aud": account["token_uri"],
            "iat": moment,
            "exp": moment + 3600,
        }).encode())
        signature = b64url(rs256(account["key"], f"{head}.{body}".encode()))
        try:
            return call(account["token_uri"], {"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": f"{head}.{body}.{signature}"})
        except ProviderError as error:
            if error.name in ("unauthorized_client", "access_denied", "invalid_grant"):
                raise exporter.Refused("delegation", error.detail) from None
            raise

    def imap_token(self, user):
        """The access token XOAUTH2 sends for the mailbox user."""
        if self.kind == "microsoft":
            return self.cached("imap", lambda: self.refreshed(f"offline_access {MICROSOFT_IMAP}"))
        if self.kind == "google":
            return self.cached("imap", lambda: self.refreshed(""))
        return self.cached(f"imap:{user.lower()}", lambda: self.delegated(user, GMAIL))

    def mailboxes(self):
        """The mailboxes of the organization: [{address, name}], at most MAX_MAILBOXES."""
        found = []
        if self.kind == "microsoft":
            token = self.cached("graph", lambda: self.refreshed(MICROSOFT_USERS))
            url = f"{ENDPOINTS['graph']}/users?$select=displayName,mail,userPrincipalName&$top=999"
            while url and len(found) < MAX_MAILBOXES:
                page = call(url, bearer=token)
                for user in page.get("value") or []:
                    if user.get("mail"):
                        found.append({"address": user["mail"], "name": user.get("displayName") or ""})
                url = page.get("@odata.nextLink")
        elif self.kind == "workspace":
            token = self.cached("directory", lambda: self.delegated(self.record["identity"]["email"], DIRECTORY_USERS))
            query = {"customer": "my_customer", "maxResults": "500", "projection": "basic", "orderBy": "email"}
            while len(found) < MAX_MAILBOXES:
                page = call(f"{ENDPOINTS['google_directory']}/users?{urllib.parse.urlencode(query)}", bearer=token)
                for user in page.get("users") or []:
                    if user.get("primaryEmail") and not user.get("suspended"):
                        found.append({"address": user["primaryEmail"], "name": (user.get("name") or {}).get("fullName") or ""})
                if not page.get("nextPageToken"):
                    break
                query["pageToken"] = page["nextPageToken"]
        else:
            found.append({"address": self.record["identity"]["email"], "name": self.record["identity"].get("name") or ""})
        found.sort(key=lambda entry: entry["address"].lower())
        return found[:MAX_MAILBOXES]


def identity_of(kind, claims):
    """Who signed in, from the claims of the id token, or None when they say nothing usable."""
    if kind == "microsoft":
        subject = claims.get("oid") or claims.get("sub")
        email = claims.get("email") or claims.get("preferred_username")
        tenant = claims.get("tid")
        owner = f"microsoft:{tenant}:{subject}"
    else:
        subject = claims.get("sub")
        email = claims.get("email")
        tenant = claims.get("hd")
        owner = f"google:{subject}"
        if claims.get("email_verified") is False:
            return None
    if not subject or not email or "@" not in email:
        return None
    return owner, {"email": email, "name": claims.get("name") or "", "tenant": tenant}
