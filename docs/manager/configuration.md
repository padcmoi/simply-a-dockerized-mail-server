# Configuration (root only)

Server-wide settings that belong to nobody's domain: how the manager sends mail,
how the server's own mail leaves (directly or through relays),
when it sends notification mail, its own public address, and how long it keeps
the machine's recorded figures. The whole area is
**root only**. The API routes under `/config/**` are guarded by
[`RootGuard`](../../manager-api/src/core/auth/root.guard.ts), not by the ACL, so
they never appear in the permission catalogue; the pages carry
`definePageMeta({ rootOnly: true })` and the sidebar shows the Configuration
entry only when `auth.session.isRoot` is true.

[`/config`](../../manager-ui/app/pages/config/index.vue) is a landing page of
cards, one per area below.

## Where it is stored

Three tables, all read-only to everything but this area:

- `mail_settings` -- one row per provider (Brevo, SMTP), one of them marked
  active. Holds the host, port, credentials and the verified sender.
- `app_settings` -- a generic **key/value** store: `key`, `type_field`
  (`enum('number','string')`), `value`, `updated_at`, one row per setting.
  Adding a server-wide option is a new row, not a schema change, which is what
  makes the table reusable.
  [`AppSettingsService`](../../manager-api/src/core/settings/app-settings.service.ts)
  reads every row, casts each `value` by its `type_field`, caches a typed view
  and serves it synchronously, and writes back key by key with an upsert. The
  cache reloads on change, so a new value applies without a restart.

## Mail sending

[`/config/mail`](../../manager-ui/app/pages/config/mail.vue), driven by
[`useMailConfig`](../../manager-ui/app/composables/useMailConfig.ts). It answers
one question: which server does the manager send its mail through (invitations,
notification summaries, verification codes).

Two providers, plus off:

- **Brevo** -- the relay is known (`smtp-relay.brevo.com:587`); you fill in the
  SMTP login, the SMTP key and a verified sender.
- **SMTP** -- any secure mail server worldwide. Host is required, credentials are
  optional (a relay with no authentication is allowed, e.g. the internal
  `mail-postfix:25`).
- **Off** disables outbound mail entirely: nothing is sent and the other mail
  controls lock.

TLS is not a checkbox; it is derived from the port so it cannot be set wrong:
465 means implicit TLS, any other port means STARTTLS, and an authenticated
non-465 host is required to upgrade (`requireTLS`). This is what makes a plain
`587` server connect instead of failing with an SSL "wrong version number".

### Verifying a provider before it goes live

A provider is not trusted on save. The page is a three-step stepper
(Configuration, Verification, Active):

1. Save the config. A six-digit code is mailed to the signed-in root through that
   exact provider config.
2. Enter the code. A correct code validates the provider and makes it the active
   one.
3. Active. The provider is live.

Every step shows a green check when the current provider is validated and a red
cross when it is not, so the stepper doubles as a status light. `POST
/config/mail/select` re-activates an already-validated provider without a new
code; `POST /config/mail/disable` turns mail off while keeping each provider's
validation.

### The stored password never leaves the server

`GET /config/mail` returns a `hasPassword` boolean, never the secret. A
configured provider therefore renders **read-only** (a description list plus a
**Modifier** button) and the password shows as a fixed dotted placeholder, which
is decorative, not the real value. Editing swaps in the inputs with **Valider**
and **Annuler**; leaving the password blank on save keeps the stored one.

- `postfix_relays` -- the outbound relays of the Postfix page, one row per
  relay with its `position`, and its key sealed in `secret_cipher`.

## Postfix: how the server's mail leaves

[`/admin/config/postfix`](../../manager-ui/app/pages/admin/config/postfix/[[tab]].vue),
driven by [`usePostfixConfig`](../../manager-ui/app/composables/usePostfixConfig.ts)
and [`usePostfixOutbound`](../../manager-ui/app/composables/usePostfixOutbound.ts).
Mail sending above only concerns the manager's own mail. This page concerns
everything the server sends: the hosted mailboxes, the applications that send
through it, the bounces. It holds three routed tabs, saved together as one
version by the button under them:

