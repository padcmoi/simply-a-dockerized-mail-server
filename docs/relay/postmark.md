# Postmark

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field                  | Value                                                |
| ---------------------- | ---------------------------------------------------- |
| Provider               | Postmark                                             |
| Host                   | `smtp.postmarkapp.com`                               |
| Port                   | 587                                                  |
| Server API Token       | the token of the Postmark server, **API Tokens** tab |
| Server API Token (key) | the same token as the username                       |
| SPF mechanism          | `include:spf.mtasv.net`                              |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Postmark

1. **Sender Signatures**: add every domain that sends and publish its DKIM and Return-Path records.
2. Enable SMTP sending on the Postmark server.
3. **API Tokens**: copy the Server API Token.

Guide of the provider: [postmarkapp.com](https://postmarkapp.com/support/article/1046-how-do-i-verify-a-domain).

## DNS of each sending domain

- **SPF**: add `include:spf.mtasv.net` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM and Return-Path**: the records of the Sender Signature.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- The same token goes in both fields, username and key.
- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
