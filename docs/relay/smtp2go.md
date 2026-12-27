# SMTP2GO

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                  |
| ------------- | -------------------------------------- |
| Provider      | SMTP2GO                                |
| Host          | `mail.smtp2go.com`                     |
| Port          | 587                                    |
| SMTP user     | created in **Sending**, **SMTP Users** |
| SMTP password | the password of that SMTP user         |
| SPF mechanism | `include:spf.smtp2go.com`              |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At SMTP2GO

1. **Sending**, **Verified Senders**, **Sender domains**: add every domain that sends and publish the CNAME records it gives.
2. **Sending**, **SMTP Users**: create an SMTP user and keep its password.

Guide of the provider: [support.smtp2go.com](https://support.smtp2go.com/hc/en-gb/articles/115004408567).

## DNS of each sending domain

- **SPF**: add `include:spf.smtp2go.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM and verification**: the CNAME records of the sender domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
