# Mail export

A page where a person exports a whole mailbox, from Gmail, Yahoo, an internet
provider or any IMAP server, into one zip archive, then downloads it, now or
days later. The archive is the format Simply imports, so a person moving to
Simply finds every folder and every mail as it was.

With Microsoft and Google, the person can also sign in at the provider instead
of typing a password here, and an administrator can export at once every
mailbox of their organization. Each of these sign-ins is on only when its keys
are set in the `.env`; one set of keys serves every account of the provider in
the world.

It is a utility apart from the mail stack: its own Docker Compose project, its
own network, its own `.env`. It runs on any host with Docker, the mail server
included, and needs nothing of the stack.

The code lives in [`utils/mail-export/`](../../utils/mail-export/):

- [`docker-compose.yml`](../../utils/mail-export/docker-compose.yml) and
  [`.env.sample`](../../utils/mail-export/.env.sample), the only files to touch;
- [`ui/`](../../utils/mail-export/ui/), the page: Nuxt 4, Nuxt UI 4 and
  Tailwind 4, built like the manager. Light, dark or the system's theme, French
  or English after the browser, both changed from the top right corner. Its
  server does the HTTPS and hands every `/api` request to the API;
- [`api/server.py`](../../utils/mail-export/api/server.py), the API;
- [`api/jobs.py`](../../utils/mail-export/api/jobs.py), the exports on disk and the workers;
- [`api/exporter.py`](../../utils/mail-export/api/exporter.py), the IMAP side and the archive;
- [`api/oauth.py`](../../utils/mail-export/api/oauth.py), the sign-ins through Microsoft and Google;
- [`api/presets.py`](../../utils/mail-export/api/presets.py), the providers the page offers.

Two containers: `simply-mail-export-ui`, the page, the only one with a port on
the host, and `simply-mail-export-api`, Python 3.12 with its standard library
only, reached by the page alone on the network of the project. Nothing runs on
the host.

## Start it

```bash
cd utils/mail-export
cp .env.sample .env        # then set MAIL_EXPORT_CERT_NAME, the port...
docker compose up -d --build
```

The page answers on `https://<the mail server's name>:<MAIL_EXPORT_PORT>`, with
the certificate of the mail server. The port has to be open in the firewall.
No proxy of the host is needed: the page does its own HTTPS.

`docker compose down` stops it and keeps every export: they live on the host,
in `MAIL_EXPORT_DATA_PATH`. After `up` again, an export that was running takes
up where it was, without fetching again what it already has: by itself when it
was signed in through Microsoft or Google, whose tokens are kept; with a
password, it stops with "the service restarted" and the person continues it,
since the password is never kept.

## Settings (`utils/mail-export/.env`)

| Setting                               | Default                     | What it does                                                                                                                    |
| ------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `MAIL_EXPORT_PORT`                    | `51244`                     | port of the page on the host                                                                                                    |
| `MAIL_EXPORT_BIND`                    | `0.0.0.0`                   | interface it listens on; `127.0.0.1` keeps it for a proxy of this host                                                          |
| `MAIL_EXPORT_TLS`                     | `yes`                       | HTTPS with the mail server's certificate; `no` only behind a proxy doing HTTPS                                                  |
| `MAIL_EXPORT_LETSENCRYPT_PATH`        | `/etc/letsencrypt`          | where the certificates are on the host                                                                                          |
| `MAIL_EXPORT_CERT_NAME`               | `mail.example.com`          | the certificate, `live/<name>/` in that folder; a renewed certificate is taken within the hour, by the page alone               |
| `MAIL_EXPORT_DATA_PATH`               | `../../volumes/mail-export` | where the exports are kept on the host, ignored by git like all of `volumes/`                                                   |
| `MAIL_EXPORT_PARALLEL`                | `2`                         | exports copied at the same time, the others wait in line                                                                        |
| `MAIL_EXPORT_KEEP_DAYS`               | `7`                         | days an archive is kept once finished, and a stopped export once left                                                           |
| `MAIL_EXPORT_MIN_FREE_MB`             | `2048`                      | room kept free on the disk: below it an export pauses, to be continued later                                                    |
| `MAIL_EXPORT_ALLOW_PRIVATE`           | `no`                        | `yes` lets the page reach servers of a private network and IMAP without TLS, for tests                                          |
| `MAIL_EXPORT_PUBLIC_URL`              |                             | the address of the page as people open it, `https://<name>:<port>`: the provider sends them back to it after the sign-in        |
| `MAIL_EXPORT_MICROSOFT_CLIENT_ID`     |                             | the application of Microsoft Entra ID; with the secret and the public URL, turns on the Microsoft sign-in                       |
| `MAIL_EXPORT_MICROSOFT_CLIENT_SECRET` |                             | its client secret                                                                                                               |
| `MAIL_EXPORT_MICROSOFT_TENANT`        | `common`                    | `common` takes every Microsoft account, work, school or personal                                                                |
| `MAIL_EXPORT_GOOGLE_CLIENT_ID`        |                             | the OAuth client of Google Cloud, Web application type; with the secret and the public URL, turns on the Google sign-in         |
| `MAIL_EXPORT_GOOGLE_CLIENT_SECRET`    |                             | its client secret                                                                                                               |
| `MAIL_EXPORT_GOOGLE_SERVICE_ACCOUNT`  |                             | the JSON key of a service account, a file of the data folder named relative to it; turns on the Google Workspace administrators |

