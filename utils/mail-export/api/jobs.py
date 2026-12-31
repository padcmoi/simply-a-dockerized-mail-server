"""The exports, one folder each under /data/exports, run by a few workers.

The password of a mailbox lives in memory only, while its export waits or runs.
On disk, an export keeps a scrypt fingerprint of it, which proves later that
whoever asks for the archive typed the same password.

An export signed in through Microsoft or Google has no password: it belongs to
the account that signed in, and reads the mailbox with the tokens of that
sign-in, kept under /data/grants until no export needs them. With them, an
export stopped by a restart of the service takes up again by itself.
"""

import base64
import collections
import concurrent.futures
import datetime
import hashlib
import hmac
import imaplib
import json
import os
import re
import secrets
import shutil
import threading
import time
import traceback

import exporter
import oauth

ACTIVE = ("queued", "running", "building")
TOKEN_SECONDS = 12 * 3600
SAVE_EVERY = 2.0
SCRYPT = {"n": 2 ** 14, "r": 8, "p": 1}
PROBES = 8


def now():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)


def iso(moment):
    return moment.isoformat() if moment else None


def fingerprint(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, dklen=32, **SCRYPT)


def same_mailbox(settings, other):
    return settings["host"].lower() == other["host"].lower() and settings["user"].lower() == other["user"].lower()


class Job:
    def __init__(self, record, folder):
        self.record = record
        self.folder = folder
        self.saved = 0.0

    @property
    def id(self):
        return self.record["id"]

    @property
    def archive(self):
        return os.path.join(self.folder, "export.zip")

    def save(self, force=True):
        if not force and time.monotonic() - self.saved < SAVE_EVERY:
            return
        self.record["updatedAt"] = iso(now())
        path = os.path.join(self.folder, "job.json")
        with open(path + ".tmp", "w", encoding="utf-8") as handle:
            json.dump(self.record, handle, ensure_ascii=False)
        os.replace(path + ".tmp", path)
        self.saved = time.monotonic()

    def matches(self, password):
        secret = self.record.get("secret")
        if not secret:
            return False
        expected = base64.b64decode(secret["hash"])
        return hmac.compare_digest(fingerprint(password, base64.b64decode(secret["salt"])), expected)

    def view(self, position=None):
        record = self.record
        return {
            "id": record["id"],
            "state": record["state"],
            "source": {key: record["source"].get(key) for key in ("host", "port", "security", "user", "insecure")},
            "signIn": record.get("signIn"),
            "progress": record["progress"],
            "error": record.get("error"),
            "archive": record.get("archive"),
            "createdAt": record["createdAt"],
            "startedAt": record.get("startedAt"),
            "finishedAt": record.get("finishedAt"),
            "expiresAt": record.get("expiresAt"),
            "position": position,
        }


