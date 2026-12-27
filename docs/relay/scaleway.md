# Scaleway Transactional Email

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field          | Value                                                               |
| -------------- | ------------------------------------------------------------------- |
| Provider       | Scaleway Transactional Email                                        |
| Host           | `smtp.tem.scaleway.com`                                             |
| Port           | 587                                                                 |
| Project ID     | the ID of the Scaleway project, shown in its settings               |
| API secret key | the secret key of an API key that has access to Transactional Email |
| SPF mechanism  | `include:_spf.tem.scaleway.com`                                     |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Scaleway

1. **Transactional Email**: add every domain that sends, publish the SPF and DKIM records it gives, then wait for the domain to be verified.
2. Create an API key with access to Transactional Email and keep its secret key.

Guide of the provider: [scaleway.com](https://www.scaleway.com/en/docs/transactional-email/how-to/configure-domain-with-transactional-email/).

## DNS of each sending domain

- **SPF**: add `include:_spf.tem.scaleway.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM and verification**: the records Scaleway gives for the domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- The username is the project ID, not a user name or an email address.
- Scaleway may also propose an MX record: the domain's own MX has to keep pointing to this server, or the inbound mail leaves it.
- Port 465 is refused by the manager: keep 587.