The data folder is created by Docker on the first `up`. Created by hand, it has
to belong to root: the API runs as root with every capability dropped, on a
read-only file system, like the page.

## What a person does

1. Picks a provider, or **Another server** to type the IMAP server, the port and
   the security (TLS on 993, STARTTLS on 143), then the address and the password.
2. **Start the export**: the page signs in to the server first, so a wrong
   password is told at once. The export then runs without the page: it can be
   closed.
3. Comes back later, from the same browser or another one. The provider, the
   server and the address are remembered by the browser, never the password.
   **Find my export** with the password shows where it is, and the archive once
   it is ready.
4. **Download the archive**. A broken download continues where it stopped.
5. **Continue the export** after a stop, **Export again** for a fresh copy, or
   **Delete the archive**.

The password reads the mailbox while the export runs, in memory only. What
stays on disk is a scrypt fingerprint of it, which proves that whoever asks for
the archive typed the same password. An export that stops forgets the password:
continuing it asks for it again.

### Signing in through Microsoft or Google

With **Outlook.com, Hotmail, Microsoft 365** or **Gmail, Google Workspace**
picked, and the keys of that provider set, the page shows two buttons:

- **Sign in with Microsoft** or **Sign in with Google**: the person signs in at
  the provider, their password typed there, never here, and exports their own
  mailbox.
- **Several mailboxes of my organization** (Microsoft) or **Google Workspace
  administrator: the mailboxes of the domain**: an administrator signs in once.
  **List the mailboxes** shows every mailbox of the organization and whether
  this sign-in opens it; the ones it opens are ticked. **Export the ticked
  mailboxes** starts one export per mailbox, each with its own archive.

The page then shows the account and its exports, each with its progress, its
download, **Continue**, **Export again** and **Delete**. Coming back later, the
person signs in again and finds them: an export belongs to the account that
signed in, not to a password.

- **Microsoft 365**: the administrator role alone does not open the mailboxes.
  Microsoft lets an account open another mailbox only with full access to it:
  Exchange admin center, Recipients, Mailboxes, the mailbox, Delegation, Read
  and manage (Full Access), add the account. Microsoft can take up to an hour to
  apply it. A mailbox without it is listed as **No full access**. Addresses
  can also be typed, one per line, for a mailbox the list does not show.
- **Google Workspace**: the service account reads every mailbox of the domain
  once its administrator has authorized it. Only an administrator who can list
  the users of the domain signs in this way, and only the mailboxes of that
  list are exported: a domain never reaches the mailboxes of another one that
  authorized the same service.

### Turning the sign-ins on

Each is done once, by whoever installs the mail export, and serves every
account of the provider. Set `MAIL_EXPORT_PUBLIC_URL` first, to the address the
page is opened at.

**Microsoft** (any Microsoft account, work, school or personal):

1. In the Microsoft Entra admin center (entra.microsoft.com), with an account
   that has a directory (a free Azure account creates one): App registrations,
   New registration. Supported account types:
   **Accounts in any organizational directory and personal Microsoft
   accounts**. Redirect URI: **Web**,
   `<MAIL_EXPORT_PUBLIC_URL>/api/oauth/microsoft/callback`.
2. Copy the Application (client) ID into `MAIL_EXPORT_MICROSOFT_CLIENT_ID`.
3. Certificates & secrets, New client secret: copy its value into
   `MAIL_EXPORT_MICROSOFT_CLIENT_SECRET`. It expires, at most two years later:
   put the date in a calendar.