| Tab           | Route                             | Holds                                                          |
| ------------- | --------------------------------- | -------------------------------------------------------------- |
| Bounces       | `/admin/config/postfix` (default) | the sender of the delivery notices                             |
| Queue         | `/admin/config/postfix/queue`     | when a sender is warned of a delay, when a message is given up |
| Outbound mail | `/admin/config/postfix/outbound`  | local delivery or relays                                       |

Switching tab keeps what was typed in the others (the page is one instance for
the three routes), and a tab whose fields hold an error carries a warning badge,
since the save button covers the three. Any other segment is a 404.

### Outbound mail: local or relay

The relays themselves, provider by provider, what the relay mode can and cannot
do and how to check it: [relay/](../relay/). This section describes the screen.

- **Local**, the default and the only mode before 2.1. Postfix hands every
  message to the recipient's own server, from the server's address. Its reverse
  DNS, its HELO name and its reputation decide where the mail lands (see
  [deliverability.md](../delivery/deliverability.md)).
- **Relay**, since 2.1. The mail of the hosted domains leaves through one to five
  outside relays, tried in order: the next one only serves when the one before
  it does not answer. A relay that answers and permanently refuses a message
  does not pass it on, the message returns to its sender. This is the answer
  when the server's address is new, poorly rated, or has a generic reverse DNS.

What goes where in relay mode:

| Mail                                                 | Route                                 |
| ---------------------------------------------------- | ------------------------------------- |
| sender is an active hosted domain, recipient outside | the relays, in order                  |
| bounce (empty sender)                                | direct, from the server's address     |
| forward of a message whose sender is outside         | direct, a relay would refuse it       |
| between two mailboxes of the server                  | local delivery, unchanged             |
| received mail                                        | unchanged, the relays receive nothing |
| DMARC aggregate report this server sends             | the relays, only when allowed below   |

Users and applications change nothing: same SMTP server, same credentials. The
relay's provider sees all the mail it carries, personal mailboxes included.

The aggregate reports of **DMARC reports** leave from the `dmarc_reports`
mailbox of a hosted domain, so in relay mode through the relays, where each one
counts against their quota: one message per reported domain and per day. They
tell other domains what this server received from them and do nothing for the
delivery of its own mail. Under the explanation of the relay order, the switch
**Send the DMARC aggregate reports** is the very switch **Send the aggregate
reports** of the DMARC report settings, one setting shown in both places, so
that the quota they cost is decided where the relays are. Changing it from here
makes no new Postfix version. The API reads and takes it as
`outbound.dmarcReports`, the same value as `sendingEnabled` of `/dmarc/settings`.

The badge at the top of the page, next to the queue link and so seen on landing
whatever the tab, and again in the card's header, is the mode Postfix runs with
right now, not the one ticked in the form: blue for local, orange for relays, grey while Postfix has
not told it. The watcher reads it from Postfix's own `main.cf` each time it
writes its status, so a refused or rolled back version shows what really stayed
in force; the API answers it as `status.outboundMode`. While the form holds
another mode, a note beside the badge says the choice is not applied yet.

