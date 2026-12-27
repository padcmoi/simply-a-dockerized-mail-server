# Brevo

Back to [the relays](README.md).

The preset of the form: ticking **Relay** adds a first relay already set for
Brevo. It is also the relay this project runs in production.

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field            | Value                                                                       |
| ---------------- | --------------------------------------------------------------------------- |
| Provider         | Brevo                                                                       |
| Host             | `smtp-relay.brevo.com`                                                      |
| Port             | 587                                                                         |
| Brevo SMTP login | the **Login** shown in Brevo under **SMTP & API**, SMTP tab. Not a key name |
| SMTP key         | the value of an SMTP key, not its name                                      |
| SPF mechanism    | `include:spf.brevo.com`                                                     |

**Test the connection** signs in the way postfix will, over TLS, and sends
nothing; then **Save**.

## At Brevo

1. **Senders, domains and dedicated IPs**, **Domains** tab: add and authenticate
   every domain that sends, with the records below. If the domain already
   publishes a DMARC record, choose the manual setup: the automatic one may
   replace it.
2. **SMTP & API**, **SMTP** tab: note the **Login**, then **Generate a new SMTP
   key**, Standard variant. Brevo shows the key once: copy it straight away.

Guide of the provider:
[help.brevo.com](https://help.brevo.com/hc/en-us/articles/12163873383186).

## DNS of each sending domain

| Name                | Type  | Value                                                                     |
| ------------------- | ----- | ------------------------------------------------------------------------- |
| the domain itself   | TXT   | `brevo-code:...`, the code Brevo gives                                    |
| `brevo1._domainkey` | CNAME | the target Brevo gives, `b1.example-com.dkim.brevo.com` for `example.com` |
| `brevo2._domainkey` | CNAME | the target Brevo gives, `b2.example-com.dkim.brevo.com` for `example.com` |
| `_dmarc`            | TXT   | one DMARC record, the one the domain already has                          |
| the domain itself   | TXT   | the SPF, with `include:spf.brevo.com`                                     |

- Behind Cloudflare, the two CNAME records must be **DNS only**, not proxied.
- **DMARC**: Brevo checks that a valid record exists, any valid one. Do not add
  the one it suggests next to yours: two DMARC records make DMARC invalid.
- **SPF**: Brevo does not need it, since it sends with its own return path, but
  the manager checks for `include:spf.brevo.com`. Add it before `-all` or `~all`
  and keep the server's own terms, so that going back to local mode needs no DNS
  change.
- The server's own DKIM record stays, and the MX keeps pointing to this server:
  inbound mail does not change.

## To know

- **Free plan: 300 messages a day** for the whole server, every mailbox and
  every application together.
- **A key with no expiry date still expires after 90 days without use.**
- **Brevo changes every message.** It adds an open-tracking pixel and a
  one-click unsubscribe link, and turns plain-text messages into HTML. The
  server's own DKIM signature then fails at the receiver ("body hash did not
  verify"), and DMARC passes on the signature Brevo adds for the domain
  (selector `brevo1`). This is expected, and it is why the domain has to be
  authenticated at Brevo. The tracking cannot be turned off in the account
  settings: only Brevo support can remove it.
- **What Brevo shows.** Transactional, Email, Real time lists each message with
  its events: Sent, Delivered, Opened (the recipient's mail client loaded the
  tracking pixel), Loaded by proxy (a provider such as Gmail fetched the images
  itself). It can also show the content of each message.
- **What Brevo keeps.** Its transactional logs are kept with no time limit until
  a retention rule is set, and storing the message previews is a setting of its
  own ("Never store previews"): see
  [Brevo's help](https://help.brevo.com/hc/en-us/articles/4415743225746-Configure-a-custom-retention-period-for-your-transactional-logs-and-email-previews).
- **Checking a message.** In the source of a message received at Gmail, the
  `Authentication-Results` should read `dkim=pass` with `header.s=brevo1` and
  `dmarc=pass`; the postfix log names `relay=smtp-relay.brevo.com` and ends
  with `status=sent (250 ...)`.
- Port 465 is refused by the manager: keep 587.
