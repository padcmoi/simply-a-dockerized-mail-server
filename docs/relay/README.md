# Outbound relays

Since 2.1.0 the server can hand the outbound mail of its hosted domains to an
outside sending service (a relay, also called a smarthost) instead of delivering
it itself. This folder has one page per relay the manager knows; this page is
their index, and says what the relay mode does and what it cannot do, walks
through the switch, and shows how to check that mail really leaves through the
relay.

The setting lives in the manager, root only: **Configuration > Postfix >
Outbound mail** (`/admin/config/postfix/outbound`). The screen itself, field by
field, is described in
[manager/configuration.md](../manager/configuration.md#outbound-mail-local-or-relay).

## Local or relay

| Mode              | Who delivers the mail                                     | What decides where it lands                               |
| ----------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| Local (default)   | postfix, straight to the recipient's server               | the server's address: its reverse DNS, HELO, reputation   |
| Relay (since 2.1) | the relay, from its own addresses, after postfix signs in | the relay's reputation, and the domain's SPF, DKIM, DMARC |

The relay is the answer when the server's address cannot be fixed by DNS: a new
address with no history, an address listed on a blocklist, a hosting range that
a provider scores as a block, or a provider that refuses the address outright
(Outlook and Hotmail do it to whole ranges of some hosting companies). You keep
your domains, your mailboxes, your webmail and all the inbound mail: only the
last leg of the outbound mail changes. See
[When everything is done and it still goes to spam](../delivery/deliverability.md#when-everything-is-done-and-it-still-goes-to-spam)
for why this is the one lever that reliably changes the outcome once every check
is green.

## The relays, one page each

Each page gives what to type in the manager, what to do at the provider, the DNS
records of each sending domain, and what to know about that provider.

| Provider                                             | Host                                                  | Port | SPF mechanism                                               |
| ---------------------------------------------------- | ----------------------------------------------------- | ---- | ----------------------------------------------------------- |
| [Brevo](brevo.md)                                    | `smtp-relay.brevo.com`                                | 587  | `include:spf.brevo.com`                                     |
| [Amazon SES](amazon-ses.md)                          | `email-smtp.eu-west-3.amazonaws.com`                  | 587  | `include:amazonses.com`                                     |
| [Scaleway Transactional Email](scaleway.md)          | `smtp.tem.scaleway.com`                               | 587  | `include:_spf.tem.scaleway.com`                             |
| [Mailgun (EU and US)](mailgun.md)                    | `smtp.eu.mailgun.org`, `smtp.mailgun.org`             | 587  | `include:eu.mailgun.org`, `include:mailgun.org`             |
| [SendGrid (Twilio)](sendgrid.md)                     | `smtp.sendgrid.net`                                   | 587  | `include:sendgrid.net`                                      |
| [Postmark](postmark.md)                              | `smtp.postmarkapp.com`                                | 587  | `include:spf.mtasv.net`                                     |
| [Mailjet](mailjet.md)                                | `in-v3.mailjet.com`                                   | 587  | `include:spf.mailjet.com`                                   |
| [SparkPost (EU and US)](sparkpost.md)                | `smtp.eu.sparkpostmail.com`, `smtp.sparkpostmail.com` | 587  | `include:eu.sparkpostmail.com`, `include:sparkpostmail.com` |
| [SMTP2GO](smtp2go.md)                                | `mail.smtp2go.com`                                    | 587  | `include:spf.smtp2go.com`                                   |
| [Elastic Email](elastic-email.md)                    | `smtp.elasticemail.com`                               | 2525 | `include:_spf.elasticemail.com`                             |
| [Mandrill (Mailchimp)](mandrill.md)                  | `smtp.mandrillapp.com`                                | 587  | `include:spf.mandrillapp.com`                               |
| [Google Workspace (SMTP relay)](google-workspace.md) | `smtp-relay.gmail.com`                                | 587  | `include:_spf.google.com`                                   |
| [Other provider](other-provider.md)                  | typed in                                              | 587  | typed in                                                    |

Choosing a provider in the form fills in its host, port and SPF mechanism, and
the username when the provider fixes it for every account (SendGrid,
SparkPost). Every field stays editable. Mailgun and SparkPost are two entries
each in the form, one per region.

## What the relay mode does

- **One to five relays, tried in order.** The next one only serves when the one
  before it does not answer. A relay that answers and permanently refuses a
  message does not pass it on: the message returns to its sender. Each relay
  appears once: the same host and port cannot be listed twice.
- **Only the mail of the hosted domains goes through them:**

  | Mail                                                 | Route                                 |
  | ---------------------------------------------------- | ------------------------------------- |
  | sender is an active hosted domain, recipient outside | the relays, in order                  |
  | bounce (empty sender)                                | direct, from the server's address     |
  | forward of a message whose sender is outside         | direct, a relay would refuse it       |
  | between two mailboxes of the server                  | local delivery, unchanged             |
  | received mail                                        | unchanged, the relays receive nothing |
  | DMARC aggregate report this server sends             | the relays, only when allowed         |

- **Users and applications change nothing**: same SMTP server, same ports, same
  credentials. Mail clients, webmail and applications keep sending to this
  server, which passes the mail on.
- **Every active hosted domain is covered**, including a domain added later,
  without a new setting: the route is looked up in the domains table at each
  message. A domain switched to inactive leaves through the server's address.
- **Always over TLS and always signed in.** Postfix refuses to talk to a relay
  without TLS, and every relay needs a username and a key.
- **The keys are sealed.** Stored encrypted (AES-256-GCM), never shown again
  once saved, named by `host:port` only in the activity journal.
- **The SPF stays ready for a return.** The record the manager proposes for each
  domain adds the relays' mechanisms and keeps the server's own `mx` and
  addresses, so going back to local mode needs no DNS change.
- **Going back to local keeps the relays** and their keys for a later return;
  **Forget the relays** deletes them at the next save.
- **The DMARC aggregate reports** leave from a hosted domain, so through the
  relays, one message per reported domain and per day, each counted in the
  relay's quota. The switch **Send the DMARC aggregate reports** under the relay
  list decides it, and is the same setting as in the DMARC report settings.

## What it cannot do

- **No port 465.** Postfix sets implicit TLS per transport, not per relay: use 587
  or 2525, in STARTTLS. Every provider offering 465 also offers one of them.
- **No relay without TLS or without a sign-in.** A relay that trusts the
  server's address instead of an account is not supported.
- **No fallback on a refusal.** The next relay is tried when one does not
  answer, not when it answers no.
- **Bounces and outside forwards still use the server's address**, and so still
  depend on its reputation.
- **The provider's quota is the whole server's quota**: every mailbox and every
  application together.
- **The provider sees all the mail it carries**, personal mailboxes included, and
  may keep it (see [Brevo](brevo.md)). A relay can deliver nothing it cannot read.
  Mail has never been a safe way to send a password, in local mode either: the
  recipient's provider stores it as received.

## Switching to relay mode, step by step

1. **At the provider**, open an account and authenticate every domain that
   sends, with the DNS records it gives (DKIM, often a verification record). The
   provider's page above says where.
2. **In each domain's DNS**:
   - add the provider's SPF mechanism before `-all` or `~all`. The Outbound mail
     tab reads the SPF of every active domain and gives the exact record to
     publish, ready to copy;
   - keep exactly **one** DMARC record. Two DMARC records make DMARC invalid for
     receivers;
   - the server's own DKIM record stays.
3. **At the provider**, create the SMTP credentials: the username and the key or
   password named on the provider's page. Most providers show a key only once.
4. **In the manager**, Configuration > Postfix > Outbound mail:
   1. tick **Relay**; a first relay appears, preset for Brevo;
   2. choose the provider, fill in the username and the key;
   3. **Test the connection**: it signs in the way postfix will, over TLS, and
      sends nothing;
   4. **Save**. The badge at the top of the page turns orange, "Postfix: through
      relays", once postfix has applied it.
5. **Run the Deliverability page of each domain again**: in relay mode it checks
   that the domain's SPF holds each relay and that each relay accepts its
   account.
6. **Send a test message** from a hosted mailbox to an outside one (Gmail,
   Outlook) and read its source: see [Checking](#checking-and-debugging).

## How it works

`PUT /config/postfix` stores a new version of the Postfix settings, then writes
two files in `/var/lib/postfix-managed/settings`: `settings.json` (the mode and
the relays, never a key) and `relay-credentials.json` (the keys, readable by
their owner only, relay mode only). In the postfix container,
[`settings-watcher.sh`](../../images/postfix/settings-watcher.sh) validates both,
then in relay mode sets:

| Postfix parameter                         | Value                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `sender_dependent_default_transport_maps` | `mysql:/etc/postfix/sql/mysql-sender-relay.cf`: `SELECT 'smtp:[host]:port, ...' FROM virtual_domains WHERE domain='%d' AND active=1` |
| `smtp_sasl_password_maps`                 | `lmdb:/etc/postfix/relay_sasl_passwd`, one line `[host]:port username:key` per relay, mode 0600                                      |
| `smtp_tls_policy_maps`                    | `lmdb:/etc/postfix/relay_tls_policy`, `encrypt` for each relay                                                                       |
| `smtp_sasl_auth_enable`                   | `yes`, with `noanonymous`                                                                                                            |

Only senders of an active hosted domain get an answer from the lookup, which is
why bounces (empty sender) and outside forwards keep going out directly. The
watcher runs `postfix check`, reloads, and reports the version it applied (the
**Applied by Postfix** banner); a refused version leaves the previous one in
place. In local mode it removes these parameters and files.

## Where the code lives

- Postfix side: [`images/postfix/settings-watcher.sh`](../../images/postfix/settings-watcher.sh),
  `configure_relay` and `configure_local`.
- API: [`postfix-config.controller.ts`](../../manager-api/src/api/config/postfix-config.controller.ts)
  (`GET` and `PUT /config/postfix`, `POST /config/postfix/relay-test`,
  `POST /config/postfix/relay-spf`),
  [`postfix-settings.service.ts`](../../manager-api/src/core/postfix/postfix-settings.service.ts),
  [`postfix-settings.validation.ts`](../../manager-api/src/core/postfix/postfix-settings.validation.ts)
  (`RELAY_PROVIDERS`, at most five relays, port 465 refused, the same `host:port`
  refused twice),
  [`postfix-relay.verify.ts`](../../manager-api/src/core/postfix/postfix-relay.verify.ts)
  (the connection test), and the table `postfix_relays`
  ([`postfix-relay.entity.ts`](../../manager-api/src/core/entities/postfix-relay.entity.ts)).
- Interface: [`PostfixOutboundCard.vue`](../../manager-ui/app/components/config/PostfixOutboundCard.vue),
  [`usePostfixOutbound.ts`](../../manager-ui/app/composables/usePostfixOutbound.ts),
  and the presets, guides and form rules in
  [`postfixRelay.ts`](../../manager-ui/app/utils/postfixRelay.ts).
- The SPF proposed per domain and the relay checks of the deliverability report:
  [`spf-record.service.ts`](../../manager-api/src/api/domains/spf-record/spf-record.service.ts)
  and [`deliverability.service.ts`](../../manager-api/src/api/domains/deliverability/deliverability.service.ts).

## Checking and debugging

```bash
# The mode postfix runs with: empty means local.
docker exec mail-postfix postconf -h sender_dependent_default_transport_maps

# The route of one domain. Keep the @: the lookup uses the domain part of the
# sender, and a bare domain answers nothing.
docker exec mail-postfix postmap -q @example.com mysql:/etc/postfix/sql/mysql-sender-relay.cf

# What the watcher applied.
docker logs mail-postfix 2>&1 | grep settings-watcher | tail

# The messages handed to a relay, and its answer.
docker logs mail-postfix 2>&1 | grep 'relay=smtp-relay.brevo.com'
```

A message accepted by the relay ends with `status=sent (250 ...)` on a line that
names the relay. In the source of the message as received, the
`Authentication-Results` header of the receiver should show `dkim=pass` for the
provider's signature on your domain and `dmarc=pass`.

| Symptom                                                   | Cause and fix                                                                                               |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| The test of the connection fails, 535 or "authentication" | Wrong username or key. With Brevo, the username is the Login of the SMTP page, not the name of the key.     |
| The relay refuses the sender                              | The domain is not authenticated at the provider yet.                                                        |
| `dmarc=fail` at the receiver                              | The provider's DKIM is not published or not verified, or the domain publishes two DMARC records.            |
| The server's DKIM shows "body hash did not verify"        | The provider rewrote the body (tracking). Expected with Brevo; DMARC passes on the provider's signature.    |
| The badge stays grey or blue after the save               | Postfix has not applied the version: read the **Applied by Postfix** banner and `docker logs mail-postfix`. |
| A domain's mail still leaves directly                     | The domain is inactive, or the sender is outside (forward) or empty (bounce): these never use the relays.   |

Tests: the relay settings are covered by the API specs
`manager-api/test/config/postfix-config.e2e-spec.ts` and
`manager-api/test/postfix/postfix-settings.service.spec.ts`, the SPF proposal by
`manager-api/test/domains/spf-record.*`, and the relay rows of the
deliverability report by `manager-api/test/domains/deliverability.service.spec.ts`.
The integration suite ([`tests/`](../../tests/)) has no case through a real relay,
which would need an outside account.
