# Mailgun (EU and US)

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| Provider      | Mailgun (EU) or Mailgun (US)                                                                                  |
| Host          | `smtp.eu.mailgun.org` (EU) or `smtp.mailgun.org` (US)                                                         |
| Port          | 587                                                                                                           |
| SMTP username | created for the domain under **Domain settings**, **SMTP credentials**, for instance `postmaster@your-domain` |
| SMTP password | the password of that SMTP username                                                                            |
| SPF mechanism | `include:eu.mailgun.org` (EU) or `include:mailgun.org` (US)                                                   |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Mailgun

1. **Sending**, **Domains**: add every domain that sends and publish the DNS records it gives.
2. **Domain settings**, **SMTP credentials**: create the SMTP username and its password.

Guide of the provider: [help.mailgun.com](https://help.mailgun.com/hc/en-us/articles/32884700912923-Domain-Verification-Setup-Guide).

## DNS of each sending domain

- **SPF**: add `include:eu.mailgun.org` (EU) or `include:mailgun.org` (US) before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM and verification**: the records Mailgun gives for the domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- EU and US accounts are separate: pick the provider of the region the domain was created in. The host and the SPF mechanism follow it.
- Mailgun creates SMTP credentials per domain, while the manager signs in with one username for every hosted domain: with several hosted domains, check in Mailgun that this credential may send for each of them.
- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