Each relay has a provider, a host, a port, a username, a key, and the SPF
mechanism the provider documents. Choosing a provider fills in its host, port
and mechanism, and the username when the provider fixes it for every account;
every field stays editable (the SES host has to match the account's region).
The labels and hints of the username and key fields follow the provider.

| Provider                     | Host                                 | Port | SPF mechanism                   | Username         |
| ---------------------------- | ------------------------------------ | ---- | ------------------------------- | ---------------- |
| Brevo                        | `smtp-relay.brevo.com`               | 587  | `include:spf.brevo.com`         | SMTP login       |
| Amazon SES                   | `email-smtp.eu-west-3.amazonaws.com` | 587  | `include:amazonses.com`         | SMTP credentials |
| Scaleway Transactional Email | `smtp.tem.scaleway.com`              | 587  | `include:_spf.tem.scaleway.com` | project ID       |
| Mailgun (EU)                 | `smtp.eu.mailgun.org`                | 587  | `include:eu.mailgun.org`        | SMTP credentials |
| Mailgun (US)                 | `smtp.mailgun.org`                   | 587  | `include:mailgun.org`           | SMTP credentials |
| SendGrid                     | `smtp.sendgrid.net`                  | 587  | `include:sendgrid.net`          | `apikey`         |
| Postmark                     | `smtp.postmarkapp.com`               | 587  | `include:spf.mtasv.net`         | server token     |
| Mailjet                      | `in-v3.mailjet.com`                  | 587  | `include:spf.mailjet.com`       | API key          |
| SparkPost (EU)               | `smtp.eu.sparkpostmail.com`          | 587  | `include:eu.sparkpostmail.com`  | `SMTP_Injection` |
| SparkPost (US)               | `smtp.sparkpostmail.com`             | 587  | `include:sparkpostmail.com`     | `SMTP_Injection` |
| SMTP2GO                      | `mail.smtp2go.com`                   | 587  | `include:spf.smtp2go.com`       | SMTP user        |
| Elastic Email                | `smtp.elasticemail.com`              | 2525 | `include:_spf.elasticemail.com` | SMTP credentials |
| Mandrill                     | `smtp.mandrillapp.com`               | 587  | `include:spf.mandrillapp.com`   | SMTP username    |
| Google Workspace relay       | `smtp-relay.gmail.com`               | 587  | `include:_spf.google.com`       | user address     |
| Other provider               | typed in                             | 587  | typed in                        | typed in         |

The presets live in
[`postfixRelay.ts`](../../manager-ui/app/utils/postfixRelay.ts), with the link
to each provider's own guide for authenticating a domain; the API keeps the list
of provider ids in `RELAY_PROVIDERS`
([`postfix-settings.validation.ts`](../../manager-api/src/core/postfix/postfix-settings.validation.ts)),
an enum of `postfix_relays.provider`. TLS is required (STARTTLS);
port 465 is refused, because postfix sets implicit TLS per transport and not per
relay, and every provider offering 465 also offers 587 or 2525. **Test the
connection** (`POST /config/postfix/relay-test`) signs in the way postfix will,
over TLS, and sends nothing; with no key typed it uses the stored one.

### The relay keys

- Stored sealed in `postfix_relays.secret_cipher` (AES-256-GCM, keyed by
  `MANAGER_API_TOKEN_PEPPER`). `GET /config/postfix` answers `hasSecret`, never
  the key, and the activity journal names the relays by `host:port` only.
- A stored key follows its relay only while the host and the port stay the
  same: changed, the key must be typed again, rather than be handed to another
  server.
- Written for postfix in `relay-credentials.json`, next to `settings.json` and
  readable by its owner only, in relay mode only. Postfix copies them into an
  `lmdb` SASL table in mode 0600, removed when the server goes back to local.
- Going back to local keeps the relays and their keys for a later return;
  **Forget the relays** deletes them at the next save.

### What is left to do after switching

The card lists it, because the switch alone does not make mail arrive:

1. At each provider, authenticate every domain that sends, with the DNS records
   the provider gives. A relay refuses the mail of a domain it has not verified.
   The card names, provider by provider, where this is done in its console and
   what it requires (leaving the SES sandbox, enabling SMTP on the Postmark
   server, the SMTP relay service of the Google Workspace console...), with a
   link to the provider's own guide.
2. Publish an SPF record that grants every relay. The card reads, from the DNS,
   the SPF record of every active hosted domain
   (`POST /config/postfix/relay-spf`, with the mechanisms typed in the form,
   saved or not) and gives for each one its state (in place, to change, none,
   several), what it publishes today, the mechanisms missing, and the record to
   publish instead, ready to copy. The proposed record keeps the server's own
   `mx` and addresses, so going back to local mode needs no DNS change, and keeps
   the third-party terms already there. It reads again when a mechanism changes,
   and on **Read the DNS again**. The domain's Administration page says the
   same, relay by relay, for one domain.
3. Turn off open and click tracking at the providers that offer it, which
   rewrites the links and breaks the server's DKIM signature. Brevo is not in
   that list, since its account settings cannot turn it off.
4. Brevo, free plan: 300 messages a day for the whole server. Brevo adds to every
   message an open-tracking pixel and a one-click unsubscribe link, and turns
   plain-text messages into HTML. The server's DKIM signature then fails, and
   DMARC passes on the signature Brevo adds for the domain once it is
   authenticated there. Only Brevo support can remove that tracking.
5. Run the Deliverability page of each domain again: in relay mode it checks each
   relay's SPF and that each relay accepts its account.

### How it is applied

The same path as the other Postfix settings. `PUT /config/postfix` stores the
version, then writes `relay-credentials.json` and `settings.json` (mode and
relays, never a key) in `/var/lib/postfix-managed/settings`. The `outbound`
field is optional, so a client written for 2.0 keeps working. In the postfix
container,
[`settings-watcher.sh`](../../images/postfix/settings-watcher.sh) validates
both files, then in relay mode sets `sender_dependent_default_transport_maps` (a
lookup on the domains table that answers the relay list, so a domain added later
is relayed without a new version), `smtp_sasl_password_maps` and
`smtp_tls_policy_maps` (`encrypt` per relay). It runs `postfix check`, reloads,
and reports the version it applied: that is the **Applied by Postfix** banner. A
refused version leaves the previous one in place.

## DMARC reports: the settings, beside the reports

[`/admin/config/dmarc`](../../manager-ui/app/pages/admin/config/dmarc/[[tab]].vue),
routed tabs drawn by
[`DmarcConfigFrame`](../../manager-ui/app/components/dmarc/DmarcConfigFrame.vue):

| Tab              | Route                                | What it holds                                                                                       |
| ---------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Overview         | `/admin/config/dmarc` (default)      | the figures, and the hosted domains as other providers see them                                     |
| Received reports | `/admin/config/dmarc/received`       | the reports other providers sent, a row opening `/admin/config/dmarc/received/:id`                  |
| Sent reports     | `/admin/config/dmarc/sent`           | the reports this server sent                                                                        |
| Report inboxes   | `/admin/config/dmarc/inbox`          | the mails read from the report inboxes                                                              |
| Settings         | `/admin/config/dmarc/settings`       | sending the aggregate reports, its hour, the retention, the report inboxes, the copy of the mail read |

The four report tabs, ahead of Settings, are the screens of **Mail > DMARC reports**, drawn by the
same components (`DmarcOverviewPanel`, `DmarcReceivedPanel`, `DmarcSentPanel`,
`DmarcInboxPanel`), so a setting is read beside its effect without leaving the
configuration. A link inside them stays under the page it was opened from
(`useDmarcBase`). Mail > DMARC reports keeps those four screens and no longer
holds the settings.

Unlike the rest of this area, the API routes behind the Settings tab,
`/dmarc/settings` and `/dmarc/mailboxes`, stay behind the ACL
(`dmarc:manage-dmarc-settings`), which root passes: the page is root only, and
an API token holding the right still sets them.

## Email cadence

[`/config/mail-cadence`](../../manager-ui/app/pages/config/mail-cadence.vue),
driven by [`useMailCadence`](../../manager-ui/app/composables/useMailCadence.ts).
Three durations, stored in `app_settings`, that used to be environment variables:

- **Delay before the pending-notifications email** -- how long a member must stay
  offline before the summary mail is sent (default 300s).
- **Check frequency** -- how often the sweep looks for members due a summary
  (default 20s).
- **Anti-spam window** -- at most one email per recipient per this many seconds,
  across every kind of mail (default 30s; 0 disables it).

The form works in seconds and stores milliseconds. Cross-field validation, on the
API (`superRefine`) and in the form alike, refuses an anti-spam window or a check
frequency longer than the notification delay. A **Factory defaults** button
restores 300/20/30. On first load the three inputs stay behind a skeleton until
the API answers, so the stored values never flash over the defaults.

See [support.md](support.md) for how these three numbers shape when a member is
actually mailed.

## General: the interface address

[`/config/general`](../../manager-ui/app/pages/config/general.vue), driven by
[`useGeneralConfig`](../../manager-ui/app/composables/useGeneralConfig.ts). The
public address of this manager, used to build the **Open the manager** button in
notification emails. Empty means no button.

It is validated as an origin and nothing more: `http(s)://` followed by a real
domain or subdomain, optional port, with **nothing after the host** (no path,
query or fragment). "Real domain" is enforced against the actual IANA top-level
domain list, so `mail.gestionpratique.ovh` passes while `mail.gestionpartique`
(a plausible-looking but non-existent extension) is rejected.

That list is a single backend catalogue
([`src/core/common/tlds.ts`](../../manager-api/src/core/common/tlds.ts), the IANA
`tlds-alpha-by-domain.txt` lowercased), exposed by `GET /config/general/tlds` so
the form validates the interface address against the **same** set the API does,
without shipping a duplicated copy in the frontend. Both layers filter: the form
disables Enregistrer and shows the error, and the API answers 400.

## Supervision: how long the machine history is kept

[`/admin/config/supervision`](../../manager-ui/app/pages/admin/config/supervision.vue),
driven by
[`useSupervisionRetention`](../../manager-ui/app/composables/useSupervisionRetention.ts).
One setting, `supervision_retention_ms`: how far back the CPU, load, memory and
network history behind the [Supervision page](server-tools.md) is kept.

It is here and not under the `supervision` ACL resource on purpose. Reading the
machine is a permission; deciding how much of the machine's past this server
stores is a decision about the server, which is what `/config/**` is for.

- **One day to one year**, a week by default. The default is not arbitrary: the
  widest window the cards offer is seven days, so a week is exactly what they
  can draw and anything beyond it costs disk for history no chart reads. Set
  less than that and a card asks for more than exists.
- **The form works in days and stores milliseconds**, and says what the choice
  costs before it is made: one recorded row stands for ten seconds, so a day is
  about 8 640 rows and the default week about 60 000.
- **The purge re-reads it on every pass**, not at boot. It runs once at startup
  and then hourly, so a retention shortened here takes effect at the next purge
  rather than at the next restart. Shortening it deletes what falls outside the
  new window on that pass; nothing is recoverable afterwards.

## Theme: the colours everyone lands on

[`/admin/config/theme`](../../manager-ui/app/pages/admin/config/theme.vue), the
same bench an account gets in its own preferences, pointed at the server-wide
theme instead of a personal one.

Two tables hold the colours, `app_themes` for the server and `account_themes`
for a person, on the same key/value shape as `app_settings` with the mode in
front of the value: light and dark are two themes, not two shades of one, so a
green picked for dark says nothing about light.

- **Both tables ship empty and are meant to stay that way** until someone
  changes a colour. There is no seed, on purpose: what the interface ships with
  is already written in the front, and a seeded row would be a copy of it, wrong
  the day it moves and impossible to tell from a deliberate choice. A token
  nobody set is absent, and absence means the colour the interface was built
  with. That is what makes `Reset` a deletion rather than a rewrite.
- **What is stored is what someone chose**, never what was derived from it: one
  colour per alias, from which the eleven steps Nuxt UI reads are rebuilt in
  CSS, plus the surfaces (backgrounds, borders, text) that are not cut from an
  alias at all.
- **The interface's own server reads the server theme before rendering**
  ([`plugins/theme.ts`](../../manager-ui/app/plugins/theme.ts)) and writes it
  into the page as a stylesheet, so the personalisation is in the first paint
  rather than snapping in after hydration. The answer is held for a minute, so a
  colour changed here is live at the next minute with no restart. `GET
/config/theme` is the one public route of the namespace, because the login
  screen wears the theme too and there is nobody to authenticate yet. Writing it
  is root, like the rest of `/config`.
- **An account's own theme is read at login and laid over the server's**, token
  by token, and dropped at logout so the next person on that browser gets the
  server's colours rather than the last one's.