4. `docker compose up -d`. The permissions are asked at the sign-in: reading the
   mailboxes over IMAP, and for the organization the list of its users. An
   organization that does not let its users approve applications themselves
   needs its administrator to approve this one once, at their first sign-in.

**Google** (Gmail):

1. In the Google Cloud console, a project, then APIs & Services, OAuth consent
   screen: External, with the scope `https://mail.google.com/`.
2. Credentials, Create credentials, OAuth client ID, **Web application**,
   authorized redirect URI `<MAIL_EXPORT_PUBLIC_URL>/api/oauth/google/callback`.
3. Copy the client ID and secret into `MAIL_EXPORT_GOOGLE_CLIENT_ID` and
   `MAIL_EXPORT_GOOGLE_CLIENT_SECRET`.

Google classes `https://mail.google.com/` as restricted: until the application
passes Google's verification, which asks for a paid security assessment each
year, people see a warning that the application is not verified, and at most
100 accounts can use it. While the consent screen is in Testing, only the test
users listed there sign in, for 7 days at a time. The app password of the
Gmail preset needs none of this.

**Google Workspace administrators** (needs the Google keys above):

1. In the same project, enable the **Admin SDK API**.
2. IAM & Admin, Service accounts, Create service account; then Keys, Add key,
   JSON. Put the file in the data folder and its name in
   `MAIL_EXPORT_GOOGLE_SERVICE_ACCOUNT`.
3. Give each domain administrator the Client ID of the service account (the
   long number on its page). In their Admin console: Security, Access and data
   control, API controls, Manage domain wide delegation, Add new, that Client
   ID and the scopes
   `https://mail.google.com/,https://www.googleapis.com/auth/admin.directory.user.readonly`.
   IMAP has to be on for the users: Apps, Google Workspace, Gmail, End user
   access.

Domain-wide delegation needs no verification by Google.

### What each provider needs

- **Gmail**: IMAP turned on in the Gmail settings, and an app password (Google
  account, Security, 2-Step Verification, App passwords). The password of the
  account is refused. The virtual folders All Mail, Starred and Important are
  not copied: their mails are in the other folders. A label is a folder, so a
  mail with two labels is in two folders, as an IMAP client shows it. Gmail
  serves about 2.5 GB a day over IMAP: a larger mailbox stops, and the person
  continues it the next day.
- **Yahoo, iCloud, AOL, Zoho**: an app password, made in the security settings
  of the account.
- **Outlook.com, Hotmail, Microsoft 365**: Microsoft refuses the password over
  IMAP: only the Microsoft sign-in above exports them.
- **Google Workspace**: an app password per mailbox, or the administrator
  sign-in above for every mailbox of the domain.

## How an export runs

Each export is a folder `exports/<id>/` of the data path:

- `job.json`: state, progress, the fingerprint of the password or the account
  that signed in, the dates;
- `staging/`: each mail as soon as it is fetched, `<folder>/<uid>.eml`, and
  `<folder>.jsonl` with its flags and date, then `folders.json`;
- `export.zip`: the archive, built from `staging/` once every folder is copied;
  `staging/` is then deleted.

The source is only read: folders are opened with EXAMINE and mails fetched with
`BODY.PEEK[]`, so an unread mail stays unread. Mails come 25 at a time. A
dropped connection is opened again, up to five times with a growing pause; a
folder whose UIDVALIDITY changed is copied again from the start. A continued
export skips the mails it already has and takes the flags as they are now.

States: `queued`, `running`, `building` (the archive), `done`, `interrupted`
(with its reason: the source, the disk, a restart).

A sign-in through Microsoft or Google is a file `grants/<id>.json` of the data
path, `0600`: the account and its refresh token, which the export uses to get a
fresh access token for IMAP (XOAUTH2) whenever the one it has is about to
expire. The file is deleted once no export still to finish needs it and no
session is open on it, twelve hours after its last use at the most.

## The archive

A zip that Simply imports, and that the manager will export in turn:

```text
manifest.json
messages/0001/000001.eml
messages/0001/000002.eml
messages/0002/000001.eml
...
```

Each `.eml` is the mail byte for byte as the source served it (RFC 5322, CRLF
line ends), any mail client opens it. `manifest.json` says the rest:

