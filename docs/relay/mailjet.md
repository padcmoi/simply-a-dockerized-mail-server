# Mailjet

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                            |
| ------------- | ------------------------------------------------ |
| Provider      | Mailjet                                          |
| Host          | `in-v3.mailjet.com`                              |
| Port          | 587                                              |
| API key       | the public API key, under **API Key Management** |
| Secret key    | the secret key that goes with it                 |
| SPF mechanism | `include:spf.mailjet.com`                        |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Mailjet

1. **Account settings**, **Sending domains or addresses**: add every domain that sends.
2. Publish its DKIM key, then run the check again: Mailjet does not check again on its own.
3. **API Key Management**: keep the API key and its secret key.

Guide of the provider: [documentation.mailjet.com](https://documentation.mailjet.com/hc/en-us/articles/360049641733).

## DNS of each sending domain

- **SPF**: add `include:spf.mailjet.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the DKIM key Mailjet gives for the domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- After publishing the DNS records, run Mailjet's check by hand: it does not retry.
- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
