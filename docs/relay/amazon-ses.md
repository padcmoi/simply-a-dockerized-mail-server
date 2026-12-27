# Amazon SES

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field         | Value                                                                                  |
| ------------- | -------------------------------------------------------------------------------------- |
| Provider      | Amazon SES                                                                             |
| Host          | `email-smtp.eu-west-3.amazonaws.com` (the region of the account)                       |
| Port          | 587                                                                                    |
| SMTP username | created in the SES console, SMTP settings, **Create SMTP credentials**                 |
| SMTP password | given only once, when those SMTP credentials are created. It is not the IAM secret key |
| SPF mechanism | `include:amazonses.com`                                                                |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Amazon SES

1. **Identities**: create one identity per domain that sends, and publish its DKIM records.
2. **SMTP settings**, **Create SMTP credentials**: keep the SMTP username and the SMTP password, shown once.
3. **Leave the sandbox**: until then, SES only sends to verified addresses.

Guide of the provider: [docs.aws.amazon.com](https://docs.aws.amazon.com/ses/latest/dg/creating-identities.html).

## DNS of each sending domain

- **SPF**: add `include:amazonses.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the records SES gives for each identity.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- The host has to be the one of the account's region: `email-smtp.eu-west-3.amazonaws.com` is Paris. For another region, change the host in the form.
- Port 465 is refused by the manager: keep 587.
