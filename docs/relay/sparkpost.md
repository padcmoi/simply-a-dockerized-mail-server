# SparkPost (EU and US)

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| Provider      | SparkPost (EU) or SparkPost (US)                                        |
| Host          | `smtp.eu.sparkpostmail.com` (EU) or `smtp.sparkpostmail.com` (US)       |
| Port          | 587                                                                     |
| Username      | always `SMTP_Injection`, as is (filled in)                              |
| API key       | an API key with the **Send via SMTP** permission                        |
| SPF mechanism | `include:eu.sparkpostmail.com` (EU) or `include:sparkpostmail.com` (US) |

Choosing the provider fills in the host, the port and the SPF mechanism, and the username. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At SparkPost

1. **Configuration**, **Sending Domains**: add every domain that sends and publish its DKIM record.
2. Create an API key with the Send via SMTP permission and keep it.

Guide of the provider: [support.sparkpost.com](https://support.sparkpost.com/docs/getting-started/setting-up-domains).

## DNS of each sending domain

- **SPF**: add `include:eu.sparkpostmail.com` (EU) or `include:sparkpostmail.com` (US) before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the DKIM record of the Sending Domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- EU and US accounts are separate: pick the provider of the region of the account.
- **Turn off open and click tracking** in the account. The provider would rewrite the links, which breaks the server's own DKIM signature and looks like phishing.
- Port 465 is refused by the manager: keep 587.
