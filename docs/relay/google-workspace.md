# Google Workspace (SMTP relay)

Back to [the relays](README.md).

## In the manager

Configuration > Postfix > Outbound mail, **Relay**, then for the relay:

| Field                    | Value                                                            |
| ------------------------ | ---------------------------------------------------------------- |
| Provider                 | Google Workspace (SMTP relay)                                    |
| Host                     | `smtp-relay.gmail.com`                                           |
| Port                     | 587                                                              |
| Google Workspace address | the address of a user of the Google Workspace account            |
| App password             | an app password of that user, which requires 2-Step Verification |
| SPF mechanism            | `include:_spf.google.com`                                        |

Choosing the provider fills in the host, the port and the SPF mechanism. **Test the connection** signs in the way postfix will, over TLS, and sends nothing; then **Save**.

## At Google Workspace

1. **Admin console**, **Gmail**, **Routing**, **SMTP relay service**: allow the senders of your domains, and require SMTP authentication and TLS.
2. Turn on 2-Step Verification for the user, then create an app password.

Guide of the provider: [support.google.com](https://support.google.com/a/answer/2956491).

## DNS of each sending domain

- **SPF**: add `include:_spf.google.com` before `-all` or `~all`, and keep the server's own terms so that going back to local mode needs no DNS change. The Outbound mail tab reads the SPF of every active domain and gives the exact record to publish.
- **DKIM**: the DKIM record that Google Workspace generates for the domain.
- **DMARC**: exactly one record per domain. Keep the one the domain already publishes; two DMARC records make DMARC invalid for receivers.
- The server's own DKIM record stays, and the MX keeps pointing to this server: inbound mail does not change.

## To know

- Every domain that sends has to be a domain of the Google Workspace account: Google refuses the others.
- The key is an app password, not the user's own password.
- Port 465 is refused by the manager: keep 587.