class Store:
    def __init__(self, root, settings, providers):
        self.root = os.path.join(root, "exports")
        self.grant_root = os.path.join(root, "grants")
        os.makedirs(self.root, exist_ok=True)
        os.makedirs(self.grant_root, mode=0o700, exist_ok=True)
        self.settings = settings
        self.providers = providers
        self.lock = threading.Lock()
        self.wake = threading.Condition(self.lock)
        self.jobs = {}
        self.grants = {}
        self.queue = collections.deque()
        self.secrets = {}
        self.stops = set()
        self.tokens = {}
        self.sessions = {}
        self.load()
        for _ in range(settings["parallel"]):
            threading.Thread(target=self.work, daemon=True).start()
        threading.Thread(target=self.janitor, daemon=True).start()

    def load(self):
        for name in sorted(os.listdir(self.grant_root)):
            try:
                with open(os.path.join(self.grant_root, name), encoding="utf-8") as handle:
                    record = json.load(handle)
            except (OSError, ValueError):
                continue
            if name == f"{record.get('id')}.json":
                self.grants[record["id"]] = oauth.Grant(record, self.grant_root, self.providers)
        resume = []
        for name in sorted(os.listdir(self.root)):
            folder = os.path.join(self.root, name)
            try:
                with open(os.path.join(folder, "job.json"), encoding="utf-8") as handle:
                    record = json.load(handle)
            except (OSError, ValueError):
                continue
            job = Job(record, folder)
            if record["state"] in ACTIVE:
                record["state"] = "interrupted"
                record["error"] = {"code": "restarted", "detail": None}
                job.save()
                if record.get("grant") in self.grants:
                    resume.append(job)
            self.jobs[job.id] = job
        with self.lock:
            for job in resume:
                self.enqueue(job, self.credential(self.grants[job.record["grant"]]))

    def room_left(self):
        return shutil.disk_usage(self.root).free - self.settings["min_free"]

    def position(self, job):
        try:
            return self.queue.index(job.id) + 1
        except ValueError:
            return None

    def view(self, job):
        with self.lock:
            return job.view(self.position(job))

    def mine(self, settings, password):
        with self.lock:
            candidates = [job for job in self.jobs.values() if same_mailbox(settings, job.record["source"])]
        found = [job for job in candidates if job.matches(password)]
        found.sort(key=lambda job: job.record["createdAt"], reverse=True)
        return found

    def start(self, settings, password, again):
        probe = exporter.Source(settings, password, self.settings["allow_private"])
        probe.connect()
        probe.close()
        mine = self.mine(settings, password)
        for job in mine:
            if job.record["state"] == "interrupted":
                job.record["source"] = settings
        return self.reuse_or_create(mine, again, password, lambda: self.create(settings, password=password))

    def reuse_or_create(self, mine, again, credential, make):
        with self.lock:
            for job in mine:
                if job.record["state"] in ACTIVE:
                    return job
            if not again:
                for job in mine:
                    if job.record["state"] == "done":
                        return job
                for job in mine:
                    if job.record["state"] == "interrupted" and job.id in self.jobs:
                        self.enqueue(job, credential)
                        return job
            for job in mine:
                self.remove_locked(job)
            job = make()
            self.enqueue(job, credential)
            return job

    def lookup(self, settings, password):
        mine = self.mine(settings, password)
        return mine[0] if mine else None

    def create(self, settings, password=None, grant=None):
        job_id = secrets.token_hex(16)
        folder = os.path.join(self.root, job_id)
        os.makedirs(folder, mode=0o700)
        record = {
            "id": job_id,
            "state": "queued",
            "source": settings,
            "progress": {"folders": 0, "foldersDone": 0, "messages": 0, "messagesDone": 0, "bytes": 0, "folder": None},
            "error": None,
            "archive": None,
            "createdAt": iso(now()),
        }
        if grant is None:
            salt = secrets.token_bytes(16)
            record["secret"] = {
                "salt": base64.b64encode(salt).decode(),
                "hash": base64.b64encode(fingerprint(password, salt)).decode(),
            }
        else:
            record.update(owner=grant.owner, grant=grant.id, signIn=grant.kind)
        job = Job(record, folder)
        job.save()
        self.jobs[job_id] = job
        return job

    def enqueue(self, job, credential):
        job.record["state"] = "queued"
        job.record["error"] = None
        job.save()
        self.secrets[job.id] = credential
        if job.id not in self.queue:
            self.queue.append(job.id)
        self.wake.notify()

    def remove(self, job):
        with self.lock:
            self.remove_locked(job)

    def remove_locked(self, job):
        self.jobs.pop(job.id, None)
        self.secrets.pop(job.id, None)
        try:
            self.queue.remove(job.id)
        except ValueError:
            pass
        for token, (owner, _expires) in list(self.tokens.items()):
            if owner == job.id:
                del self.tokens[token]
        if job.record["state"] in ("running", "building"):
            # The worker deletes the folder once it has stopped.
            self.stops.add(job.id)
        else:
            shutil.rmtree(job.folder, ignore_errors=True)

    def token_for(self, job):
        token = secrets.token_urlsafe(32)
        with self.lock:
            self.tokens[token] = (job.id, time.time() + TOKEN_SECONDS)
        return token

    def job_for(self, job_id, token):
        with self.lock:
            job = self.jobs.get(job_id)
            if job is None:
                return None
            owner = self.tokens.get(token or "")
            if owner and owner[0] == job_id and owner[1] >= time.time():
                return job
            grant = self.session_locked(token)
            if grant is not None and job.record.get("owner") == grant.owner:
                return job
            return None

    # Sign-ins through a provider.

    def credential(self, grant):
        return grant.imap_token

    def sign_in(self, kind, mode, owner, identity, tokens):
        """Keeps the sign-in, one per account and provider, and opens a session on it."""
        with self.lock:
            grant = next((g for g in self.grants.values() if g.owner == owner and g.kind == kind), None)
            if grant is None:
                record = {"id": secrets.token_hex(16), "kind": kind, "owner": owner}
                grant = oauth.Grant(record, self.grant_root, self.providers)
                self.grants[grant.id] = grant
            grant.record.update(mode=mode, identity=identity)
            if tokens.get("refresh_token"):
                grant.record["refresh"] = tokens["refresh_token"]
            grant.cache.clear()
            if kind != "workspace" and tokens.get("access_token"):
                grant.cache["imap"] = (tokens["access_token"], time.time() + int(tokens.get("expires_in") or 3600))
            grant.save()
            session = secrets.token_urlsafe(32)
            self.sessions[session] = (grant.id, time.time() + TOKEN_SECONDS)
            return grant, session

    def session_locked(self, token):
        entry = self.sessions.get(token or "")
        if not entry or entry[1] < time.time():
            return None
        return self.grants.get(entry[0])

    def session(self, token):
        with self.lock:
            return self.session_locked(token)

    def sign_out(self, token):
        with self.lock:
            self.sessions.pop(token or "", None)

    def exports_of(self, grant):
        with self.lock:
            found = [job for job in self.jobs.values() if job.record.get("owner") == grant.owner]
            found.sort(key=lambda job: (job.record["source"]["user"].lower(), job.record["createdAt"]))
            return [job.view(self.position(job)) for job in found]

    def settings_for(self, grant, address):
        host, port = grant.imap()
        return {"host": host, "port": port, "security": "tls", "user": address, "insecure": False}

    def mailboxes(self, grant):
        """The mailboxes of the account, each with whether this sign-in opens it: True, False, or None when unknown."""
        listed = grant.mailboxes()
        if grant.kind == "workspace":
            # The service account opens any mailbox of every domain that authorized it: only this administrator's are allowed.
            grant.record["allowed"] = [entry["address"].lower() for entry in listed]
            grant.save()

        def opens(entry):
            try:
                source = exporter.Source(self.settings_for(grant, entry["address"]), self.credential(grant), self.settings["allow_private"])
                source.connect()
                source.close()
                return True
            except exporter.Refused as error:
                return False if error.code in ("signin", "delegation") else None

        with concurrent.futures.ThreadPoolExecutor(PROBES) as pool:
            for entry, access in zip(listed, pool.map(opens, listed)):
                entry["access"] = access
        return listed

    def start_signed(self, grant, address, again):
        if grant.kind == "workspace" and address.lower() not in (grant.record.get("allowed") or []):
            raise exporter.Refused("not_allowed", address)
        if grant.record.get("mode") != "organization" and address.lower() != grant.record["identity"]["email"].lower():
            raise exporter.Refused("not_allowed", address)
        settings = self.settings_for(grant, address)
        probe = exporter.Source(settings, self.credential(grant), self.settings["allow_private"])
        probe.connect()
        probe.close()
        with self.lock:
            mine = [job for job in self.jobs.values()
                    if job.record.get("owner") == grant.owner and job.record["source"]["user"].lower() == address.lower()]
        mine.sort(key=lambda job: job.record["createdAt"], reverse=True)
        for job in mine:
            job.record["grant"] = grant.id
        return self.reuse_or_create(mine, again, self.credential(grant), lambda: self.create(settings, grant=grant))

    # Workers.

    def work(self):
        while True:
            with self.wake:
                while not self.queue:
                    self.wake.wait()
                job = self.jobs.get(self.queue.popleft())
                if job is None or job.id not in self.secrets:
                    continue
                secret = self.secrets[job.id]
                job.record["state"] = "running"
                job.record["startedAt"] = iso(now())
                job.record["finishedAt"] = None
                job.save()
            self.run(job, secret)

    def run(self, job, secret):
        source = exporter.Source(job.record["source"], secret, self.settings["allow_private"])
        staging = exporter.Staging(os.path.join(job.folder, "staging"))

        def report(**values):
            with self.lock:
                job.record["progress"].update(values)
                job.save(force=False)

        def stopping():
            return job.id in self.stops

        try:
            exporter.copy_mailbox(source, staging, report, stopping, self.room_left)
            source.close()
            with self.lock:
                job.record["state"] = "building"
                job.save()
            if self.room_left() < staging.size():
                raise exporter.Refused("build_disk")
            info = {key: job.record["source"][key] for key in ("host", "port", "security", "user")}
            size = exporter.build_archive(staging, job.archive, info, report, stopping)
            shutil.rmtree(staging.root, ignore_errors=True)
            finished = now()
            stamp = finished.strftime("%Y-%m-%d")
            with self.lock:
                job.record["state"] = "done"
                job.record["finishedAt"] = iso(finished)
                job.record["expiresAt"] = iso(finished + datetime.timedelta(days=self.settings["keep_days"]))
                job.record["archive"] = {"size": size, "name": f"{re.sub(r'[^A-Za-z0-9@._-]', '_', job.record['source']['user'])}-{stamp}.zip"}
                job.record["progress"]["folder"] = None
                job.save()
        except exporter.Stopped:
            pass
        except exporter.Refused as error:
            self.interrupt(job, error.code, error.detail)
        except (imaplib.IMAP4.error, OSError) as error:
            self.interrupt(job, "source", exporter.words_of(error))
        except Exception as error:
            traceback.print_exc()
            self.interrupt(job, "internal", repr(error))
        finally:
            source.close()
            with self.lock:
                self.secrets.pop(job.id, None)
                if job.id in self.stops:
                    self.stops.discard(job.id)
                    shutil.rmtree(job.folder, ignore_errors=True)

    def interrupt(self, job, code, detail):
        with self.lock:
            if job.id in self.stops:
                return
            job.record["state"] = "interrupted"
            job.record["error"] = {"code": code, "detail": detail}
            job.save()

    def janitor(self):
        while True:
            time.sleep(600)
            moment = now()
            keep = datetime.timedelta(days=self.settings["keep_days"])
            with self.lock:
                for job in list(self.jobs.values()):
                    record = job.record
                    if record["state"] == "done" and record.get("expiresAt") and datetime.datetime.fromisoformat(record["expiresAt"]) < moment:
                        self.remove_locked(job)
                    elif record["state"] == "interrupted" and datetime.datetime.fromisoformat(record["updatedAt"]) + keep < moment:
                        self.remove_locked(job)
                for token, (_owner, expires) in list(self.tokens.items()):
                    if expires < time.time():
                        del self.tokens[token]
                for token, (_grant, expires) in list(self.sessions.items()):
                    if expires < time.time():
                        del self.sessions[token]
                # The tokens of a sign-in stay while an export may still need them or a session is open.
                needed = {job.record.get("grant") for job in self.jobs.values() if job.record["state"] != "done"}
                needed |= {grant_id for grant_id, _expires in self.sessions.values()}
                for grant in list(self.grants.values()):
                    if grant.id not in needed and grant.record.get("updatedAt", 0) + TOKEN_SECONDS < time.time():
                        del self.grants[grant.id]
                        try:
                            os.remove(os.path.join(self.grant_root, f"{grant.id}.json"))
                        except OSError:
                            pass
