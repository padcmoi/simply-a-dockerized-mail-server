# Mandrill (Mailchimp)

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                                        |
| ------------- | ------------------------------------------------------------ |
| Provider      | Mandrill (Mailchimp)                                         |
| Host          | `smtp.mandrillapp.com`                                       |
| Port          | 587                                                          |
| SMTP username | the one shown in Mandrill, **Settings**, **SMTP & API Info** |
| API key       | a Mandrill API key                                           |
| SPF mechanism | `include:spf.mandrillapp.com`                                |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Mandrill

1. **Settings**, **Domains**, **Sending Domains**: add every domain that sends, verify it and publish its DKIM and SPF records.
2. **Settings**, **SMTP & API Info**: note the SMTP username and create an API key.

Guide of the provider: [mailchimp.com](https://mailchimp.com/developer/transactional/docs/authentication-delivery/).

## DNS of each sending domain

- **SPF**: add `include:spf.mandrillapp.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the DKIM record of the Sending Domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
