# Documentation index

Useful references for the mail stack -- one folder per feature. Each
`README.md` answers four questions: how does the feature behave end to
end, where does the code live, what knobs are exposed, and how to debug
or test it.

## Read in this order

1. [delivery/](delivery/) -- **start here**: how a mail moves through the
   stack from the public SMTP port to a user's mailbox, including the
   exact order of milter checks, sieve scripts and fallbacks. Every other
   document refers back to a step from this diagram.
2. [sieve/](sieve/) -- sieve mechanics in detail: `sieve_before`,
   `sieve_default`, the per-user managesieve script and the four
   `imap_sieve` triggers (Junk learn-spam, ham, AUTOROUTER create,
   AUTOROUTER undo).
3. [autorouter/](autorouter/) -- per-sender auto-routing driven by IMAP
   moves: rules visible in Roundcube's Filtres UI, create/update/undo
   semantics, system-folder safety.
4. [spam/](spam/) -- USER_BLOCKLIST + GLOBAL_BLOCKLIST + per-user bayes
   - postmaster notification. The full chain that turns three drag-to-
     Junk events into automatic spam routing for everyone.
5. [antivirus/](antivirus/) -- ClamAV scanning at milter time, EICAR
   reject path, what happens to attachments that get blocked.
6. [dkim/](dkim/) -- outbound DKIM signing, the in-container sidecar API
   (`dkim-api.py`) and how install.sh / manager-api use it.
7. [quota/](quota/) -- per-user and per-domain quota live tracking via
   the five MariaDB triggers.
8. [auth/](auth/) -- SMTP / IMAP / ManageSieve authentication,
   `sender_login_maps`, password hashing.
9. [operations/](operations/) -- running concerns: bind-mounted volumes,
   TLS rotation, cold-start behaviour, fail2ban known issue.
10. [test/](test/) -- the `./test-mailservers.sh` end-to-end suite that
    pins every feature above.
11. [delivery/deliverability.md](delivery/deliverability.md) -- getting
    accepted by Gmail, Outlook and the rest: the full checklist (network
    identity, authentication DNS, the server itself, reputation, end-to-end
    tests), the DKIM selector trap this stack can walk into, where to register
    with each provider's postmaster programme and who to write to when blocked,
    how to warm up an address and when List-Unsubscribe is owed, and what is
    honestly left when everything is green and mail still lands in spam.
    The manager runs most of these checks per domain under
    Domain > Deliverability.
12. [relay/](relay/) -- outbound relays, since 2.1: one page per relay the
    manager knows (Brevo, Amazon SES, Scaleway, Mailgun, SendGrid, Postmark,
    Mailjet, SparkPost, SMTP2GO, Elastic Email, Mandrill, Google Workspace, and
    any other) with what to type in the manager, what to do at the provider, the
    DNS records and what to know. Its README is the index, and says what the
    relay mode does and cannot do, how to switch, and how to check that mail
    really leaves through the relay.
13. [api/acl.md](api/acl.md) -- control plane, not mail: manager-api's
    permission model. Resources, the named action each one offers (no
    generic `read`/`create`/`modify`/`delete` anywhere), the root and
    domain-owner bypasses, and a generated table of every API route with
    the exact permissions it demands.
14. [manager/](manager/) -- the web console, page by page: how you get in,
    the shell every page renders inside, domains, mailboxes, accounts,
    groups, support, the server-wide tools and the configuration. It also
    holds [manager/branding.md](manager/branding.md): the icon, the logo and
    the favicon a company shows in place of the manager's own.
15. [mail-export/](mail-export/) -- a utility apart from the stack, in
    `utils/mail-export/` with its own Docker Compose: a page where a person
    exports a whole mailbox from Gmail or any IMAP server into a zip archive and
    downloads it later with the same password. The archive format Simply
    imports is described there.

## Conventions used throughout the docs

- Code paths are relative to the project root and **clickable** (markdown
  links). Example: [`images/dovecot/conf/sieve/auto-route.sieve`](../images/dovecot/conf/sieve/auto-route.sieve).
- Container names follow the `mail-<service>` convention; if a doc says
  `mail-dovecot`, run `docker exec mail-dovecot <cmd>` from the host.
- `${VOLUMES_PATH}` defaults to `./volumes` and holds every piece of
  runtime state (no docker-managed named volumes).
- Anything that mentions `manager-api` or `manager-ui` describes the
  control plane -- the mail backends documented here keep working even
  when those services are down.
