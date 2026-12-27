# Other provider

Back to [the relays](README.md).

Any SMTP relay that is not in the list, your hosting company's for instance,
goes under **Other provider**. Nothing is filled in: every field is typed.

## What the relay has to offer

- **STARTTLS** on 587, 2525 or another port, **but not 465**: postfix sets
  implicit TLS per transport, not per relay, so the manager refuses 465.
- **A sign-in with a username and a password or key.** A relay that trusts the
  server's address instead of an account cannot be used.
- **Its own DKIM signature for your domains**, so that its mail still passes
  DMARC if it rewrites the body. Without it, it has to leave the body untouched
  for the server's own DKIM signature to hold.
- **The SPF mechanism it documents** for the domains it sends for, usually an
  `include:`.

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field           | Value                                                                             |
| --------------- | --------------------------------------------------------------------------------- |
| Provider        | Other provider                                                                    |
| Host            | the relay's host name, for instance `smtp-relay.example.com`                      |
| Port            | 587 by default, or the STARTTLS port of the relay, never 465                      |
| Username        | the account the provider gives for its SMTP relay                                 |
| Key or password | its key or password                                                               |
| SPF mechanism   | what the provider documents: `include:`, `a:`, `mx:`, `ip4:`, `ip6:` or `exists:` |

**Test the connection** signs in the way postfix will, over TLS, and sends
nothing; then **Save**.

## At the provider

Follow its documentation to authenticate every domain that sends: a relay
refuses the mail of a domain it has not verified.

## DNS of each sending domain

- **SPF**: add the provider's mechanism before `-all` or `~all`, and keep the
  server's own terms so that going back to local mode needs no DNS change. The
  Outbound mail tab reads the SPF of every active domain and gives the exact
  record to publish.
- **DKIM**: the records the provider gives, if it signs.
- **DMARC**: exactly one record per domain. Keep the one the domain already
  publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server:
  inbound mail does not change.

## To know

- **Turn off open and click tracking** if the provider offers it. It would
  rewrite the links, which breaks the server's own DKIM signature and looks like
  phishing.
- The host is a plain name in lower case, without `[brackets]` and without the
  port, which has its own field.
