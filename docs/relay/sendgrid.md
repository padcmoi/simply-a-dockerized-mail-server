# SendGrid (Twilio)

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                                |
| ------------- | ---------------------------------------------------- |
| Provider      | SendGrid (Twilio)                                    |
| Host          | `smtp.sendgrid.net`                                  |
| Port          | 587                                                  |
| Username      | always the word `apikey`, as is (filled in)          |
| API key       | a SendGrid API key with the **Mail Send** permission |
| SPF mechanism | `include:sendgrid.net`                               |

Choosing the provider fills in the host, the port and the SPF mechanism, and the username. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At SendGrid

1. **Settings**, **Sender Authentication**: authenticate every domain that sends (**Domain Authentication**) with the CNAME records it gives.
2. Create an API key with the Mail Send permission and keep it.

Guide of the provider: [twilio.com](https://www.twilio.com/docs/sendgrid/ui/account-and-settings/how-to-set-up-domain-authentication).

## DNS of each sending domain

- **SPF**: add `include:sendgrid.net` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the CNAME records of the Domain Authentication.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- The username is never your login: it is the word `apikey`.
- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