```json
{
  "format": "simply-mailbox-export",
  "version": 1,
  "createdAt": "2026-12-31T10:49:01+00:00",
  "source": {
    "host": "imap.example.com",
    "port": 993,
    "security": "tls",
    "user": "someone@example.com"
  },
  "totals": { "folders": 9, "messages": 71, "bytes": 4225423 },
  "folders": [
    {
      "dir": "messages/0001",
      "name": "Clients/Été 2024",
      "parts": ["Clients", "Été 2024"],
      "specialUse": null,
      "subscribed": true,
      "selectable": true,
      "uidValidity": 1798714063,
      "messages": [
        {
          "file": "000001.eml",
          "uid": 9,
          "flags": ["\\Seen", "$Project"],
          "internalDate": "2026-12-21T10:09:00+01:00",
          "size": 297
        }
      ]
    }
  ]
}
```

- `parts` is the path of the folder, level by level, whatever separator the
  source used (`.` or `/`); `name` joins it with `/`. `INBOX` is always `INBOX`.
- `specialUse` is `\Sent`, `\Drafts`, `\Trash`, `\Junk`, `\Archive` or `null`:
  the role the server gives, or one found by name for a server that gives none
  (Sent Items, Deleted Items, Junk Email, Corbeille...). The import puts those
  mails in Simply's own folder of that role.
- `flags` are the IMAP flags and keywords, `\Recent` left out; `internalDate`
  is the date the source received the mail.
- A folder may also carry `skipped` (a virtual folder, no mails), `gone`
  (deleted at the source during the export, what was copied kept), `error` (the
  source refused to open it) or `missing` (mails gone between the list and the
  copy).

## Safety

- HTTPS with the mail server's certificate, HSTS, no framing, no third-party
  resource: the icons and the flags are in the page.
- The API has no port on the host: only the page reaches it, and gives it the
  address of the person, for the limits below.
- The page only reaches servers on the Internet: a name that resolves to a
  private, loopback or link-local address is refused, and the connection goes to
  the address that was checked. IMAP without TLS is refused, since the password
  would travel in clear.
- Ten failed sign-ins or password checks from one address in 15 minutes block it
  for the rest of the window (HTTP 429).
- The download link holds a token valid 12 hours, given after the password or
  the sign-in was checked, and the page sends no referrer.
- A sign-in through a provider uses PKCE and a one-time state that expires in
  ten minutes. The session it opens lives in the tab only (`sessionStorage`),
  12 hours at most; **Sign out** ends it at once.
- Archives are written `0600`, in folders `0700`.

## API

| Route                                  | Body or token                                                       | Answer                                                                                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/presets`                     |                                                                     | the providers, whether plain IMAP is allowed, and which sign-ins are on                                                                                               |
| `POST /api/exports`                    | `host`, `port`, `security`, `insecure`, `user`, `password`, `again` | signs in, then the export of this mailbox: the one running, the finished one, the stopped one continued, or a new one (`again` replaces a finished one); with a token |
| `POST /api/exports/lookup`             | `host`, `user`, `password`                                          | the export of this mailbox for this password, with a token, or 404                                                                                                    |
| `GET /api/exports/:id`                 | `Authorization: Bearer <token>`, or the session of its account      | its state and progress                                                                                                                                                |
| `GET /api/exports/:id/download?token=` |                                                                     | the archive, with `Range`                                                                                                                                             |
| `DELETE /api/exports/:id`              | `Authorization: Bearer <token>`                                     | deletes the export and its archive                                                                                                                                    |
| `GET /api/oauth/:provider/start?mode=` | `microsoft` or `google`, `mailbox` or `organization`                | sends the browser to the provider                                                                                                                                     |
| `GET /api/oauth/:provider/callback`    | from the provider                                                   | back to `/#session=<token>`, or `/#signin_error=<code>`                                                                                                               |
| `GET /api/session`                     | `Authorization: Bearer <session>`                                   | the account and its exports                                                                                                                                           |
| `POST /api/session/mailboxes`          | `Authorization: Bearer <session>`                                   | the mailboxes of the organization, each with `access`: `true`, `false` or `null` when unknown                                                                         |
| `POST /api/session/exports`            | `mailboxes`, `again`, with the session                              | starts or finds the export of each mailbox; `errors` lists the ones refused                                                                                           |
| `DELETE /api/session`                  | `Authorization: Bearer <session>`                                   | signs out                                                                                                                                                             |
| `GET /api/health`                      |                                                                     | `{"ok": true}`                                                                                                                                                        |

Errors answer `{"error": {"code", "detail"}}`, `detail` being the server's own
words when there are some.

## Debug

```bash
docker logs -f simply-mail-export-api  # one line per request, without tokens
docker logs -f simply-mail-export-ui   # the page: its start, its certificate
cat ../../volumes/mail-export/exports/*/job.json | jq '{state, progress, error}'   # as root
```
