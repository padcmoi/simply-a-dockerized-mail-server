# DNS records per mail domain

Placeholders to substitute:

| Placeholder        | Meaning                             | Example            |
| ------------------ | ----------------------------------- | ------------------ |
| `<DOMAIN>`         | the domain you host email for       | `example.com`      |
| `<MAIL_HOSTNAME>`  | the FQDN of this mail server        | `mail.example.com` |
| `<MAIL_PUBLIC_IP>` | public IPv4 of this mail server     | `203.0.113.10`     |
| `<DKIM_SELECTOR>`  | selector printed by opendkim-genkey | `dkim_2026_06`     |

## 1. MX

| Name              | Type | Value              | Priority |
| ----------------- | ---- | ------------------ | -------- |
| `<DOMAIN>`        | MX   | `<MAIL_HOSTNAME>.` | 10       |
| `<MAIL_HOSTNAME>` | A    | `<MAIL_PUBLIC_IP>` | -        |

## 2. SPF

| Name       | Type | Value                                 |
| ---------- | ---- | ------------------------------------- |
| `<DOMAIN>` | TXT  | `v=spf1 mx ip4:<MAIL_PUBLIC_IP> -all` |

In relay mode (manager, **Configuration > Postfix > Outbound mail**), add each
relay's mechanism, as its provider documents it, before `-all` (see
[docs/relay/](docs/relay/) for the relays and their setup). With Brevo:

| Name       | Type | Value                                                       |
| ---------- | ---- | ----------------------------------------------------------- |
| `<DOMAIN>` | TXT  | `v=spf1 mx ip4:<MAIL_PUBLIC_IP> include:spf.brevo.com -all` |

The mechanisms of the providers the manager knows:

| Provider                     | SPF mechanism                   |
| ---------------------------- | ------------------------------- |
| Brevo                        | `include:spf.brevo.com`         |
| Amazon SES                   | `include:amazonses.com`         |
| Scaleway Transactional Email | `include:_spf.tem.scaleway.com` |
| Mailgun (EU)                 | `include:eu.mailgun.org`        |
| Mailgun (US)                 | `include:mailgun.org`           |
| SendGrid                     | `include:sendgrid.net`          |
| Postmark                     | `include:spf.mtasv.net`         |
| Mailjet                      | `include:spf.mailjet.com`       |
| SparkPost (EU)               | `include:eu.sparkpostmail.com`  |
| SparkPost (US)               | `include:sparkpostmail.com`     |
| SMTP2GO                      | `include:spf.smtp2go.com`       |
| Elastic Email                | `include:_spf.elasticemail.com` |
| Mandrill                     | `include:spf.mandrillapp.com`   |
| Google Workspace relay       | `include:_spf.google.com`       |

The server's own terms stay, so that going back to local mode needs no DNS
change. Authenticate the domain at the provider as well, with the records it
gives: a relay refuses the mail of a domain it has not verified. The Postfix
page of the manager reads the SPF record of every hosted domain and gives, for
each one, the exact record to publish instead; the domain's Administration page
says the same for one domain.

## 3. DKIM

After `opendkim-genkey`, copy the printed `<DKIM_SELECTOR>.txt` content.

| Name                                  | Type | Value (from `.txt`)     |
| ------------------------------------- | ---- | ----------------------- |
| `<DKIM_SELECTOR>._domainkey.<DOMAIN>` | TXT  | `v=DKIM1; k=rsa; p=...` |

## 4. DMARC

| Name              | Type | Value                                                                |
| ----------------- | ---- | -------------------------------------------------------------------- |
| `_dmarc.<DOMAIN>` | TXT  | `v=DMARC1; p=quarantine; rua=mailto:dmarc@<DOMAIN>; adkim=s; aspf=s` |

In relay mode, DMARC still passes on DKIM: the server signs every message before
handing it to the relay. Keep the provider's link tracking off, since rewriting
the body breaks that signature. Brevo cannot turn its tracking off: there DMARC
passes on the signature Brevo adds for the domain (`brevo1._domainkey`), which is
why the domain has to be authenticated at Brevo.

## 5. PTR

The PTR of `<MAIL_PUBLIC_IP>` must resolve to `<MAIL_HOSTNAME>`. Configure at
your hosting provider (NOT in your zone file).

## Verification

```bash
dig MX <DOMAIN> +short
dig A  <MAIL_HOSTNAME> +short
dig TXT <DOMAIN> +short
dig TXT <DKIM_SELECTOR>._domainkey.<DOMAIN> +short
dig TXT _dmarc.<DOMAIN> +short
dig -x <MAIL_PUBLIC_IP> +short
```

Then send to https://www.mail-tester.com (target 10/10).
