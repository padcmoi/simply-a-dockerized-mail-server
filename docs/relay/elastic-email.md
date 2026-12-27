# Elastic Email

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                                                                 |
| ------------- | ------------------------------------------------------------------------------------- |
| Provider      | Elastic Email                                                                         |
| Host          | `smtp.elasticemail.com`                                                               |
| Port          | **2525**                                                                              |
| SMTP username | the address given when the SMTP credentials are created, under **Settings**, **SMTP** |
| SMTP password | the password of those SMTP credentials                                                |
| SPF mechanism | `include:_spf.elasticemail.com`                                                       |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Elastic Email

1. **Settings**, **Domains**: add every domain that sends and publish its SPF, DKIM and DMARC records until it is verified.
2. **Settings**, **SMTP**: create the SMTP credentials and keep the address and the password.

Guide of the provider: [help.elasticemail.com](https://help.elasticemail.com/en/articles/2281249-how-to-verify-your-domain).

## DNS of each sending domain

- **SPF**: add `include:_spf.elasticemail.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the DKIM record Elastic Email gives for the domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- The preset port is 2525, not 587.
- Elastic Email also asks for a DMARC record: if the domain already publishes one, keep it rather than add a second.
- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 2525.
