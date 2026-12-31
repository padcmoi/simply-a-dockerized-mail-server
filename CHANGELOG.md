# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased] - 2026-12-28

### Added

- feat(mail-export): a utility apart from the stack, utils/mail-export with its own Docker Compose, serves over HTTPS with the mail server's certificate a Nuxt UI page built like the manager, light, dark or the system's theme, French or English after the browser, where a person picks a provider among thirteen or types an IMAP server, port and security, signs in with the mailbox's address and password, and has every folder and every mail exported in the background into a zip archive, a manifest.json with each folder's path, role, subscription and each mail's flags and date and one .eml per mail byte for byte, kept on the host outside git, resumed without fetching twice after a lost connection, a full disk or a restart, then downloaded with resume later from any browser with the same password, only a scrypt fingerprint of which is kept (31-12-2026)
- feat(mail-export): sign in through Microsoft or Google instead of a password, each turned on by its keys in the .env and serving every account of the provider in the world, a person exporting their own mailbox, a Microsoft 365 administrator listing the mailboxes of the organization and exporting at once every one their account has full access to, a Google Workspace administrator every mailbox of the domain through a service account the domain authorized, one archive per mailbox, the tokens renewed while the export runs and an export signed in this way taking up by itself after a restart (31-12-2026)

### Changed

- refactor(ui): the DMARC report settings move to System > Configuration, into a DMARC reports page of routed tabs, Settings first, then the overview, the received and sent reports and the report inboxes of Mail > DMARC reports, so a setting is read beside its effect; Mail > DMARC reports keeps its four report screens and no longer holds the settings (28-12-2026)
- chore(ci): the test suite of release/2.3.0 runs again on a new commit, its runs of the 2.2.1 rebase stayed queued on GitHub and were cancelled (30-12-2026)

### Fixed

- fix(mail-export): the port of a server typed by hand is a plain field of digits, empty by default with the usual port of the security picked shown greyed, instead of a stepper showing 0 (31-12-2026)
- fix(ui): the former address of the DMARC report settings, /admin/dmarc/settings, leads to the Settings tab of System > Configuration > DMARC reports instead of a 404, for a bookmark or a tab loaded before the move (28-12-2026)
- fix(ui): the DMARC reports page of System > Configuration opens on the overview, its first tab, with Settings last, at /admin/config/dmarc/settings (28-12-2026)
- fix(api): a protected mailbox takes a new password again, from My space and from the recipient's edit page, instead of a refusal with protection.locked: protection guards the critical actions, and a password sent along with any other change stays refused (28-12-2026)

## [2.2.2] - 2026-12-31

### Fixed

- Each line of the activity journal holds what its action changed, field by field, the value before and after for an update, the values set for a creation and taken away for a deletion, what entered and left a set of rights, and a secret only as changed, never its value _(api)_ [78a69a2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/78a69a215a99f039c960a4d501af4abaa8c461e8) (31-12-2026)
- The event of a journal line that holds more than its row opens a side panel with the account, the object, the address and the device, then each changed field as a diff, the old value in red with a minus and the new one in green with a plus, a sign-in staying plain text _(ui)_ [01f23bb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/01f23bbb982bb49d3cc4c1728e50b02a9bff998e) (31-12-2026)

## [2.2.1] - 2026-12-30

### Fixed

- The activity journal records every action an account takes, with who did it and on what, where a domain created, updated, deleted or given to a new owner, a DKIM key rotated or deleted, a delegation granted, invited, linked, changed or revoked with its caps, a mailbox or alias given to or taken from an owner, a group with its members and permissions, an invitation, a reject-sender rule, the Rspamd actions, each configuration page saved and the sessions of an account revoked or purged wrote no line _(api)_ [a03172c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a03172cb1b533cd0428680764cc6c4bbc5f01fd9) (30-12-2026)
- The activity journal writes a sentence for each action it now records, giving the quota of a domain or mailbox, the caps of a delegation, the destination of an alias, the relay or local mode of Postfix and the DMARC sending switch, and the backup lines get the time, retention and source they left blank _(ui)_ [595d224](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/595d2248de3d9326bcc082da5e199e16470293a0) (30-12-2026)

## [2.2.0] - 2026-12-28

### Added

- Moving a mail out of the Inbox writes or changes the sender's AUTOROUTER rule only when the destination folder is listed in the mailbox's sieve/autoroute.folders, which no mailbox has until its owner opens folders to auto-routing, and undoing a rule by moving a mail back to the Inbox is unchanged _(autorouter)_ [21efdd0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/21efdd039227515afda6eeede4eea4c3c519cf6f) (26-12-2026)
- `GET /my-space/recipients/:id/autoroute` answers, for a mailbox the caller owns, its folders that can take auto-routing with the ones enabled and the AUTOROUTER rules of its active Sieve script with their sender, folder, condition when rewritten and disabled state, and `PUT` replaces the enabled folders, refused with `autoroute.unknownFolder` for a folder the mailbox does not have or a system folder, and journaled as `autoroute.folders-updated` _(api)_ [81aebd8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81aebd870ba21678c898ebbee42831896e031693) (26-12-2026)
- In My space, the page of an owned mailbox lists its folders with an auto-routing switch each, all off until the owner turns one on and saved as one list once the flips settle, and below them the mailbox's AUTOROUTER rules, sender to folder, marked when the folder is not open to auto-routing, the condition was rewritten in the webmail or the rule is disabled _(ui)_ [2f9c4d4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2f9c4d47c825aa3f73f987ee4085603f673487aa) (26-12-2026)
- `GET` and `PUT /domains/:domainId/recipients/:id/autoroute` read and replace, for a recipient of the domain, the folders that take auto-routing and its AUTOROUTER rules, behind `recipients:view-recipient` and `recipients:edit-recipient`, refused for postmaster@ and dmarc_reports@ and journaled as `autoroute.folders-updated` _(api)_ [56db0ab](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/56db0abce0b1bf252e4287962a4f4daa22d62962) (26-12-2026)
- The edit page of a domain's recipient is split into routed tabs, General, Owner, Validity, Password and Auto-routing, the last one with the folder switches and the rule table of My space, postmaster@ and dmarc_reports@ keeping their General tab only _(ui)_ [ecdd2f1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ecdd2f108bfe2743af09a5816a7c77d69536b57c) (26-12-2026)
- The realtime topic `recipient-autoroute:<id>` pushes the folders and AUTOROUTER rules of a mailbox, read from disk every 3 s while someone follows it, to its owner, root, the domain's owner and an account holding `recipients:view-recipient` on its domain _(api)_ [795f056](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/795f056e775aa869abbc84ec193565097e806c0a) (26-12-2026)
- The auto-routing of a mailbox, in My space and on the recipient's Auto-routing tab, follows the mailbox live, so a folder created, renamed or removed from a mail client and a rule a move writes show up without a reload, a switch not saved yet staying where it was left _(ui)_ [c1c3c32](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c1c3c32d93c42049400699a1af19b60945789c25) (26-12-2026)
- The My space page of an owned mailbox is split into routed tabs, General, Validity, Password and Auto-routing, like the recipient's edit page of the domain _(ui)_ [9d06b8f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9d06b8fbbb09c7aee97ba0bb1766e16beabe98a8) (26-12-2026)
- Moving a mail from a folder back to the Inbox, which deletes the sender's AUTOROUTER rule, now sends the mailbox a postmaster notice like the one sent when the rule is written, "Sender <sender> is no longer auto-routed to <folder>", and only when a rule was removed _(autorouter)_ [4356cd9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4356cd9fd4cc70353ed024a6ea1d530c773358c6) (26-12-2026)
- The auto-routing `PUT` routes take `deleteRulesOf`, the folders switched off whose AUTOROUTER rules are deleted from the active Sieve script, and the rules and enabled entries of folders deleted or renamed from a mail client are pruned by a sweep every minute and before each live refresh _(api)_ [a983ca6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a983ca6d070ecd4f323170c18e694df03ef18536) (26-12-2026)
- Each folder of the auto-routing shows the number of its AUTOROUTER rules in a badge, and switching off a folder that has some asks for a confirmation, then deletes them with the save _(ui)_ [121791b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/121791b12c0709714553579ff60fdf5bf74382c4) (26-12-2026)
- A Switch all off button in the header of the auto-routing folders switches every folder off and deletes every AUTOROUTER rule of the mailbox, after a 10-click confirmation _(ui)_ [0ef4bfa](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0ef4bfab036a5269680afa7928aa32eb51ccde51) (26-12-2026)
- The edit page of a domain's alias is split into routed tabs, General, Owner and Validity, postmaster@ keeping General and Validity _(ui)_ [383e75f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/383e75f35c78478b200d45202c237aaf2b763c26) (26-12-2026)
- The My space page of an owned alias is split into routed tabs, General and Validity, like the My space page of a mailbox _(ui)_ [9801a65](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9801a65080aa3e3785a6508591111da2204807d5) (26-12-2026)
- `GET /auth/jwt/me/overview` says for each owned domain, mailbox and alias whether it is `protected` _(api)_ [9a0f474](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9a0f4748a0c6bf2241efbe78c116a72ec1ebc90f) (26-12-2026)
- In My space, a protected mailbox, alias or domain shows a shield right after its name in its table _(ui)_ [0da9afb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0da9afb21b90464dad6a64ebb163f54cd683f716) (26-12-2026)
- A search field above the auto-routing folders narrows the list to the folders whose name holds what is typed, case and accents ignored _(ui)_ [41e0fc8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/41e0fc875c5aaad4b9d71647ca25e2aca3f1a870) (26-12-2026)
- update.sh always puts the server on the published master, fetched with its tags and taken as it is even when rewritten and force-pushed, so a server left on a release branch under test goes back to the last published version at its next update, where it pulled the branch the server was on _(update)_ [231910e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/231910e6f9c13438ce1ac59a64b1775450ae9bdd) (27-12-2026)
- update-prerelease.sh puts a server on the version being prepared, the release/X.Y.Z or hotfix/X.Y.Z branch with the highest version above the one published on master, or when there is no such branch the highest vX.Y.Z-rc.N tag, with the arguments of update.sh, and changes nothing when there is no pre-release _(update)_ [1000cef](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1000ceff2c17ad143681721327286a30bfe65cb8) (27-12-2026)

### Changed

- The autorouter suite checks that a rule write waits for the mailbox's lock and leaves no temporary file, and, against the running manager-api, that switching a folder off or all off deletes its rules, a renamed folder keeps them, one thrown into the Trash loses them, and the sweep deletes those of a deleted folder, journals it and sends the notice _(autorouter)_ [03e5950](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/03e5950d71baa9d3556414b11a1b476c817ad23e) (26-12-2026)
- The check that the mailbox lock lets one holder in at a time accepts either holder first, the order in which flock lets two waiters in being the kernel's _(api)_ [73c9323](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/73c9323ae652d2e843958e4005e03a1e320fe854) (26-12-2026)
- The useMetricWindow checks run on a clock pinned one second past a refresh turn, so a run started just before one no longer sees an extra refresh fire inside vi.waitFor _(ui)_ [8412b0e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8412b0ec8f0611477cf5704dcade39c28f263220) (26-12-2026)

### Fixed

- The hooks that write or undo an AUTOROUTER rule take the mailbox's flock on sieve/.autoroute.lock, the one the manager takes, before they rewrite the active Sieve script, and write their temporary file beside it, so a rule written while the manager rewrites the script is no longer lost and no reader sees half a script _(autorouter)_ [83dd657](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/83dd65791299886425603805d5da18a92a3b9fe5) (26-12-2026)
- A folder renamed from a mail client keeps its AUTOROUTER rules and its switch under its new name, found again by its Dovecot GUID, instead of losing them, one thrown into the Trash loses them, the manager rewrites the auto-routing files under the mailbox's flock with temporary files of its own, and every change the sweep makes is journaled as autoroute.synced and, when a rule moved or went, noticed to the mailbox by postmaster _(api)_ [0bc3ce5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0bc3ce5cd1901d867d5e2ccd836f53a6a5bc449d) (26-12-2026)
- The journal reads the lines of the auto-routing sweep, autoroute.synced, as a sentence instead of the raw action name _(ui)_ [433edd0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/433edd0d216728e5e1a5b5df966aa78ba5f3c2cf) (26-12-2026)
- A protected mailbox takes the choice of its auto-routing folders again, from My space and from the recipient's edit page, instead of a refusal with protection.locked: auto-routing is a mail client setting, not the mailbox itself _(api)_ [184d9f9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/184d9f97cb0a95b66d2ce285201c77fec0c1cfeb) (26-12-2026)
- The DKIM, SPF and DMARC checks of a domain ask the zone's own nameservers, so a record just added or changed shows at the next check instead of up to 30 minutes later behind the cache of the stack's resolver, which they fall back to when the zone cannot be reached _(api)_ [2c7627f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2c7627fb41213a2637859e1b6aa0f431a672fa5d) (27-12-2026)
- A From header folded over several lines, as a long encoded sender name makes it, is read whole, so moving a mail from such a sender, TikTok for one, writes its AUTOROUTER rule and sends the notice instead of stopping on malformed From, moving it back to the Inbox undoes the rule, and the spam learning keys it on its real address _(autorouter)_ [0ed1cfa](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0ed1cfa712a1821e2d6f6fcac7e407900f4ae8cb) (27-12-2026)

## [2.1.2] - 2026-12-27

### Fixed

- The outbound relays of 2.1 get their own documentation folder, docs/relay, listed in the docs index and linked from the README, with one page per compatible relay giving what to type in the manager, what to do at the provider, the DNS records and what to know, and a README that indexes them and tells what the relay mode does and cannot do, how to switch and how to check the route of the mail _(docs)_ [25121bb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/25121bb30fde291601cccba7f272db93922caee1) (27-12-2026)

## [2.1.1] - 2026-12-26

### Fixed

- The active sieve script link ~/.dovecot.sieve, which Maildir++ took for the folder dovecot/sieve whose status answered an internal error to every IMAP client and wrote an error in the Dovecot log at each folder listing, is no longer listed as a folder _(dovecot)_ [9a3712a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9a3712a12ca9afef3b905c7853c9019e2bc0b272) (26-12-2026)

## [2.1.0] - 2026-12-22

### Added

- The Postfix image takes the outbound relays from the settings the manager writes, so the mail whose sender is an active hosted domain leaves through them in order, over STARTTLS with their accounts, where it always went straight to the recipient's server, which stays the default local mode; bounces and messages forwarded from outside senders keep leaving directly, since a relay refuses a domain it has not verified, and its status tells the outbound mode it runs with, read from its own configuration _(postfix)_ [4a73ceb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4a73cebdaad3e41fe7911848dcb1a4e3476ff137) (22-12-2026)
- `PUT /config/postfix` takes an optional outbound mode, local or relay, with one to five relays kept in the new `postfix_relays` table, their provider among fourteen known ones or another, their keys sealed and never answered, `POST /config/postfix/relay-test` signs in to a relay over TLS without sending anything, `POST /config/postfix/relay-spf` reads the SPF record of every active hosted domain and answers the record each one has to publish for the relays, and `GET /config/postfix` answers in `status.outboundMode` the mode Postfix runs with _(api)_ [dde33c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dde33c3f0fa7205acbca5eec30e1ff2a199eb06d) (22-12-2026)
- The Postfix settings page splits into three routed tabs, Bounces by default, Queue and Outbound mail, kept in one form saved as one version, each tab marked when its fields hold an error _(ui)_ [a78cdaf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a78cdafe8a8ff3e2ed3037743ef4aa5c922f0ba0) (22-12-2026)
- The Postfix page shows at its top, whatever the tab, and on its Outbound mail tab the mode Postfix runs with, blue for local and orange for relays; that tab is where to choose between local delivery and relays, pick each relay's provider among Brevo, Amazon SES, Scaleway, Mailgun, SendGrid, Postmark, Mailjet, SparkPost, SMTP2GO, Elastic Email, Mandrill, Google Workspace or another, which fills in its server and SPF mechanism, order and test them, and list what is left to do once relayed: authenticate each domain at each provider with a link to its guide, publish for each hosted domain the SPF record read from its DNS and corrected, turn off link tracking where the provider allows it, know what Brevo adds to every message, then check each domain's deliverability _(ui)_ [55c7404](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/55c7404a25af47ddcb6241b0411ff4a0fee4ada0) (22-12-2026)
- In relay mode the SPF record proposed for a domain adds each relay's mechanism, and the domain page tells relay by relay whether the published record holds it _(spf)_ [e0b7f03](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e0b7f03831642ea6460d27e3a3747f47ea4660d9) (22-12-2026)
- In relay mode the deliverability report counts the checks of the server's own sending address as passed, since that address no longer sends the domain's mail, adds for each relay a check of its SPF mechanism and of its account, and says when the mode or the relays changed since it was produced _(deliverability)_ [2922284](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2922284fa4deac52f2745311b54e8da37e2a830c) (22-12-2026)
- In relay mode the Outbound mail tab of the Postfix page asks, under the order of the relays, whether the DMARC aggregate reports go out through the relays, where each one counts against their quota; off by default, a report is then recorded as skipped for relay mode, which the sent reports page can send again once allowed, and the API takes the choice as `outbound.dmarcReports` _(dmarc)_ [ee2aaf7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ee2aaf706a076c069c5dab1ec4d810e075ca89a7) (22-12-2026)
- The Backups page installs, configures and uninstalls the backup: Uninstall, next to Configure, has the server delete backup.conf and the daily line of its cron entry while keeping the archives and the line that listens for the manager, and Install, on a server that listens, opens the configuration form and puts the archives in ./backup; ./backup.sh is only needed once per server _(backup)_ [5ea52cb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5ea52cbc81c4779bcb77241853c39fa8c6b9dbf7) (22-12-2026)

### Changed

- The configuration, deliverability, DNS and mail flow pages describe the relay mode: what goes through the relays, where their keys live, what is left to do after the switch and the SPF record it needs _(manager)_ [0cdad01](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0cdad01c52727faa06b10e9765b51a9ffed30371) (22-12-2026)
- The DMARC report settings show the send hour, the retention, the report inboxes and the copy of the mail read only while sending the aggregate reports is on _(dmarc)_ [bcb76dd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bcb76dd2f2b75af8efab1c5a4bdbbc4ff7a5ef5e) (22-12-2026)

### Fixed

- When every container restarts at once, Postfix read the hosted domains before MariaDB answered, took the failed lookup for a domain that is not hosted and refused the saved settings, so it kept sending in local mode until the next save; a lookup that fails is now tried again every five seconds until MariaDB answers _(postfix)_ [2cffd8d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2cffd8d3bb7ed902bd4e40d85538832ffbe8f8aa) (22-12-2026)
- The DMARC switch of the Outbound mail tab is now the very switch of the DMARC report settings that sends the aggregate reports, where it was a second setting that could say the opposite; changing it from the Postfix page makes no new Postfix version, and no report is recorded as skipped for relay mode any more _(dmarc)_ [c3ce35b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c3ce35b83045d8d78f3a0d8dc49bf9104400a845) (22-12-2026)

## [2.0.1] - 2026-12-11

### Fixed

- The webmail moves from Roundcube 1.6.10 to 1.6.22, which closes CVE-2025-49113, listed by CISA as actively exploited, a code execution open to any signed-in mailbox through the `_from` parameter of the settings upload, along with the flaws fixed by every release in between; the fail2ban plugin, mounted live in the running container, refuses that parameter as Roundcube 1.6.11 does, so a server closes CVE-2025-49113 with its `git pull` alone, and its next `./update.sh full` recreates the container on the new image _(roundcube)_ [2245196](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2245196ed25d690fd37ca743c100756455d153f8) (11-12-2026)

## [2.0.0] - 2026-10-17

### Changed

- The README warns that a server whose code was changed by hand no longer receives the updates of the repository, says what can be changed without leaving the update path, and invites contributions, described in a new CONTRIBUTING.md: issues, branches, conventions, git hooks and tests _(readme)_ [e02a85d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e02a85dfbab0365210768953bb3fa468bea4c5a3) (17-10-2026)
- The contributing guide opens on the roadmap board of the project, where every new issue lands in Ideas and a task is taken from Planned, so that a contributor sees what is already under way before starting _(contributing)_ [ef78af6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ef78af6b7b866a6629df6142c0844cea4549304c) (17-10-2026)
- The description of the API root says that `code_version` is the last tag of the repository, found by the entrypoint when the container starts, where it named the `version` field of package.json, which nothing reads _(info)_ [fca1ba6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fca1ba6a2d40821aca614ba3a300518fd9fbde85) (17-10-2026)

## [2.0.0-rc.16] - 2026-10-17

### Added

- A fresh install starts by checking the mail ports 25, 465, 587, 993, 995 and 4190, shows each one as PASS or FAIL and stops before `.env` or anything else is written when one is taken, where a mail server already running on the host made `docker compose up` fail halfway through the install _(install)_ [9876717](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/98767179b872d5db65cbcae7285279511b47c3f5) (05-10-2026)
- On a small screen, a phone held upright or on its side, the intro and the commands that open a page fold away behind a button of the top bar, so the page starts on its content, the mail logs first, where the log was left four lines; the button unfolds them as a panel under the bar and carries a dot when a hidden filter is set, the DMARC pages fold their section switcher the same way, and a larger screen is left as it was _(ui)_ [b91f09f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b91f09fffee6531338be425a41089503a8ab0629) (11-10-2026)
- A company shows its own marks by replacing three SVG files at the root of the volumes folder, where they are kept and backed up with the data of the server: `custom-mail-icon.svg` for the icon of the sidebar and `custom-mail-logo.svg` for the logo of the sign-in page, shown together as soon as one of the two is replaced, and `custom-mail-favicon.svg`, on its own, for the icon of the browser tab; the manager puts a copy of its own marks under these names each time it starts where one is missing, a copy left as it is changes nothing, and a replaced file is shown within a minute without a rebuild _(branding)_ [75f681a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/75f681abb5d17ffa81b704c9c31a9cfb5b8b0094) (12-10-2026)

### Changed

- The layout page describes the top bar, the breadcrumb and the shared table as they are today: the fold button of a small screen, the trail that names both the page and the browser tab, one table component with two renderings and a page size kept per table, where it still pointed to two components that no longer exist _(manager)_ [81216b4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81216b428cf7afa8bd29d06b251b65bdc53d48fa) (12-10-2026)

### Fixed

- The `mail` network moves from 172.200.0.0/24, a public range whose address 172.200.0.19 is listed by Spamhaus, to the private 10.200.0.0/24, so a DMARC report sent by the manager is no longer scored by Rspamd as mail from a blocklisted internet host, stamped `X-Spam-Flag: Yes` and filed in Junk by the receiver, and no outgoing mail carries a public address in its internal `Received` hop; an existing install gets the new network on its next `./update.sh full`, and the OpenDKIM container rewrites the former subnet in its persisted `trusted.hosts` so the reports stay signed _(network)_ [5c7548d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5c7548db7a086e3aabecb3065981926a2850b85d) (06-10-2026)
- The resolver of the stack ships both DNS root keys and keeps them up to date by itself, where it only held the root key retired on 11 October 2026 and answered SERVFAIL to every name once its cache ran out, which made manager-api fail the Google sign-in on a name it could not resolve and Postfix refuse incoming mail with a temporary error; the infrastructure tests now ask the resolver for a name and for a validated one _(unbound)_ [da94e12](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/da94e1270c9c55e847754a2b097656ca70b13aba) (12-10-2026)

## [2.0.0-rc.15] - 2026-10-03

### Added

- The rotated Postfix and Dovecot logs are listed in an Archives menu next to the download button, each downloaded decompressed, so a daily rotation loses nothing from the Logs mail page _(mail-logs)_ [4f2d298](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4f2d298c10280c8699d21d969844666607184969) (28-09-2026)
- A `recidive` jail bans for a week, on the mail ports only, an address banned 5 times in a day by the other jails, with its own card, its unban buttons and its line on the supervision chart _(fail2ban)_ [f40d3ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f40d3ca8b538e02235f43b87d6449cd0bf0ba4b1) (28-09-2026)
- Root accounts set the sender of bounce notifications, lowercase `mailer-daemon` by default and limited to an active hosted domain, and the delay warning and queue lifetime from a Postfix card in the configuration, also reached from the Postfix queue page, applied all or nothing by a watcher in the Postfix container that revalidates the settings, reloads Postfix without dropping a connection and reports whether the version is in force _(postfix)_ [4b09b8b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4b09b8b58f308a35645b75a4a5401440f089e87f) (29-09-2026)
- The Postfix page lists the messages of each queue in four tabs, active, deferred, on hold and incoming, with their sender, recipients, size and the reason of each deferral, read from the spool and updated live over the websocket, and a message can be purged from its row behind a new `purge-postfix-queue-message` action and a 10-click confirmation, run by a watcher in the Postfix container and recorded in the activity journal _(postfix)_ [959fecc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/959fecc72f2d8fa7fd1f273c0112596bc8379746) (30-09-2026)
- Every table remembers in the browser the page size picked in its own toolbar, under its own id, and follows the default of the preferences until one is picked _(ui)_ [88ba36c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/88ba36ce10c499f541d30989e1ef302970b6d533) (30-09-2026)
- A table can offer a multiple selection, off by default, kept across pages, with a slot where the page using it puts its own bulk actions: several Postfix queue messages purged at once, the recipients of a domain enabled, disabled, deleted, given an owner or detached several at once and its aliases deleted, given an owner or detached several at once, system mailboxes left out; assigning an owner now replaces the current one instead of being refused, and a table too wide for its box shows as cards instead of scrolling sideways _(ui)_ [a639396](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a6393961ddf7b8ac65e8ded585354a9553f61fae) (30-09-2026)
- An account, a mailbox, an alias or a domain can be protected from its row or several at once, after a 10-click confirmation, and can then be neither edited, nor deleted, nor given another owner by anyone until a root account unprotects it; mailboxes and aliases are protected with the `protect-resource` action of a new `misc` permission resource, accounts and domains by root accounts only _(protection)_ [d79ba6f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d79ba6ff49dfca7c06f0f248e9c32295acd3c3a6) (01-10-2026)
- A domain owner opens their domain from Mon espace as if picked on the Domaines page, and the domain pages now load for an owner holding no global permission, where they asked for the global list and stayed empty on a 403 _(myspace)_ [6b88d24](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6b88d24aa78962aa4ba1dc2c4cfb71d63312be88) (01-10-2026)
- The default group seeded on a fresh install also grants `accounts:access` and `accounts:list-account-names`, so the owner of a domain can pick the account a mailbox or an alias belongs to _(acl)_ [0f4296a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0f4296a09e36836bd31df4ffb36081016fc7d2f5) (01-10-2026)
- A deferred or held message can be retried from its row or several at once, behind a new `retry-postfix-queue-message` action, the watcher of the Postfix container releasing a held message then asking for its delivery now, each retry recorded in the activity journal _(postfix)_ [8e5c7d3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8e5c7d35c3bac4922904b47b9617bd97003da2ec) (01-10-2026)
- A root account sets, from a new card of the configuration page, the email address warned when the server has a problem, and the host alone can write to it with `send-alert.sh` through `POST /api/v1/internal/alert`, a route that answers only a connection from inside the API container, never one relayed from the interface or the internet _(alert)_ [ef8fa67](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ef8fa6728b2aef4cb03ed22eaaeed79a9ffe6920) (01-10-2026)
- Two activity diagrams describe the planned `backup.sh`, its install and one cold backup, and a container started by `docs/docker-compose.diagram.yml` renders every PlantUML source under `docs/` to a JPEG next to it and renders it again when it changes, the intermediate PNG never leaving the container _(operations)_ [24cab23](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/24cab2393119d26dbc8e6a612fb0639bf4182524) (01-10-2026)
- A daily cold backup of the volumes, `.env` and `INSTALL_INFO.txt` is installed with `sudo ./backup.sh`, which asks the time, the number of backups kept and the folder of the archives, then writes `backup.conf` and a cron entry; each run of `scripts/backup.sh` checks its tools and the disk room before stopping anything, copies with the containers down, starts them again, compresses, stores the archive, sends it to another server with rsync over ssh when one is set and keeps the last days asked; a root-only Backups page of the manager shows every run with its log, kept in the database, lists the archives with where each one is, downloads one through a signed link valid one minute, having the server bring it back first when it was sent off-site, and changes the time, shown in the time zone of the person reading, the number of backups kept and the off-site destination, which the host applies within a minute _(backup)_ [f6b5a0f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f6b5a0f4106cee3af268eba6acd2b43711b75b73) (02-10-2026)
- An archive kept off-site is downloaded straight from the other server, which the host reads over ssh into a pipe the manager hands to the browser, so it never takes room on the disk of this server, where it used to be brought back into the folder of the archives and stay there; whether such an archive is present or absent is what the host finds when it lists the off-site server over ssh, at most once a minute while the Backups page is open, shown in the off-site column, with a dash in the column of this server and the off-site place as its location _(backup)_ [c1490b1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c1490b16ae2ce9a6506b07a7d16292c7286ae453) (02-10-2026)

### Changed

- `send-alert.sh` moves to `scripts/` and works from the project root wherever it is called from _(alert)_ [c793c29](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c793c298cf4b3152d364df32b02fc2ef5e6095af) (01-10-2026)
- The backup checks write a stand-in `INSTALL_INFO.txt` for the time of their runs on a checkout that was never installed, such as the one of the CI, where its absence made every run refuse before reaching the disk check they exercise _(backup)_ [b062884](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b062884a0443d27919320d9470531289acd41696) (02-10-2026)
- The check that a sign-in challenge does not name its account uses an account id too long to turn up by chance in the random challenge, where the two characters `a1` did about once in a hundred runs and failed the suite _(auth)_ [6e56970](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6e56970277de6cef9a1196fa748a87a357ccd45b) (02-10-2026)
- The diagram of what the manager asks of the host shows the listing of the off-site server over ssh, from which an archive sent off-site is shown present, absent or being checked, and draws the download from off-site in its real order, the other server being read only once a browser has come to take the pipe _(operations)_ [90bbc83](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/90bbc8346f8724533688e6dd1ca4b60e3d74f202) (03-10-2026)
- The three backup diagrams show what the scripts really do: the run diagram gains the refusals before anything is stopped, the stops on a copy, an archive or a move that failed and the staging folder deleted after the archive is stored, the install diagram asks one question to leave, update or remove, and the manager diagram tells of a download cut by a stop of the host _(operations)_ [6a71f3a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6a71f3a42c43e57c8dcb4c50ccfb0606ad088e0a) (03-10-2026)

### Fixed

- Each point of the Postfix card is the mean depth of its step, in messages, where the sum of its samples turned one stuck mail into a curve climbing to 7200 _(supervision)_ [7fed06c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7fed06ca31d7590217f34ce47637287554f9b3b3) (28-09-2026)
- The scan history is read from rspamd 200 rows at a time, so a ring grown past 2 MB no longer crashes manager-api in a restart loop, and every page still sees the whole ring _(rspamd)_ [f9c03ed](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f9c03ed925e68a89a30e395249407902140c90e8) (28-09-2026)
- Every container keeps at most 30 MB of docker logs, and `postfix.log` and `dovecot.log` are rotated every day, gzipped and kept 30 days, where every log grew without limit _(docker)_ [85ade5a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/85ade5a38f4cab75b59af6fd9b956382d37988d2) (28-09-2026)
- Every jail card shows the rule fail2ban really applies, published by the fail2ban container in `rules.json` at start, where every jail showed the global `.env` values, and the supervision chart gives every line a colour, where the eighth line on had none _(fail2ban)_ [f40d3ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f40d3ca8b538e02235f43b87d6449cd0bf0ba4b1) (28-09-2026)
- A ban now stops the client, through one `DOCKER-USER` rule bounded to the project subnet and the four mail ports, where the bans hooked in `INPUT` never saw the traffic docker forwards to the containers, and slow brute force is caught by jails counting 5 failures a day with repeat offenders banned longer across every jail _(fail2ban)_ [f40d3ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f40d3ca8b538e02235f43b87d6449cd0bf0ba4b1) (28-09-2026)
- A brute force through the webmail is banned, by `roundcube` jails fed by a Roundcube plugin that logs each failed sign-in with the address the proxy saw and answers 403 to a banned address, where Roundcube signed in from an address fail2ban ignores _(fail2ban)_ [757f6a1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/757f6a1026443594a6d94a01a24cd089152c8540) (28-09-2026)
- Postscreen bans on the first pregreet and no longer on a hangup, which goes to a jail tolerating 10 an hour, the server's own address is never banned, and the supervision chart gives each of the 13 jails its own colour _(fail2ban)_ [dee8783](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dee8783bfb233cbb9cd0a33a5eed4316174ba9a2) (29-09-2026)
- The server's own address kept out of every ban comes from `MAIL_PUBLIC_IP`, the address each installation writes into its `.env`, instead of resolving `MAIL_HOSTNAME` _(fail2ban)_ [0c0a0ac](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0c0a0ac63ac2356fbd3e73dba32a87b1129879f8) (29-09-2026)
- A sidebar entry shows only to an account holding the action its page asks beyond `access`, and a page refused by its permissions shows the 403 screen when reached from inside the app, where it opened on an empty table and a failure toast _(ui)_ [b73f763](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b73f763d9eccaa01969178f5468e4785406fb258) (01-10-2026)
- The container stops as soon as it is asked to, an init process handing it the signal its Python process ignored as PID 1, where every stop of the stack waited for the whole grace period before killing it _(deliverability-probe)_ [fcfcfbb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fcfcfbbbc6d8e95d3c7457a0b7a866df9d1f038e) (02-10-2026)
- An archive sent off-site after the last listing of the other server is shown as being checked, with a new listing asked at once, until the host has listed that server again, where it was shown as absent for up to a minute because the listing it was looked up in was older than its sending _(backup)_ [ddd63e4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ddd63e45ee0abac319ef89165be4913b28a285a1) (03-10-2026)

## [2.0.0-rc.14] - 2026-09-24

### Added

- The `dmarc_reports` mailboxes are emptied, over IMAP, of every mail whose report is stored, and the extra inboxes are never touched _(dmarc)_ [9ae2eb3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9ae2eb3fb4b06c12320d42ad7d08a5f6d66db081) (22-09-2026)
- An optional mailbox of the server receives a copy of every mail read in the `dmarc_reports` mailboxes, a report or not, before it is deleted _(dmarc)_ [fd7d33f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fd7d33f807bb4bd07a276d7aca0bffc3c9e021df) (22-09-2026)
- Every table shades one row out of two, and a row the caller already colours keeps its own colour _(ui)_ [48a7cde](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/48a7cde991e44b47ccd105bd7b7b2d85e58bf9fa) (23-09-2026)

### Fixed

- The `dmarc_reports` mailbox of every domain gets a fixed 100 MB quota, never 0, and gets it back at every start _(dmarc)_ [c634efd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c634efdbd03c3c9b9990da3b63e0af56a20d4129) (22-09-2026)
- The `dmarc_reports` mailboxes are unlimited again, with their quota 0 put back at every start _(dmarc)_ [931659b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/931659b32d5d832ecadd5bbbf5ff78f0073b0849) (22-09-2026)
- Every mail read in a `dmarc_reports` mailbox is deleted over IMAP, a report or not, so nobody can fill it with other mail _(dmarc)_ [0a6e09e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0a6e09e7a0b4d3274ad7b49e30906677a870c836) (22-09-2026)
- On a narrow table the pager keeps only the current page and its chevrons, and shows the first and last pages once it is wide enough _(ui)_ [90da688](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/90da6886e670216bc794d06592011bc2dd3bdbe3) (22-09-2026)
- A long event in the activity journal is cut short, with the whole text in its tooltip, instead of widening the table into a horizontal scrollbar _(ui)_ [663a4d8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/663a4d8318fb657a4e5592ad3519ca5bf29bfc8e) (23-09-2026)

## [2.0.0-rc.13] - 2026-09-22

### Added

- The antivirus alerts get their own preference rows, gated by the antivirus permissions _(notifications)_ [c944530](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c94453024c55f64b2f7b5def56323de523cada1b) (21-09-2026)
- Aggregate reports sent by each hosted domain and received reports tracked in the manager _(dmarc)_ [840004d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/840004d82bef8ef315da1750c6c866658db78554) (21-09-2026)
- The domain dashboard shows the DMARC badge next to the DKIM one _(domains)_ [873bd3e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/873bd3e46cf2c3b8396bccd3c1fd42eddb51d4f0) (21-09-2026)
- The SPF record of every domain ready to copy, with its badge on the dashboard _(domains)_ [120afdc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/120afdcfeba8eeec3675caaeac00c1019c6a8311) (21-09-2026)
- Dashboard badges lead to their fix, DKIM shows and rechecks what DNS publishes, SPF proposes the real address _(domains)_ [a99830e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a99830ecf8514b062c10ab37d7dc42e6c3e70e18) (22-09-2026)

### Changed

- The changelog goes through prettier on every commit, like the code _(tooling)_ [155f2cb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/155f2cbd188251d56954747280811eef5b3f7755) (20-09-2026)
- Every bare identifier is written as code, so prettier leaves the sentences alone _(changelog)_ [d6b0409](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d6b04092430b47240e7fed8f1cd2caea1c0db5fa) (20-09-2026)
- The uppercase identifiers are written as code too, so a save never deforms the file _(changelog)_ [0d3e680](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0d3e680a6564213d0daaeeecab76cec35d07ab2b) (20-09-2026)
- Every markdown file goes through prettier on every commit _(tooling)_ [bc7a889](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bc7a889823e3da81fdb2a9163d64a52f6b56613f) (20-09-2026)
- The history query is expected to add up the Postfix queues over each step _(supervision)_ [e0d34d1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e0d34d19e1b7eb3963b64b30042682de1852aad2) (21-09-2026)

### Fixed

- The antivirus card says what its figure measures, the age of the signatures _(supervision)_ [7f76743](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7f76743546c48234e78170c1143f8a2d8ac6fc55) (20-09-2026)
- Each point of the Postfix card adds up every second of its step _(supervision)_ [9138847](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9138847f6bbc6f4dbe68b09a1cfc1ea073f64cb9) (21-09-2026)
- The stale antivirus signatures notification says how many hours old they are _(notifications)_ [e7516c0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e7516c0890ac615a0c803f8404cc687ff7e7a5cf) (21-09-2026)
- The fullest mailboxes chart is titled by occupancy rate, what it ranks them by _(domains)_ [a14752b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a14752b64ea972341950f0bb2f72543cb3c7f9e7) (21-09-2026)

## [2.0.0-rc.12] - 2026-09-20

### Added

- Postfix and Dovecot logs live in the manager, paged back to the first line and downloadable _(mail-logs)_ [64687cc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/64687ccc70f783605ffa21fd80c686f3c9f035dd) (19-09-2026)
- The top bar shows again when the page is scrolled to the very bottom _(ui)_ [3c7dc83](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3c7dc83dce9510712c736a48472219863987fbda) (19-09-2026)
- Manage fail2ban jails from the manager with permanent manual bans, a live supervision card and the ban journal _(fail2ban)_ [3c854e7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3c854e77d1561ccc407a1a5469cc8e7591999c66) (19-09-2026)
- Jails for the bots postscreen catches and for every abuse the aggressive filters see, with bans that grow on repeat offenders _(fail2ban)_ [742f3b5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/742f3b561d943961cb65340a9cae569a42a7a2e7) (20-09-2026)
- A countdown to the next refresh on the machine header, and the window the cards are drawn over kept in this browser _(supervision)_ [d7170f3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d7170f35215cb2004623bc028e104f157a7ca075) (20-09-2026)
- The machine header line stays on screen while the cards scroll, with a ground of its own once it leaves its place _(supervision)_ [920e7a7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/920e7a73fb956db44be26232b8540e02dca8063a) (20-09-2026)
- The counters stay on screen while the page scrolls and shrink to one line once pinned, on a StickyBar the supervision panel shares _(rspamd)_ [23ebd98](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/23ebd982ca0b14c20a45cf6a2784236466a972ad) (20-09-2026)
- An Antivirus page under System with the engine, its published version and the signature databases it was given _(clamav)_ [18089de](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/18089de0a9b92f8a705a30aec8122f5270108539) (20-09-2026)
- Update the signatures and reload the databases from the manager, each behind its own permission and written to the activity journal _(clamav)_ [0f89d00](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0f89d002b1cad7c8b52da3c9fb661c11374c9909) (20-09-2026)
- A card for the age of the antivirus signatures, and one warning when the scanner stops answering or they pass a day _(supervision)_ [c59d246](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c59d246557ed3ce1db1667f65144defbe8ad1286) (20-09-2026)

### Changed

- Cover the clamd client, the signature files, the published versions, the updater and the three routes _(clamav)_ [2eb8165](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2eb81652baf191d1402d14d8102b5d51039d164c) (20-09-2026)
- The disk metrics and the fail2ban history migrations carry the timestamp a generated one has _(db)_ [7b38ad0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7b38ad0b7c4aa853d7618350ca9d048ef2c658ec) (20-09-2026)

### Fixed

- The view-activity-log permission shows its translated label _(ui)_ [d53154d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d53154da4c2ccf698e8a75bddd6db210062bbe7a) (19-09-2026)
- Read the jails, the bans and the history from fail2ban's sqlite database instead of fail2ban-client _(fail2ban)_ [5cbf600](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5cbf60089919bab11bcde75e2e3fa2066d8f97b2) (20-09-2026)
- Draw the highest figure of every recorded bucket instead of its mean, so the hour, the day and the week show the peaks the machine really had _(supervision)_ [0e5049d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0e5049dd3b0d9daefbf4c0af620886d4ce13973a) (20-09-2026)
- A jail counts and lists only the addresses it still bans, fail2ban keeping its rows for a week after it lets an address go _(fail2ban)_ [9ef9922](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9ef9922383937972d24204f169126f317d183ad6) (20-09-2026)
- A recorded window ends on the last bucket measured instead of on the one it is asked for, which holds nothing yet _(supervision)_ [0ee2bd5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0ee2bd5d46824d34a06a41fac6a6b432d5c16577) (20-09-2026)
- A refresh of the recorded windows brings back the bucket of the moment it happens, asked a few seconds past the turn once that bucket holds a row _(supervision)_ [1e51265](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1e51265bb21291be08ffa423e3e8e5d561a72953) (20-09-2026)
- The first refresh of a recorded window never waits longer than the window's own interval _(supervision)_ [0d654a0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0d654a05b2a769cf69183506dee70b72106ca49e) (20-09-2026)

## [2.0.0-rc.11] - 2026-09-19

### Added

- A Disk card draws the host's disk capacity and the space used, in bytes, on the live minute and the recorded windows, the history gaining `disk_used` and `disk_total` columns _(supervision)_ [aa13a31](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aa13a31842fb62a8762cb00466988e2927e270a6) (19-09-2026)
- The top bar stays pinned to the page, slides away when scrolling down and comes back when scrolling up _(ui)_ [c7c1902](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c7c1902c3650aa9035a06760923d09d881e74e8f) (19-09-2026)
- A thin bar in the primary color runs along the top of the window and fills as the page is scrolled _(ui)_ [3b98a72](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3b98a721fa222b38456bcdbea9d50527408a68b4) (19-09-2026)
- update.sh pulls and rebuilds the roundcube stack without stopping it, full for every service, or ui, api or both for the manager alone, the mail services left running _(update)_ [8ef8237](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8ef8237330c2b6741459654baa5c41ab6a6c48b1) (19-09-2026)

### Changed

- The machine and service cards share one grid, so no card is left alone beside an empty slot _(supervision)_ [aa13a31](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aa13a31842fb62a8762cb00466988e2927e270a6) (19-09-2026)

## [2.0.0-rc.10] - 2026-09-17

### Added

- Every mailbox gets a Keep folder, created and subscribed automatically, to store mail worth keeping without an archive flag, and the AUTOROUTER ignores it like the other system folders _(dovecot)_ [2e87e02](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2e87e0298d5c604bb6df627affd145b423ada2ab) (17-09-2026)
- Moving a mail into a folder creates no rule and sends no notice when the user's existing sieve rules already file that mail, checked by running sieve-test on the moved mail against the active script _(autorouter)_ [b0fb54d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b0fb54d07da602633067fc6f421a25585efb566c) (17-09-2026)
- A mail moved, copied or appended into Junk is marked as read, by its own junk-mark-seen sieve script _(dovecot)_ [fdefc4b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fdefc4b390eb200ec260b53945a40620c88dac61) (17-09-2026)

### Fixed

- The rule hook no longer aborts on a script that only holds Roundcube's empty script placeholder, which left the rule unwritten while the notice still went out for every mail moved _(autorouter)_ [590f18f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/590f18fa262e4ad84dace0229747bd4c7da701fb) (17-09-2026)
- The mark-as-read script runs after spam learning on the existing Junk trigger, dovecot skipped a second Junk rule as a duplicate so a mail moved into Junk stayed unread _(dovecot)_ [4833b13](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4833b13b21ac53aff636c5d655315e575a05ff9e) (17-09-2026)
- A click on a table header now flips the sort between ascending and descending every time, instead of doing nothing on a server-paged list once it reached descending _(ui)_ [57f899c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/57f899c66f70a223c6aa6ea95b624266eb9058af) (16-09-2026)

## [2.0.0-rc.9] - 2026-09-16

### Added

- Moving a mail into a personal folder sends a postmaster notice when the AUTOROUTER rule is created or changes folder, once for a batch of mails from the same sender _(autorouter)_ [81cf778](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81cf778c517eba96d337ddc58f58eb4e4c61afb4) (16-09-2026)
- Both postmaster notices carry an X-Mailer header naming Simply Mail Server and the running version, read from manager-api/VERSION at send time _(dovecot)_ [81cf778](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81cf778c517eba96d337ddc58f58eb4e4c61afb4) (16-09-2026)
- The `virtual_users` table gains a `created_at` column defaulting to now, shown as the first column of the recipient list, sorted newest first by default, and on the edit page _(recipients)_ [8ea6017](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8ea6017d5841346928da35f5709a12b93ac6b370) (16-09-2026)
- A mailbox's validity window, `user_start_date` to `user_end_date` with either bound unlimited, shows as a list column green while today falls inside it and red otherwise, sortable either way, and is set in its own card at creation and on the edit page through a reusable DateRangeCard, a range calendar plus exact date inputs _(recipients)_ [791b7ad](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/791b7add15622c77375deca849babe7a2612b9fd) (16-09-2026)
- The recipient list drops the usage progress bar and the last modification column to make room _(recipients)_ [791b7ad](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/791b7add15622c77375deca849babe7a2612b9fd) (16-09-2026)
- The `virtual_domains` table gains a `created_at` column defaulting to now, shown first in the domain list, sorted newest first by default, and under the domain name on its dashboard _(domains)_ [142922e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/142922e336457c75ef416b2eb05d96292dbb22b1) (16-09-2026)
- A domain's validity window shows as a list column green while today falls inside it and red otherwise, sortable either way, and is set in a DateRangeCard at creation and on the administration page through PATCH /domains/:domainId/validity _(domains)_ [142922e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/142922e336457c75ef416b2eb05d96292dbb22b1) (16-09-2026)
- The domain list drops the ID column and the quota progress bar _(domains)_ [142922e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/142922e336457c75ef416b2eb05d96292dbb22b1) (16-09-2026)
- The `virtual_aliases` table gains a `created_at` column defaulting to now, shown first in the alias list, sorted newest first by default, and under the title of the edit page _(aliases)_ [1acd62d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1acd62d679a1b6267ff3ac2672d65bd63b37076d) (16-09-2026)
- An alias's validity window replaces the last modification column, green while today falls inside it and red otherwise, sortable either way, and is set in a DateRangeCard at creation and on the edit page _(aliases)_ [1acd62d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1acd62d679a1b6267ff3ac2672d65bd63b37076d) (16-09-2026)
- The domain dashboard, the recipient edit page and the alias edit page show the last modification date next to the creation date, and the domain's Active and DKIM badges sit on the right _(ui)_ [dbfc4b9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dbfc4b97acca10ea47465d4bd0aa69c3ec2d3a19) (16-09-2026)
- The personal space tables of recipients, aliases and domains open on a creation date column sorted newest first and show the validity window in green or red, and the owned recipient and alias pages show the creation and last modification dates and set the validity window through a DateRangeCard, also offered when a delegate creates a recipient or an alias, and the tables drop their redundant arrow links _(my-space)_ [7dd106a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7dd106ab307e2ebdeb05d0809b978838d1cd4843) (16-09-2026)

### Fixed

- The validity window check treats a missing start date as unlimited instead of comparing the text undefined, and the recipient, alias and domain specs cover the new sorts, dates and PATCH /domains/:domainId/validity route so the suite and its coverage pass again _(api)_ [aa34ef7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aa34ef7a76fd8b068191e40bd5ce1f4dd1d3bed5) (16-09-2026)
- The Junk notice goes out when the third mail from a sender is marked as spam, and again after an unblock resets the counter, instead of being held back by a 180-day Redis lock _(blocklist)_ [81cf778](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81cf778c517eba96d337ddc58f58eb4e4c61afb4) (16-09-2026)
- Postmaster notices are delivered through dovecot-lda so the user's filters apply, and fall back to doveadm save into INBOX when that delivery fails, so no notice is lost silently _(dovecot)_ [81cf778](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81cf778c517eba96d337ddc58f58eb4e4c61afb4) (16-09-2026)
- LMTP delivery no longer adds a Received header for the internal postfix to dovecot hop, which exposed the docker IP and the container id, and dovecot names itself after `MAIL_HOSTNAME` _(dovecot)_ [c134539](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c13453900692a8fce16539de88eed6e4c3ed001f) (16-09-2026)
- Authenticated submission on 465 and 587 goes through its own cleanup that drops the ESMTPSA Received header, so a recipient no longer sees the sender's private IP, home IP and provider _(postfix)_ [bd7bfd0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bd7bfd067b2bf9b5c4187c8d42aaea20fb832544) (16-09-2026)
- The entrypoint gives the queue directories the owners, groups and modes postfix-files declares, instead of a recursive chown that took pid away from root and public and maildrop away from postdrop at every start _(postfix)_ [5b6f86b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5b6f86bc2ca9f610c14fd9596477eb7fd1f39702) (16-09-2026)
- The postfix main.cf no longer sets `smtpd_use_tls`, a deprecated parameter that `smtpd_tls_security_level` already overrides _(postfix)_ [e3f467d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e3f467dd1e70bfdaa4a90d80e1c7dd46a8bf8640) (16-09-2026)
- The API token middleware binds to the named wildcard `{*path}`, the bare `*` made Nest warn about an unsupported `/api/*` route at every boot _(api)_ [b4b134f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b4b134fc43ba2859fa755c512b7e39f40b44f037) (16-09-2026)
- The image moves to Alpine 3.24 and ClamAV 1.4.6, the 1.2.2 of Alpine 3.20 is reported outdated and heads for the end of signature updates _(clamav)_ [9582d79](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9582d79871b1bbcbc9ea7b197b432e28cb278702) (16-09-2026)
- The collapsed sidebar footer narrows its padding so the account avatar is no longer cropped _(ui)_ [b700194](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b7001941fd45a30b13d4741519c4de92b73015d6) (16-09-2026)

## [2.0.0-rc.8] - 2026-09-15

### Added

- An unbound container resolves DNS for rspamd, postfix, opendmarc and manager-api, so blocklists and DKIM checks stop depending on the host resolver _(docker)_ [9b76d97](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9b76d974e9e28eb688a38fbf58ce42e472487b26) (15-09-2026)

### Fixed

- The manager-ui image build gives Node a 4 GB heap, the default 2 GB dies on the Nitro server step on a small host _(docker)_ [54b1eb2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/54b1eb27725a320a2861b4d8997d6b915fddccc2) (13-09-2026)
- The Rspamd chart draws greylist, add header and reject only, the lifetime learned counter no longer flattens the three verdict curves _(supervision)_ [b913cd9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b913cd9eb9e80aee3910bce287d6b89bec69ab35) (14-09-2026)
- install.sh sets vm.overcommit*memory=1 on the host and persists it in sysctl.d, the setting redis needs for its background saves *(install)\_ [08c11b1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/08c11b151417389bbf941f96ad30eb4643cc48d5) (15-09-2026)
- phpmyadmin moves to the 5.2.2 image, the 5.2.1 one ships gd and zip without their libraries and warns at every request _(docker)_ [8588311](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/858831121a92f8609758de76754e296f848e68bb) (15-09-2026)

## [2.0.0-rc.7] - 2026-09-13

### Added

- The name the manager shows comes from MANAGER*`APP_NAME` in the .env, asked at installation and capped at 24 characters *(config)\_ [39f24f1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/39f24f1aac41329803b907244d7abe82149b4277) (13-09-2026)

## [2.0.0-rc.6] - 2026-09-11

### Changed

- Merge tag '1.1.8' into develop, the 1.x Dockerfile stays deleted and the 1.1.8 entry lives in CHANGELOG.V1.md [2d8d111](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2d8d11172ba14d9de6d95e6ea55d58cb2e2e2124) (11-09-2026)

### Fixed

- The 1.x image pins apt to a frozen Debian snapshot after bullseye end of LTS _(docker)_ [901c574](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/901c5747a7534303876300b41f9463bc7b31cd3f) (11-09-2026)

## [2.0.0-rc.5] - 2026-09-08

### Added

- Known addresses and operators decide an unusual sign-in _(auth)_ [bdfa81e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bdfa81ee6997583137ad00bd9cde71f762f71c61) (07-09-2026)

## [2.0.0-rc.4] - 2026-09-06

### Added

- Every tag of the running line can be read on /about _(ui)_ [6e8cbc9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6e8cbc9e1a3f3bb07ac642d56fc5ab8342da1d18) (06-09-2026)
- The release and the changelog of the running tag are two tabs on /about _(ui)_ [cba91bd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cba91bd8bc5cef622a3d1ca26a4eb7c007bf5812) (06-09-2026)

### Changed

- The tabs, the tag select and the VERSION fix are the 2.0.0-rc.4 release _(changelog)_ [acb6142](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/acb6142f912750a79ae76b0f2d5a0a72c9720fb5) (06-09-2026)
- Rebuild from semver _(changelog)_ [7dad67f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7dad67f3147e195ef85182482fdbe13449a89aad) (06-09-2026)

### Fixed

- Manager-api makes its VERSION file itself at every start _(docker)_ [e1dd530](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e1dd530313de3605288854d7785ae04a8b2fea67) (06-09-2026)

## [2.0.0-rc.3] - 2026-09-06

### Added

- A sign-in from far away has to prove itself _(auth)_ [770a791](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/770a791bc1538f09a65290890690852ee33edaf7) (06-09-2026)
- The release the server runs, in the sidebar and on its own page _(ui)_ [b41edd2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b41edd23b20bf56c80c80b57ab037106318bc949) (05-09-2026)
- The sidebar header carries the favicon's beaver _(ui)_ [d1563a2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d1563a2409121f4919a88a957734164c4154751f) (05-09-2026)
- The two mail services charted under the machine _(supervision)_ [c7ab804](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c7ab804776354c9e1bd274ccc46acdf6be0aa9ee) (04-09-2026)
- A sound for every notification that arrives _(notifications)_ [72dd04a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/72dd04afee674abd957c7a750a54eb5f59141e34) (04-09-2026)
- An activity log on every account _(activity)_ [6c419ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6c419cafa6b3e68bf03669d51b59c86df50a3b07) (04-09-2026)
- Two-factor authentication with an authenticator app _(auth)_ [6cda410](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6cda4106b815eef09570c6732c04ae3b9bcf59aa) (04-09-2026)
- A new grant starts at zero, not at five _(delegations)_ [3d7d28b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3d7d28bbb82e2cdf5b459d036c0262c301411c9a) (04-09-2026)
- A search can be narrowed to one column, on every list _(ui)_ [12bd8f6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/12bd8f68b913bc85d64fb0c4b0e566976beebd26) (04-09-2026)
- The Naskot beaver replaces the generic envelope as the product's mark _(ui)_ [acf0a34](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/acf0a34009c477b9f42e122b6bdc393926bc8863) (03-09-2026)
- An owned mailbox saves itself, without a button _(myspace)_ [4a3d925](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4a3d9255d04e6da56eb3c51380717b7859847326) (03-09-2026)
- An open invitation is taken with an external provider too _(invite)_ [2732ced](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2732cedd312832816f695cfc161cd56e21a1ace2) (01-09-2026)
- Every way in is a Passport provider, configured from the interface _(auth)_ [9e6ef15](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9e6ef1574d3c30fa0619c0186c652bb366d50d57) (01-09-2026)
- The new password fields carry an eye button that reveals what is typed _(ui)_ [5f7b9b3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5f7b9b396ac23189292e3932f2b42ae727680b83) (01-09-2026)
- The login screen names the release it is running, and opens it on GitHub _(ui)_ [d09e130](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d09e130398886c7fc432b4a37d5939eb4484175b) (31-08-2026)

### Changed

- The sign-in from far away and the rest of the week are the 2.0.0-rc.3 release _(changelog)_ [4f99c0b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4f99c0b009ae8c4a5018a46be13604bdd8e68baa) (06-09-2026)
- The sign-in from far away, and the question that answers it _(auth)_ [5ff8ec3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5ff8ec32350f088c4578aa84fea80b74b051cc2d) (06-09-2026)
- The breadcrumb starts at the page's own section, not at Accueil _(ui)_ [4f15174](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4f151748752e3b2a1f0c9bef0b4023888b391895) (03-09-2026)
- The breadcrumb is the page's title, in the header and in the tab _(ui)_ [4f2966a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4f2966abcb022c6d93eac7bcebf2dd22b3d5bb14) (03-09-2026)
- Cover the Passport layer _(auth)_ [2ff5eb8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2ff5eb8e46eb2f4ce37212eb0108d6adbf7b26cb) (01-09-2026)
- The permission guard comes from npm, instead of a tarball carried in the repository _(manager-api)_ [612c169](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/612c1692c3f07706725d5427fad2e37c3a7939ef) (31-08-2026)
- Reopen an Unreleased section after the 2.0.0-rc.2 cut _(changelog)_ [8eb470b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8eb470b2ed9cff48a39764b1fd71b683deb4e757) (31-08-2026)

### Removed

- The second factor removed from the list _(accounts)_ [2ff507a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2ff507a3055ca06aa9e598e5192762459ed85ed8) (05-09-2026)

### Fixed

- Every size reads in the language of the interface, from one formatter _(ui)_ [57e64f0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/57e64f0a0b709b86bd44c7be98b7f75b8fb4ecbe) (05-09-2026)
- A new key reloads opendkim instead of stopping it _(opendkim)_ [2728ab7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2728ab7b3ac3d232d25e865bc585002be415cf82) (05-09-2026)
- The bell follows the click, not the websocket _(notifications)_ [c3ca0c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c3ca0c36e8c8b691567d64e5eadc27aa2203db98) (04-09-2026)
- The message editor opens on three lines, not one _(tickets)_ [47d55c4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/47d55c4693078fdc93b73e8479d54bbcc9f01bfb) (04-09-2026)
- Naming a mailbox or an alias is one obligation, not two _(tickets)_ [94cf10d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/94cf10db577e89f466a2d011a56b60f82ffa1b1e) (04-09-2026)
- A quota reads 100 MB, never its byte count _(ui)_ [664c889](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/664c8890ac9f03931db6e7ee73996c2267e90e90) (03-09-2026)
- A listed account shows its picture, not only its initials _(accounts)_ [78b62a6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/78b62a68ff3e9218c1df6f75ec7775d5e71de367) (02-09-2026)
- Flags are SVG icons, so Windows shows them instead of two letters _(ui)_ [6859519](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6859519279991e8495fe236fdece99a49d2c8add) (02-09-2026)
- The image builds again, now that nothing copies the deleted libs directory _(manager-api)_ [c99b491](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c99b491238f68fd82bcf46662c0e137c9bf05645) (31-08-2026)

## [2.0.0-rc.2] - 2026-08-31

### Changed

- The two postfix fixes are the 2.0.0-rc.2 release _(changelog)_ [6d9a5b8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6d9a5b85e0907ec9fd1770d07959794ae6e0ca5d) (31-08-2026)
- Rebuild _(changelog)_ [8c1efec](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8c1efec9f0c354816484919784d6785a95734e60) (31-08-2026)

### Fixed

- The SPF policy daemon is spawned from the path its package actually installs _(postfix)_ [fd5d1bb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fd5d1bb209b74c633871304e0165270f08fce477) (31-08-2026)
- A mail addressed to an alias is no longer refused before the alias has been read _(postfix)_ [8b2f803](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8b2f803ac16d0b3c68186ea69a0de7cf2e3e9beb) (31-08-2026)

## [2.0.0-rc.1] - 2026-08-31

### Added

- The recipient and alias lists name the account behind each address, and link to it _(domains)_ [0a63972](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0a6397256e38c578433baef1fafa93dc772fa9e8) (31-08-2026)
- The default group may answer a ticket it did not open _(groups)_ [d8b48f2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d8b48f280b7a4f98b6528cd4c5599e729725495d) (31-08-2026)
- A fresh install lands on a seeded default group instead of an empty ACL _(groups)_ [c9966c0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c9966c0d489140daebe9df11bb28cc7491f166a9) (31-08-2026)
- A ticket names the mailboxes and aliases it is about, mandatory unless root says otherwise _(tickets)_ [df89d98](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/df89d9879a303782cb0dec15795f18ff12e8d6d4) (31-08-2026)
- The account changes its own password, current one required _(profile)_ [5b45cb2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5b45cb22543fb29b3a0af0a3f717808cc820df06) (30-08-2026)
- A key may be narrower than the account that owns it _(api-tokens)_ [c99c0c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c99c0c3e48d1c3a48c1a4bbf99cc373072adc547) (29-08-2026)
- Running the checks again asks first, ten clicks _(deliverability)_ [2ec3574](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2ec3574828fc535d0c4971b6b2370a79f5276325) (29-08-2026)
- The report is kept, and only the button replaces it _(deliverability)_ [06b91b7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/06b91b74133a4f578adb402ae15c379f8018e01c) (29-08-2026)
- A per-domain diagnostic page and the guide behind it _(deliverability)_ [4c1ffad](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4c1ffad65397748d15c5a6a8dfeabb117dd31b62) (28-08-2026)
- The bell gains a page behind it _(notifications)_ [bc643d9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bc643d923b05c873985ccb19d712afa2e9d4f577) (28-08-2026)
- Access trail, readable keys and guarded actions _(api-tokens)_ [715417b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/715417ba06a42edc633359c7bddb034e69561e47) (25-08-2026)
- A foothold on a domain opens its support desk _(tickets)_ [3db3835](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3db383504862738b3e775e43816425fe9cb16fd2) (25-08-2026)
- The sidebar folds into two exclusive panels when a domain is selected _(ui)_ [bd5ebdd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bd5ebdd0382d6796404942a8a26318b063cc40aa) (25-08-2026)
- Per-domain delegated self-service with grants, invitations and open links _(delegations)_ [ad8771c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ad8771c93e99406f78a508dd1f352892758891d3) (25-08-2026)
- Nothing is selectable but what exists to be copied _(ui)_ [4bd34b8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4bd34b8dfab0e526b68b23c6ce441a53292e4308) (07-08-2026)
- One component carries every list and decides table or blocks on its own _(ui)_ [a40fa5e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a40fa5eb13188af71bd201d01d6ff349212de2b0) (06-08-2026)
- Switch the mode from the bench's own header _(theme)_ [3c2920e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3c2920e4aa68acac6043cd187fd254817282bf6b) (05-08-2026)
- Warn when a machine figure goes red _(supervision)_ [abeb5aa](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/abeb5aa69a540b16182ad9fda22ed5240a351e19) (05-08-2026)
- Fold the administration sidebar's surplus into three sections _(ui)_ [80d1c06](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/80d1c068d8db93658f70142904aa60df573c8828) (05-08-2026)
- Hold the four machine curves where they stand _(supervision)_ [ceb375a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ceb375a6a967f7e7419d06ad3eeb417e7d01b68a) (05-08-2026)
- Store the interface colours, serve them, and let both layers be edited _(theme)_ [92e76f9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/92e76f92e72867e0d2c66770ed26bb58e62605dd) (05-08-2026)
- A bench for the whole theme, applied to the running page _(preferences)_ [b104055](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b104055792ca385c5b9165254077c6f56b986e6b) (05-08-2026)
- Make the interface's primary colour green _(ui)_ [bac1ba1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bac1ba139b4cf6caf62a006c023c503839a7aaee) (05-08-2026)
- Write each counter tile in the colour of its own slice _(rspamd)_ [4f50c34](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4f50c34e27279d9ec9a25df7f5a5421efe0a65e0) (05-08-2026)
- Walk the live plot instead of jumping a step a second _(supervision)_ [246e4a6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/246e4a607cd220c0afa876ea1c74a57ad09ecbf8) (04-08-2026)
- The machine's own figures, live and recorded _(supervision)_ [386a039](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/386a039dc94af9ee1a0d40e3d26db90d084aaf56) (04-08-2026)
- Manage and delete owned mailboxes and aliases _(my-space)_ [3270e23](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3270e23c1d88665ec4c8451caeb070be3ddf48ff) (04-08-2026)
- Personal space at /me and the admin surface under /admin/\*\* _(admin)_ [8826bb8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8826bb8bbd8fcd3d02c8e986dd30d2c05bbdc072) (27-07-2026)
- Save the interface language to the account profile _(i18n)_ [e32f796](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e32f7960cd1aecdb619ee00b16562be3ee71795e) (26-07-2026)
- Reset a mailbox password from the edit page _(recipients)_ [26da99f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/26da99f5a54a26107fb557ce0434d58d258650a8) (26-07-2026)
- Assign recipients and aliases to accounts _(ownership)_ [ccaca9b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ccaca9b3dd0be9106116351450085a5014f89c53) (26-07-2026)
- Edit a recent message in the shared rich editor _(tickets)_ [ee8e066](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ee8e0669b29347ac06c2147d86177992599a2305) (26-07-2026)
- Delete an account instead of disabling it, with SET NULL foreign keys _(accounts)_ [9bbe17d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9bbe17d83b061f2d8dcb887a47bdf870cf10f8bb) (26-07-2026)
- General interface address with IANA TLD validation _(config)_ [5e370b4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5e370b42dff3744b3edcf54d43dcc33710531a9d) (26-07-2026)
- Email cadence rubric stored in the database _(config)_ [df81cdf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/df81cdf9c1c15e47994174d3eedd7e88e1d58207) (26-07-2026)
- Root-only mail provider rubric with code verification _(config)_ [9c8738f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9c8738fc00bd3bd4ba0f5af474d389c60963d488) (26-07-2026)
- Offline-summary email with a presence timestamp lock _(notifications)_ [4024b86](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4024b8617a9814337f8a570d0fb79e543effec25) (26-07-2026)
- Per-recipient spool and pending-notifications template _(mailer)_ [6a18926](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6a18926e8648fa622763ab5b85efb1cfe2bd154a) (26-07-2026)
- Store presence as a fact, not a guess from sessions _(realtime)_ [dbd7b87](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dbd7b8729d2abc88b2f146bf8fb34ced0b36ae25) (23-07-2026)
- Live conversation, read receipts, typing and presence _(support)_ [47bde40](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/47bde40cda59d5dec2fe20a2b5958dee741cdea2) (22-07-2026)
- Add support tickets with a realtime notification system _(support)_ [3ea8231](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3ea82316df0263d94725bfb9a646e2b65160f112) (22-07-2026)
- Stream every dashboard and domain figure over the websocket _(realtime)_ [be3dab4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/be3dab402375badbb1f2a1e64893cc88bb9a8a3d) (20-07-2026)
- Push server data to the UI over a dedicated websocket _(realtime)_ [3729de8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3729de845bb25d1fdbc7f9a67992883782efcda0) (20-07-2026)
- Add a per-domain group permissions card to the email invitation page _(ui)_ [8376640](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8376640e8e59743a2a29a387eb5d0cad4f2204a2) (15-07-2026)
- Make account*invitations.`invited_by` a FK with ON DELETE SET NULL *(api)\_ [d06be5e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d06be5eef56f138dced6547ed1b85339223cd6cb) (15-07-2026)
- Redesign the invitation acceptance page _(ui)_ [dfd3e9f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dfd3e9fd7db8518a2d2801f11bc1ce34eb0c8186) (15-07-2026)
- Replace the invite modal with dedicated create pages _(ui)_ [23cdf28](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/23cdf28bf2b1cfe4ed48ee0c8d05dea7a2b31add) (15-07-2026)
- Add i18n for the reworked invitation flow and domain-owner section _(ui)_ [1ae5253](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1ae5253dd8396372894d45658e87f6e002f7a6a4) (15-07-2026)
- Rework account invitations (mandatory domain, postmaster sender, multi-group, real base URL, owner designation) _(api)_ [1763bbd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1763bbdc8720c24b5420a9000be675f3de5b4473) (15-07-2026)
- Add the accounts:set-domain-owner action to the permission catalog _(api)_ [cd23264](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cd23264e801511284985df61e327211a076ecb2e) (15-07-2026)
- Add group*ids and `owner_domain_id` columns to account invitations *(api)\_ [ba9fc9b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ba9fc9be493a953a31625df851870bacea86ee85) (15-07-2026)
- Pause the header auto-refresh while editing a form field _(ui)_ [6895c59](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6895c591ce93c52026e46c85dc4e87251b49a561) (14-07-2026)
- Purge session history button with confirmation on the expired page _(ui)_ [22ec2c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/22ec2c3e9750bcc726ec102b3fca38f293f77225) (14-07-2026)
- Purge an account's session history behind a new ACL action _(api)_ [72102ed](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/72102ed50cef1193f548add6c65af9ab44ff5533) (14-07-2026)
- Show last-seen on active and expired sessions _(ui)_ [e247e5d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e247e5dd6740731db425ff59531d167a3f325919) (14-07-2026)
- Per-bucket last-seen (active vs expired) in the sessions overview _(api)_ [1e10635](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1e10635af1fc19e34ad051814a27db1e11ecf86d) (14-07-2026)
- Admin session management grouped by account, with dedicated pages _(ui)_ [fd441fa](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fd441fa15173d491a7a0c65da52002d703e4295a) (14-07-2026)
- Admin per-account session viewing and revocation with ACL _(api)_ [50eef8d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/50eef8debd1c2b3d8ff407a4312cdfadefd115fe) (14-07-2026)
- Refresh visible data periodically while the tab is focused _(ui)_ [f0b6314](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f0b6314e3a8df09289ab77bc0665f7f5a3d0f35e) (14-07-2026)
- Show which sessions are online now, refreshed on window focus _(manager)_ [90d34bd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/90d34bdd85ea80420a880e736e559094cd9087eb) (14-07-2026)
- Session management with immediate revocation, plus locale and error-page fixes _(manager)_ [bfd78ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bfd78ca78922bbf498264f7b4dbd2e7091cc9309) (13-07-2026)
- Account and profile overviews, sessions and language selector _(manager)_ [310bb11](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/310bb1196c9233e6392cf795c31116855d9e4aa4) (13-07-2026)
- Per-recipient Bayes learning card on the domain page _(rspamd)_ [fe503d0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fe503d056bc97018476b848aaa187461ae910c8a) (13-07-2026)
- Login by email, full profile page, UUser sidebar, email displays _(ui)_ [463d5e3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/463d5e352d732b5f794996a6163960f630490a5e) (12-07-2026)
- Email as account identity, separate profile table, geocoding _(api)_ [4aa6888](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4aa68883db34c3742298606beb6dcaeca1a2c73e) (12-07-2026)
- Green member check next to group names in the groups list _(ui)_ [afce7b6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/afce7b6ad5b657df833af26739d5a644785e65c8) (12-07-2026)
- Account preferences page in the personal menu _(ui)_ [3f7ebb2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3f7ebb265dd3bfc51a532ec0203f235d56fde439) (12-07-2026)
- Restore the last protected route on re-login _(ui)_ [8cb7278](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8cb727806520b64f4d8eb78b8d5fcdae3602c5c3) (12-07-2026)
- Paginated searchable group members and async multi-select member picker _(ui)_ [cefd7b2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cefd7b2eab409ff9e3fe6f98ba445adff32c42ab) (12-07-2026)
- Paginated searchable group members, non-member typeahead, nonMemberCount, bulk add _(api)_ [94ffd97](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/94ffd979fa252fe7d69fd2de2ac6630711be5f43) (12-07-2026)
- Profile group and effective permission modals _(ui)_ [5bc0317](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5bc0317cccad72e3779e11ee1b9e4c5c61770512) (12-07-2026)
- Self-scoped group-permissions endpoint and server-resolved domain names _(api)_ [19af48c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/19af48c5d96b51c608d2df46167b047d19b8b5f4) (12-07-2026)
- Root-only invisible-group checkbox on the group settings form _(ui)_ [87bba43](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/87bba435f1b046dc9bdd8e6a2899c02f0116a9a2) (12-07-2026)
- Invisible groups, fully hidden from every non-root account _(api)_ [60477b3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/60477b3b9ed06ff56886acd1f4ac4f6f918133b7) (12-07-2026)
- Root-only protected-group checkbox and a padlock on protected groups _(ui)_ [1d628f5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1d628f553b0acbe87a1fba11d481947a01e28476) (11-07-2026)
- Protected groups cannot be deleted by anyone, root included _(api)_ [9059699](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/905969928156f8961bfe8d12066829a1a95ccee8) (11-07-2026)
- Show only permissions the actor holds in the group grid, revert on a rejected save _(ui)_ [1324ff8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1324ff8b687535ab65e99eef71aba3c79f1bb830) (11-07-2026)
- Anti-escalation on group grant, membership, deletion and edit paths _(api)_ [93ca50b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/93ca50ba2a51ad82676872ae6b2dcc17cbfb6f7d) (11-07-2026)
- Named per-resource ACL actions and the domain*`owner_elevated` carve-out *(api,ui)\_ [f94b333](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f94b33302198810e18d1de4149b40423b84e44cf) (10-07-2026)
- Make domain and recipient identity immutable, erase mail on delete _(api)_ [4a654bd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4a654bd8abcabc7a32d338b2b10f2a2625cd3fdc) (10-07-2026)
- Show quota and occupancy on the quotas page _(ui)_ [076346b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/076346b2b16b434d862aba5510f5e6b5279c5df0) (09-07-2026)
- Move the create forms onto their own pages, add an alias edit page _(ui)_ [cdeac49](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cdeac495b09a9a491e01f78be379d1123c193680) (09-07-2026)
- Translate API errors, format dates, share the occupancy helpers _(ui)_ [c089ada](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c089ada3e79530cd12338ce4053ddf2d3456598e) (09-07-2026)
- Join the reserved quota into the quotas snapshot _(api)_ [9a5a2f5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9a5a2f5b2c066ffc834b96c87f2c0ddb3550d0b8) (09-07-2026)
- Let an alias be renamed within its own domain _(api)_ [4b9e334](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4b9e334c3c276995c2bfc5f92a0215a28c882410) (09-07-2026)
- Reply with stable error codes and their interpolation params _(api)_ [4442ac8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4442ac82a886c5f72f1a452e2255724d5be4edb3) (09-07-2026)
- Bound recipient quotas by domain headroom and current usage _(api,ui)_ [9ac69bb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9ac69bb7c5b47e526bdbfa8bc7a1683ad740ad36) (09-07-2026)
- Switch account and group ids to application-generated uuids _(api,ui)_ [94911a6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/94911a69687efe429b70676f8d1243f81df0973a) (09-07-2026)
- Gate the domain admin modal on superadmin access or root _(ui)_ [81423e1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81423e139e953cbe7fdbe2852ed4ad71dbe47c2f) (09-07-2026)
- Gate the admin domain routes on the superadmin resource _(api)_ [e645af0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e645af0376aecaf4e4eeaf3cedaa8a9c98de669e) (09-07-2026)
- Superadmin resource label in the group permissions grid _(ui)_ [819c16f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/819c16fef9b46f299e323dd4a3f2b476bdbec514) (09-07-2026)
- Superadmin global resource cascades full CRUD on check _(api)_ [b14d4ab](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b14d4ab0867e009d76d3077642bd416b995c0309) (09-07-2026)
- Recipient quota consumption with sortable usage and quota-only edit modal _(api,ui)_ [f4519f0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f4519f0f3771adaf7160133384e0faa3c276191a) (08-07-2026)
- Harden domain admin ACL and add per-domain occupancy display _(api,ui)_ [a1529f2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a1529f21b70c7b1d47cdb0d817f5082ff4c1f5e5) (08-07-2026)
- Bayesian stats table + full stat tile row on Rspamd pages _(api,ui)_ [752f926](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/752f926f50361f2c401a9ba5a73855b5d629445f) (08-07-2026)
- Editable Rspamd action score thresholds with reset to defaults _(api,ui)_ [e983a28](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e983a282254970af30afb43fe7329cf80209c82f) (08-07-2026)
- DKIM DNS-match status indicators + dkim-check endpoint _(api,ui)_ [53dbda6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/53dbda6be02db83613788fb95c38dc7fc957335e) (08-07-2026)
- Dedicated per-domain Rspamd page, twin of the global admin one _(ui)_ [b4fbdab](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b4fbdabd43a62d1703b92eef67eb99ecfb609702) (08-07-2026)
- Rename the domain-scoped "spamd" ACL resource to "rspamd" _(api,ui)_ [f08b1a8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f08b1a883f933d7526e1f396a946cb099d53ad24) (08-07-2026)
- ConfirmModal click-to-confirm mode, default over the countdown timer _(ui)_ [1cd6b09](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1cd6b0945684d3baaab092fec105cce12a2148c8) (08-07-2026)
- Activate/deactivate a domain and redesign its Administration page as an accordion _(api,ui)_ [eb6a793](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/eb6a79380349f0eb7778b880eeecb495799fdcec) (08-07-2026)
- Split group detail page into dedicated routes for info, owner, members, and permissions _(ui)_ [6e81d39](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6e81d39baa29b1bb1772abec8bde8d907cd161e3) (08-07-2026)
- Extend the dependsOn permission gate to global resources _(api,ui)_ [f02a360](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f02a3608d07e070d2ee45e6b04db73a8c36c0006) (08-07-2026)
- Non-destructive confirm modal variant; collapse DKIM keys by default _(ui)_ [63a2e70](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/63a2e707b542055805b1f2cd5c3100395bdde1bc) (08-07-2026)
- Expose the group permission catalog via a real API endpoint _(api,ui)_ [c01b912](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c01b912405f7cc713d6094166d955fde7d23c354) (08-07-2026)
- Dedicated Administration page for DKIM management + domain ownership transfer _(api,ui)_ [858b7d2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/858b7d27f62d02cf3cdc2752026144749c9454d0) (08-07-2026)
- Sort by any listed column on every table, not just the one chronological dimension _(api,ui)_ [12c1305](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/12c1305f85253c41a50561d9af71ca33b35a5ecc) (08-07-2026)
- Show each table's total row count next to its pagination _(ui)_ [82e68c8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/82e68c8ae44c49bfa487102c06197a9a4fe2df45) (07-07-2026)
- Add skeleton loaders for every page's initial data fetch _(ui)_ [caba463](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/caba463c57748258c57d1d4b0a1af4b660a4099b) (07-07-2026)
- Server-side pagination, search and sort on every list _(api,ui)_ [7219671](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/721967178953c836b71bcfef6e7abb215eaa8f97) (06-07-2026)
- Add a Home breadcrumb entry on every page _(ui)_ [c1e5de5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c1e5de5eb24397b51a2d3a4817f33155089262ad) (06-07-2026)
- Add dedicated account edit and group-management pages _(ui)_ [2440bd2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2440bd2c3d3aac3ef20b8c3d41766dbad693fa43) (06-07-2026)
- Add account detail get/update endpoints _(api)_ [8888453](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8888453a9351dfa27a2b6852a2d220471d838241) (06-07-2026)
- Support multiple groups per account (many-to-many) _(api,ui)_ [02bcceb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/02bcceb2ccffd5b778d974dd271771a2e4280cc5) (06-07-2026)
- Group-based ACL system with domain ownership and anti-lockout _(api,ui)_ [316251a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/316251ad0f75d93dd353a1cc52658fbfba289139) (05-07-2026)
- Enforce minimum quotas and lock down postmaster@ _(api,ui)_ [287717e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/287717e7db9eaf004e024d03a6c38a65f6af434e) (04-07-2026)
- Add core composables for nav, groups, permissions, autosave and session _(ui)_ [e85b989](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e85b989fe7df0cdeb5db821959b322335b152f84) (03-07-2026)
- Reveal modal clipboard guard and auto-delete token on dismiss without confirm _(ui)_ [2660ae0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2660ae0fe8d51810ec0caf1f595d9805380270a2) (02-07-2026)
- API token management page with CRUD, regenerate and optimistic state updates _(ui)_ [ed6b828](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ed6b8289acff6f31f98c7afe3321461e8d1b1b81) (02-07-2026)
- Dual JWT + API token auth with X-Api-Key header sms*clientId.secret and full CRUD *(api)\_ [9e586f7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9e586f7ffb118588a5d3a25cc781300d065e2aef) (02-07-2026)
- Domains spamd sub-module with per-domain history and stats routes, fix DKIM generate button _(api)_ [f0e214c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f0e214ce455ffa0446d7cbbc417c6ca5212d6404) (01-07-2026)
- DKIM confirm dialogs and collapse-aware generate button _(ui)_ [708ffb0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/708ffb08802e9fdc65378e5d9994432901ccd76b) (01-07-2026)
- Account domain ACL and invitation management _(api)_ [6c20435](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6c20435372022d25e8e1306b64917763d4e9b1cd) (01-07-2026)
- Refresh-token rotation and profile update endpoint _(api)_ [9c65354](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9c653547ce6603802dfe560434b23cd687fbdbff) (01-07-2026)
- Add OpenAPI decorators to all endpoints _(api)_ [db4f8dd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/db4f8dd4b46689d9d7f614ad98ae1ea34b11ba40) (01-07-2026)
- Per-domain dashboard, auto-refresh, DKIM collapsible, Rspamd/Postfix cards, Swagger proxy fix _(ui)_ [9acec61](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9acec61ddc21c34606ee0fb0e1247e7a0dc8e20c) (01-07-2026)
- Rspamd and Postfix queue stats proxy endpoints with JWT auth _(api)_ [4acd172](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4acd1720486fda94eaf3b6e7da04209df2a11c00) (01-07-2026)
- Add breadcrumb on static pages (dashboard, sieve, accounts, profile) _(ui)_ [aff7891](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aff7891d14df21997ed2ac9fbbeca7204c2944fb) (01-07-2026)
- Per-domain FQDN routes, domain guard middleware and domain-scoped recipients/aliases/quotas _(ui)_ [483ad9a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/483ad9aba908d9cbcd485c6162392ad32af30836) (01-07-2026)
- Domain-centric sidebar layout with per-domain nav and login redirect to dashboard _(ui)_ [8c18c61](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8c18c612d00f34009993607a8769c8bd89bf8304) (01-07-2026)
- Add breadcrumb composable and BreadcrumbProvider wrapper component _(ui)_ [bfa555e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bfa555e21170458e52feeb54c6d980affd2fe5d4) (01-07-2026)
- Add domain Pinia store with localStorage persistence _(ui)_ [ae05e94](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ae05e94ffb15c75970176bae7b551124b6ec28f8) (01-07-2026)
- Migrate charts to vue-chartjs, add Husky pre-commit/pre-push hooks _(ui)_ [b6617e0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b6617e08b7e7273b67a56b49e17158a3b476b9d7) (01-07-2026)
- Dedicated dev overlay with hot-reload for manager-api and manager-ui _(dev)_ [61f8759](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/61f87593e8c24d645605dae55a518920a73d6c5b) (01-07-2026)
- Reusable ConfirmModal with 10s countdown before deletion _(ui)_ [9b1605a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9b1605a8898dcfc6f51360ede85422db9e915114) (01-07-2026)
- Responsive card layout for all tables on mobile/tablet _(ui)_ [b804a63](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b804a637e5f14d245f13c409e401c656ed745c1b) (30-06-2026)
- Manager ACL with root-only invite flow and per-domain access control _(accounts)_ [ebc7b43](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ebc7b437cfa3e0be4bd0eb0ba987c6c0d3c46af8) (30-06-2026)
- Mail volume capacity gauge + i18n FR/EN with typed contract _(manager-ui,manager-api)_ [a6a556c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a6a556c53eb7a829cd92e64041318b30bf9f5661) (30-06-2026)
- V2 dashboard layout + account profile (email, name, avatar) _(ui,api)_ [093f07e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/093f07e47fd888ddd7367431e156661627f5739d) (30-06-2026)
- Persist dkim*keys + resumable install.sh *(install,dkim)\_ [911c2a0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/911c2a09e3470b810cb23aa7411accda278aa7c4) (30-06-2026)
- GET /api/v1/health returns a real cpu/mem/redis/db/mail snapshot _(health)_ [85707bd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/85707bdf0a0845fc7c9919d97d0ed4dd29994c66) (30-06-2026)
- Consume /api/v1, swagger moved to /api/doc _(ui)_ [b52007d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b52007def21a49cfb998af80a6f1b1b3eb8fbd9c) (29-06-2026)
- URI versioning /api/v1 + jwt auth in core/auth/jwt _(manager-api)_ [98412c5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/98412c5ed64fc7524085d33d070d7fe4a3512b90) (29-06-2026)
- Typeorm migrations split by business domain + db:\* scripts _(db)_ [ffc1b00](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ffc1b0026462d3f9504f7a170a0f473123a5ce9f) (29-06-2026)
- Rename date*creation -> `created_at` + cover blacklist with a test *(sieve)\_ [64bd249](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/64bd249f30ee843f4c95823421a1ce3c9b4484cd) (29-06-2026)
- Snake*case tables, `user_start_date`/user_end_date activity window, `dkim_keys` table *(mail)\_ [430db30](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/430db3094df429f5fe9bd308b5724eb11506ec6f) (29-06-2026)
- Managesieve-visible per-sender auto-routing with system-folder-aware undo _(autorouter)_ [57e99ae](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/57e99aea113ebe3c10fbf98cb9b91005e63ce2b0) (28-06-2026)
- Unified ATTACHMENT*`MAX_SIZE_MB` knob (default 25, Gmail parity) *(attachments)\_ [55b2aae](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/55b2aaeaee0f4b5def47ce2e5adf86afb4e68065) (28-06-2026)
- Enable markasjunk plugin for one-click spam toolbar button _(roundcube)_ [eeac8d0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/eeac8d00316c699dab3adb8e01a92534fdf6874d) (28-06-2026)
- Sa-learn-pipe orchestrator + per-concern hooks + postmaster one-shot _(dovecot)_ [648ed07](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/648ed072d63f38cb01d6fb0af0a8abd83b48d78e) (28-06-2026)
- Imap*sieve + learn-spam/ham sieves with Trash exemption *(dovecot)\_ [107e1ab](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/107e1abc9f195a8eb6cb3b2b511da9df6a38198d) (28-06-2026)
- USER*BLOCKLIST + `GLOBAL_BLOCKLIST` + `RECIPIENT_RECORDER` lua rules *(rspamd)\_ [c6495f3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c6495f32e76c02ccd0ceaac2128ae9d593e917d0) (28-06-2026)
- Explicit action thresholds, sieve-aligned spam header, greylist off _(rspamd)_ [e7df641](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e7df6411b0cbc9e85b7d185090a930b28e3c0837) (28-06-2026)
- Always-on ClamAV antivirus with reject action _(rspamd)_ [90fb65f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/90fb65f4a1b8a99768e02965813bbff42548a09d) (28-06-2026)
- Per-user bayes classifier wired to Redis selector _(rspamd)_ [7cb9b4e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7cb9b4e9d6232bbc107825551f6a7e5b41852496) (28-06-2026)
- Install certbot deploy hook that restarts dovecot+postfix on cert renewal _(install)_ [d27d31b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d27d31bfd0f4d1edebd99d66157524d2b2f63294) (27-06-2026)
- Manage keys through an opendkim Python sidecar consumed by manager-api and install.sh _(dkim)_ [d7f63e0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d7f63e01feeaa924779a27024bbcfa8b9c0e278b) (27-06-2026)
- Accept short language aliases (fr, FR, en, ...) for Roundcube locale prompt _(install)_ [e714b9f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e714b9fd773d7e00f33866316f5a248f501aa83e) (27-06-2026)
- Configurable default language via ROUNDCUBE*LANGUAGE *(roundcube)\_ [152764a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/152764a76a68ae6507b0d7358e6715ddfaff4140) (27-06-2026)
- One-shot interactive bootstrap with regex-validated prompts _(install)_ [2e3e86a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2e3e86ac8ef094c00328117f2adcb12c4db001c3) (27-06-2026)
- Install.sh secret generation and service.sh compose wrapper _(ops)_ [30bf111](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/30bf1114a27b623b796bb039418b39b6db065063) (27-06-2026)
- Nuxt UI v4 admin pages with Nitro proxy to manager-api _(manager-ui)_ [6fb81fe](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6fb81fe9e293a8bbb29642463fb4face6a711235) (27-06-2026)
- JWT auth with refresh tokens backed by Accounts table _(manager-api)_ [710cd47](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/710cd472c12e83992b32a8be61df6e1f2271cc3b) (27-06-2026)
- NestJS scaffold for domains, users, aliases, quotas and sieve _(manager-api)_ [85763af](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/85763afbca3375302e64301fce89de19b252b480) (27-06-2026)
- Internal docker DNS and plaintext managesieve over bridge _(roundcube)_ [438feba](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/438feba58e52ed4fe1949523e5bab531ab87e855) (27-06-2026)
- Opendkim, opendmarc, rspamd and clamav images _(antispam)_ [c4026a5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c4026a54dc22794449b7561d12bcb683c8ad44c9) (27-06-2026)
- LMTP, IMAPS and managesieve with dict-sql quota _(dovecot)_ [795f42e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/795f42eace35dc4701dc04a4c16573878ad3db5c) (27-06-2026)
- MySQL-backed virtual delivery with milter chain _(postfix)_ [f1d5380](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f1d5380c72b3ab9337dbca6d1aac1fe321c5af3d) (27-06-2026)
- V1-compatible schema with live quota aggregation triggers _(mariadb)_ [2660d5b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2660d5b2bb9d13484bccf1d5b766ac40afcdffad) (27-06-2026)
- Multi-container docker-compose with `BINDING_PORT`/IP env scheme [ca12051](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ca1205170d3047df684736341751ef96657bb0ba) (27-06-2026)
- Add phpmyadmin opt-in profile and bump clamav to 1.4.4 _(compose)_ [889da75](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/889da7545a051adf30a058f20160cfea764576fc) (21-05-2026)
- Service.sh wrapper for docker compose with profile persistence [6282c2c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6282c2c07138999e7b8fcbad51b3cbcffc3542e9) (21-05-2026)
- Generate root credentials in memory and store in DB only _(install)_ [e304134](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e304134f8d81e699f99bb07972e1a4a856e441a8) (21-05-2026)
- Nuxt 3 SPA scaffold with Tailwind, Auth0 SSO button and local email+password login _(ui)_ [3676f18](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3676f18f2953ca213332124b5e7d5a1aed6d4250) (21-05-2026)
- Webadmin-accounts management endpoints with root-only protection on the root row _(api)_ [cb7135c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cb7135c997f3646bdc1a59e199ee4bcd4871251c) (21-05-2026)
- CRUD modules for domains (auto DKIM keygen + DNS records), users (SHA512-CRYPT), aliases, accounts, quotas, sieve _(api)_ [0dfe703](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0dfe7037c744a3a024991ec799e629a352f50713) (21-05-2026)
- Dual JWT auth (Auth0 RS256 + local HS256 webadmin*accounts) with role guards root>admin>owner>user *(api)\_ [5415ef4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5415ef400023204b11984b33cbb5370fcafed5ea) (21-05-2026)
- Infra control plane via Docker socket (postfix, opendkim, fail2ban, rspamd, dovecot, logs) _(api)_ [dde7727](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dde7727d9c55b19a214051f7f2cc44711ca94936) (21-05-2026)
- NestJS 11 scaffold with TypeORM entities for the 7 prod tables (+ webadmin*accounts) *(api)\_ [978f4ef](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/978f4efc28ab59ca964acd49ee8cc0a39dc5d28b) (21-05-2026)
- Alpine thin layers for postfix, dovecot, opendkim, opendmarc with UID=102 / vmail=5000 for shared LMTP socket _(docker)_ [a9125f7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a9125f77c93d0da395dd048f209bcf3912141a92) (21-05-2026)
- Install.sh orchestrates secrets, template hydration, MariaDB init order and bootstrap SQL _(install)_ [8bc463d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8bc463d1c40603e63e2090f6c46e4503802fad49) (21-05-2026)
- Multi-container docker-compose with pinned images and shared LMTP socket volume _(v2)_ [8bd3c6f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8bd3c6f621678b7a2f7b5d762c32b9beea85cecc) (21-05-2026)
- Adds MultipleSignatures and MustBeSigned configuration to the menu _(menu/opendkim)_ [f2a989c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f2a989cbb569773460d9957791eb0f1e182ad946) (26-01-2025)
- Menu implementation for local server installation, configuration and management [4187eb3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4187eb3f3ef4d93aee5a37b5c9233d2187db970d) (26-01-2025)
- Adds menu for configuration, management and installation [d84d719](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d84d719c6bff0b60590f5684afb5d884b4ffabe3) (26-01-2025)
- Adds menu for configuration, management and installation [c247fd7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c247fd70f89bbe6184698712388568a3f80629e8) (26-01-2025)
- Postfix log file in dedicated file or syslog [a08c0c2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a08c0c2ccd8815682b15c5c6409127585fa72882) (18-01-2025)
- Customize the path where volumes will be stored [8b34a76](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8b34a76b4bfa858efc8fe05b0f0df657483856b9) (17-01-2025)
- Adds the ability to enable e-mailing of dmarc reports [c18c9d2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c18c9d21b77de34a675b267f1276cf1c645db7fd) (16-01-2025)
- Add network utility [05adf30](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/05adf3067393290a80cbbc2cb393f41650af8502) (13-01-2025)
- Implementation complete of opendmarc, default setup, cron added [3005a08](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3005a08874a7cb4b4dd9e65c0bc304b60c939869) (13-01-2025)
- Add utility reusable [d4a729d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d4a729db03bed06e3ffef3bd282f2f9ecb4d7ff6) (13-01-2025)
- Add dmarc report for opendmarc, add a new volume [5887da3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5887da389cfd5113133709288de249d60e2c1ec7) (13-01-2025)
- Add opendmarc with configuration [b013f11](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b013f116dea8d70a2be6118ad1dd8f19414d38da) (13-01-2025)
- Add dmarc configuration with rspamd, disable dkim in rspamd [6858d6b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6858d6bf6030a1226fd17c3a408da8dd850e846b) (12-01-2025)
- Copies volumes during docker build and renames them in a temporary folder, then reinjects them when the container is launched [6847cdc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6847cdc16dba62aae194650b1b7fa8d43c6fb155) (09-01-2025)
- Customizable jail rules [7b12e1f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7b12e1fa58ee63c25798fe6f399fdeaa991c2bdc) (08-01-2025)
- Implement a firewall and fail2ban to combat brute force attacks [49a3068](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/49a3068a6d0557ea94b255bcb2a1aee36bc09bd3) (07-01-2025)
- Implementation SPF [aba1da2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aba1da2878445a0c6a1c4ba182f89b37cc6ed88f) (06-01-2025)
- Implementation successful opendkim with antivirus ok [cb0824a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cb0824ae9fd6b17221a76603f16fcba91e30629f) (06-01-2025)
- Add util command ll [6b7aaf7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6b7aaf7c5db9f28ee0875838c3e60972a1a7266c) (06-01-2025)
- Add spf rules [d51bcb5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d51bcb5df2441020771ddc6d869414c10aea1349) (06-01-2025)
- Add notification on spam rejection [9a94d4d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9a94d4d88e5adc8ccee76679ec76cc083bdeb0e3) (05-01-2025)
- Add clamav rules to rspamd [2fdc0e8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2fdc0e8299a5fca8cf95a4f0c57500a4c8b018cf) (05-01-2025)
- Persist clamav database [23642ea](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/23642eac69c29cbd76337afe3985c4701602e272) (05-01-2025)
- Persist config data from rspamd [ca8df2b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ca8df2b4f8445cdbc4b27c56c683292f75424d10) (02-01-2025)
- Add spam flag with redirect in spam folder [9928134](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9928134b3c92b38ec18e4f59b326845124d01589) (02-01-2025)
- Persist redis data from rspamd [3163aa1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3163aa1875e71dd3183fbeafd92adfd84c697845) (01-01-2025)
- Implement rspamd web interface [90b50ea](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/90b50ea409b6d1f5a327be189c6a1bf3c1697b14) (01-01-2025)
- Add custom virtual hosts for apache 2 & change access port [d68bace](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d68bace6333b9c5ec2298d7e316bd323fabbdd79) (01-01-2025)
- Add rspamd with settings & implement Bayesian self-learning ham, spam in dovecot [faa86d3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/faa86d3a2aa5f6d226eaf3a154ab7a55717c2bc3) (01-01-2025)
- Add update auto certificate script [dbc1974](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dbc1974dcb5b17d5e2fc87e689191eabb3861716) (30-12-2024)
- Implements the ability to enable or disable antivirus [309853f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/309853fb0a59e13ecd5598f0d8471672bc93a067) (28-12-2024)
- Add postfix volume [fedc9b1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fedc9b18f51ca4f78b1ecdc5ef466fcf40867b50) (28-12-2024)
- Add task cron, refresh antivirus [d5ac35a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d5ac35a9fae7e7b204fc805c9a9beac884b44e10) (28-12-2024)
- Add sieve rules [e56555c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e56555c189a84079ad6f437d4edaf19f318705e0) (27-12-2024)
- Add roundcube webmail with basic configuration [c91ef15](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c91ef157cc48803655ef57aeb6914a5fd0de0ad7) (27-12-2024)
- Adds functional container with postfix, dovecot, database and configuration [260a8a6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/260a8a631723b5159f101c02a19cd8849daf754b) (25-12-2024)
- Separate dockerfiles in dedicated folder && import repository in docker container [f7dfab2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f7dfab2abe180f1f5470946e7d0780e6c7e1c9ad) (17-12-2024)
- Add environnement file at nest api [b5acc9e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b5acc9e29b961fbc08e1f564186eee40628a121d) (17-12-2024)

### Changed

- The entries so far are the 2.0.0-rc.1 release _(changelog)_ [3452aa1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3452aa1fbf442181ddb6885bd863441c8cb7a105) (31-08-2026)
- The entries so far are the 2.0.0-rc.1 release _(changelog)_ [f4333f7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f4333f7dd058513c9e436dc7959cbc1f41d9b06f) (31-08-2026)
- Merge branch 'feature/v2-rewrite' into develop [20d7de1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/20d7de160de5bffcde793c4f28f64e7618a317c1) (31-08-2026)
- The day's entries take the house form, with their commit links _(changelog)_ [a881086](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a881086267888110a1b01639204eed42b0ab64bb) (31-08-2026)
- Db.sh names what stands between it and the database, one line each _(manager-api)_ [49b0f0b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/49b0f0baaed46fc95e3584722e748562e18d3fb3) (31-08-2026)
- The db scripts run the TypeORM CLI where it can reach the database _(manager-api)_ [1eb793f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1eb793f84dee8767f31d4c60b7462b716b65663f) (31-08-2026)
- Entities declare the exact schema the migrations build _(manager-api)_ [84d6cb4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/84d6cb43bae88c252aaa28509da8e00f3451426b) (30-08-2026)
- The two new entries take the house form _(changelog)_ [65f2b75](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/65f2b7520b881f42f9096236cd13a0b47b7733db) (30-08-2026)
- Version four on both sides, the v3 contract measured intact _(zod)_ [5f5754d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5f5754dcd0d603e142b32f47ef3777178f9253bf) (30-08-2026)
- Pages shed their logic into composables, types into one tree _(manager-ui)_ [e80e2d0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e80e2d0d46d260edac4b765fd35d1f7937b99b1d) (30-08-2026)
- The history splits by major version, and an entry is one line _(changelog)_ [4593628](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4593628c8c7239b83639a8b65f3a4557c4d434d5) (29-08-2026)
- The checks move to where their answers mean something _(deliverability)_ [84072f0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/84072f017aac28eb0a3c90d28ba17e9c14c1915e) (29-08-2026)
- The guide closes on what no probe can measure _(deliverability)_ [5842725](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/58427256f16c9aa4985fda97e716d319a995ccbc) (28-08-2026)
- Cover the engine where it decides _(deliverability)_ [180c497](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/180c4970966c72ea9a46f3f75f3a4c2636ae704e) (28-08-2026)
- Keep the chosen palette in the repository _(theme)_ [1914332](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/19143329d77e321d2b9a30d83b8445866a7e0054) (05-08-2026)
- Draw the categorical curves in the app's own colours _(supervision)_ [6fd419b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6fd419b3edd34b27cc4f7c65b1f93e5973a788c0) (05-08-2026)
- FullTooltip primitive for full-name tooltips, fix long-name truncation _(ui)_ [5e989ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5e989cae069a4da88c7ba81ed72cfd5b554f5a72) (04-08-2026)
- Hash manager account passwords with scrypt, drop bcrypt _(auth)_ [1f6d6a2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1f6d6a2a378082b47419630657f77d4c2e868e5a) (30-07-2026)
- Cover websocket watchers and account ownership methods _(coverage)_ [3330e34](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3330e34fb78fd2eb88e6fd243c9d91e12b726ead) (27-07-2026)
- Stub useApi and the auth store in the useLocalePreference spec _(core)_ [dad6e3e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dad6e3eef31eed97ee0ce46d851b148301993bbc) (27-07-2026)
- Rename the personal space route from /me to /my-space _(admin)_ [4a22fb3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4a22fb3c985f2cb04d9c3a9b22576beec3956541) (27-07-2026)
- Document account deletion and the invitation link source _(manager)_ [f352c6f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f352c6f934dae097577eb8bb1a2d3bfa8ade1129) (26-07-2026)
- Document the Configuration area and the notification-mail model _(manager)_ [04d68cd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/04d68cd6fb758bf6db421112fbf279a64e8e176d) (26-07-2026)
- Reusable app*settings key/value store *(settings)\_ [7c1ee40](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7c1ee400e9f1d8f8ffdf049dcee52ae01ea403fc) (26-07-2026)
- Split Brevo and SMTP into provider sub-modules _(mailer)_ [bb75be9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bb75be9248a8cb627594b21652813eb7c5d82bc1) (26-07-2026)
- Move email bodies into src/core/mailer/templates _(mailer)_ [3f7bbfb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3f7bbfbc7665cd644b33bfe467b05be91b79e17e) (25-07-2026)
- Edit in a full-width page, not a modal _(recipients)_ [ecc1b9e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ecc1b9e6a83f0f2996cde8648858804f7b802f6e) (25-07-2026)
- Document every capability of the manager UI _(manager)_ [5cc760a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5cc760a42b9a7a3e3d7f3293e586c2c9587030e4) (23-07-2026)
- Give radio buttons a pointer cursor app-wide _(ui)_ [a005b78](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a005b7862619ecfe5ed91ba706cd99763fda5037) (15-07-2026)
- Reorganize the test suite by business domain and make it type-safe _(ui)_ [3291405](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/329140528a21379b16d4b72522c37e732ac26da5) (15-07-2026)
- Reorganize the test suite by business domain and make it type-safe _(api)_ [a421702](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a4217023e6e0334631dc9b00abcbb6bedd640d3e) (15-07-2026)
- Split the accounts module into crud, sessions and invitations sub-modules _(api)_ [dd304a8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dd304a8549b9889e369d2eda91f8b57de435bca5) (15-07-2026)
- Tidy blank-line spacing in the auth layout _(ui)_ [fa367b0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fa367b0887d668a4ee87fec5d029e977ab1ca682) (14-07-2026)
- Split the default layout into AppNavigation and AppHeader components _(ui)_ [cd739d5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cd739d502677caeb8fb71aac0c20125558702073) (14-07-2026)
- Make useWindowFocus a pure getter and centralize session refresh _(ui)_ [f0b582c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f0b582c403bf742a202bf422412b5a67518e6bb7) (14-07-2026)
- Three parallel stages (manager-api, then manager-ui, then mailserver) _(ci)_ [2dd9ced](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2dd9ced00c44370ebca331317adf3c5327271074) (13-07-2026)
- Vitest unit/integration/e2e suites for manager-api and manager-ui _(manager)_ [8111579](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8111579527a2727a47bf0258ba8da7968f29907a) (13-07-2026)
- Equal-height Bayes and stats cards on the domain page _(rspamd)_ [a90113b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a90113bae7a64519cd9c0db570f03d254826164b) (13-07-2026)
- Prompt root email+password at seed, never persist them in .env _(install)_ [5a75340](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5a753400316a7440eb8bb53b4b245420819c2664) (12-07-2026)
- Update vendored custom-permission-guard 1.3.0 tarball to the protected build _(api)_ [6b1500a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6b1500ad25ac9cee1082de091e75b84e698e514e) (11-07-2026)
- Update vendored custom-permission-guard 1.3.0 tarball to the utils build _(api)_ [1db3c5c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1db3c5c907f394aa7a32c109c52a45a725e584c4) (11-07-2026)
- Vendor custom-permission-guard 1.3.0 as a local libs/ tarball _(api)_ [1c6af3d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1c6af3da7cdf676fae5c03613931cebbcc145fde) (11-07-2026)
- Raise the desktop breakpoint from lg (1024px) to xl (1280px) _(ui)_ [bb8c095](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bb8c095b8c359f695a6ef05954b6d5bf7b9ac439) (10-07-2026)
- Move the seed statements into ci/seed.sql _(ci)_ [3825670](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3825670cd0e40c0bf9577cfaf9f25447c8b98a62) (09-07-2026)
- Split each locale into one file per top-level namespace _(ui)_ [67286e9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/67286e98e78bd0b80ce31838821073223a75ffcb) (09-07-2026)
- Pointer cursor, top-5 mailboxes chart, domain card button order _(ui)_ [0ee0739](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0ee0739fabe751b62d0d5ff61229387e8561fde9) (09-07-2026)
- Restructure the i18n namespaces for permissions and layout _(ui)_ [3f37845](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3f37845ddbd237d33c8b20c2d0219b22255896cd) (09-07-2026)
- Type the permission decorators from the ACL catalog _(api)_ [3eb82e6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3eb82e68edd27d9d439e387ee5e5bfdb5843cb44) (09-07-2026)
- Format permission-catalog.ts resource arrays one per line _(api)_ [a539bbc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a539bbc47ff3b61c44830b9219d63026c7112210) (09-07-2026)
- Rename ambiguous "Administration" label/routes to "Application" _(ui)_ [17366b7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/17366b768fb0432d5fb57be1ed1c97b5e7162525) (09-07-2026)
- Remove em dashes from code comments and UI copy [e7e32ff](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e7e32ff41659faaddc2f797e871691e9afb3c253) (08-07-2026)
- Organize components/ into business-domain subfolders _(ui)_ [f1ad035](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f1ad035b9cbb7889f4228423a56a746ad0dee87c) (08-07-2026)
- Extract the resource/action/dependsOn catalog into a single canonical permission-catalog.ts _(api)_ [3dddec3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3dddec36d05da019b6a5b6d87a9124b1b7990262) (08-07-2026)
- Nest recipients/aliases/quotas under /domains/:domain/ _(ui)_ [b07090a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b07090a2f73586ecdd29f51d3f7c9845fb3c2557) (07-07-2026)
- Migrate data fetching to useAsyncData across pages and composables _(ui)_ [7a20238](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7a20238d072f1c610957b613c91f0ef45526589d) (07-07-2026)
- Replace native selects with USelectMenu _(ui)_ [77a492a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/77a492aded7333eae086b0564ce91c7c7c029768) (06-07-2026)
- Make all pages full-width with consistent alert banners _(ui)_ [8b2acb3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8b2acb37638e87d2bd3c7b94cf2e9014c82e5839) (06-07-2026)
- Complete OpenAPI/Swagger coverage on every route _(api)_ [cd76f5c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cd76f5c2190933871b8f72df2baf18fae52bce51) (05-07-2026)
- Error page [58a631e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/58a631ebf69810e0adb3ff6201710a73d674fef7) (03-07-2026)
- Don't persist filesystem _(eslint)_ [5750f23](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5750f23d29defcc851303968655f50c635dc8636) (03-07-2026)
- Clarify use\* rule disable reason in manager-ui config _(eslint)_ [6e13f3a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6e13f3aa235a7405205f2079242a7533c0918682) (03-07-2026)
- Update changelog [5e11ba0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5e11ba0c4fa8965539662972a9c4551c2d3eee06) (01-07-2026)
- Format all shell scripts with shfmt _(scripts)_ [d1b0594](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d1b0594c55a0d7626bc70f3bf9f853ed3be817dc) (01-07-2026)
- Mailserver tests disabled as too heavy _(husky)_ [87f0f8a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/87f0f8ab1a56ee279bc5edf31e8974c1d6c26cec) (01-07-2026)
- Apply prettier formatting to all TypeScript and Vue source files [1512e82](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1512e825f56e6c0561e2a3addd949b1dab89cbef) (01-07-2026)
- Move Rspamd and Postfix services to src/core, api layer is route-only _(api)_ [8bbe1cf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8bbe1cf4cdd696bd42031a21328490c497df1a4e) (01-07-2026)
- Add commit hash link and date format to all entries _(changelog)_ [9526244](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9526244e8d5fd2b3fbd0e11aeabc216497f322b1) (01-07-2026)
- Add commit hash link and date to every entry _(changelog)_ [d43a985](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d43a985c99de33e891289da71a67143900b2ae65) (01-07-2026)
- Auto re-stage reformatted files and enforce dated CHANGELOG entries in pre-commit _(dev)_ [8b5d5f4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8b5d5f4de2688d45b650638f2159a9bce9763ad5) (01-07-2026)
- Trigger test-mailservers.sh on pre-push for images/ and tests/ changes _(dev)_ [caa462d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/caa462db73740e5da300a88c2353642fdfbf7268) (01-07-2026)
- Move CHANGELOG check to pre-commit, tests to pre-push _(dev)_ [30470fb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/30470fbe39902626de6715258fd9413346bb6546) (01-07-2026)
- Add npm lockfile for root husky install [81eff34](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81eff34fa88d843db560a06dcb63031021b7a30c) (01-07-2026)
- Add roundcube to docker dev container _(dev env)_ [71beea7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/71beea71491969b74df02937af56ddb312a95b4d) (01-07-2026)
- Promote roundcube to base stack in docker-compose.yml _(compose)_ [bcd5214](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bcd5214b9e2c377dba70e4911e2d6639c3541bc0) (01-07-2026)
- Drop WEBMAIL env var and roundcube choice prompt from install.sh _(install)_ [460dc95](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/460dc955bd21efa37eebef9f049f6e68026887bd) (01-07-2026)
- Add test-node.sh to run typecheck/lint in manager-api and manager-ui [116d2b0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/116d2b08245edeb51bfa28aa42f113b387bcd9d5) (01-07-2026)
- Chain lint/typecheck/test jobs sequentially for 5-step pipeline view [662f666](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/662f666a2007364ce8959023c99fbd545c434454) (01-07-2026)
- Split lint/typecheck jobs and rename mail server test job [04d26d1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/04d26d10fcbb56645b5cc45a7155722d78974383) (01-07-2026)
- Add prettier.sh to format manager-api and manager-ui [a9c3929](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a9c3929016d88789492b615cb33670e0e6d02a64) (01-07-2026)
- Format account component _(prettier)_ [ad3f321](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ad3f321cb39f846f49f84539372205dd1bbfb664) (30-06-2026)
- Merge lint jobs into test.yml, gate test on lint passing _(ci)_ [218c03e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/218c03e183b0e6f238f6fc28ee21c07058383108) (30-06-2026)
- Ignore tsconfig.tsbuildinfo build artifacts [deb3e24](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/deb3e2446ed38e7041b2810645afaf8232cdfa26) (30-06-2026)
- Make lint self-contained with nuxt prepare in package.json _(ci)_ [d363c21](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d363c21c7991d85dfff8375b56f40cfa5f9ac484) (30-06-2026)
- Run nuxt prepare before lint in manager-ui CI job _(ci)_ [62dda5e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/62dda5eed21360b410c288ee0258432ae244ca0a) (30-06-2026)
- Update manager-api lockfile with nodemailer _(deps)_ [8c6e3c5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8c6e3c544c423ee8ff4acfeb337aae0bac5b8a59) (30-06-2026)
- Add dedicated lint and typecheck workflow for manager-api and manager-ui _(ci)_ [87a8e00](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/87a8e00458b7621607be42d367b09bdbe1c1ce46) (30-06-2026)
- Wire eslint + typecheck on both packages, fix all violations _(lint,typecheck)_ [c023883](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c023883fb27238acd344dffa7f6226e4ee269291) (30-06-2026)
- Nest resources under /domains/:domainId, rename users -> recipients _(api)_ [04b77c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/04b77c36defff3a2ee6f12858488bf9aa5a8cc97) (30-06-2026)
- Split src into /api (routes) + /core (shared) _(manager-api)_ [671c327](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/671c32709e9a688e2caf9e7f1411f9bdf4f7db81) (29-06-2026)
- Split per-service files, optional roundcube overlay _(compose)_ [4fc1407](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4fc1407431fc1e054e7ff409b6cd0bd5ab8b61f8) (29-06-2026)
- Github actions workflow runs ./test-mailservers.sh on every branch _(mail)_ [8dd7af8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8dd7af8614628726a06c685bf6c2b74733270af2) (29-06-2026)
- Consolidate duplicated Added/Changed/Fixed sections _(changelog)_ [5d405af](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5d405af8bd3fd688033b733be1a3fc7f93e558b9) (29-06-2026)
- Postmaster reservation + fail2ban/postfix/log-perms fixes _(changelog)_ [fbf861c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fbf861cff918eb4052e8ebf713b30dc575909293) (28-06-2026)
- Per-feature READMEs under docs/ _(mail)_ [ca9f4ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ca9f4ca2c73cf73e086fb59c096a239965a0d9b5) (28-06-2026)
- Bind-mount redis data under ${VOLUMES*PATH}/redis *(redis)\_ [4b0c5a3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4b0c5a382e0231f6884a566ec9431064a81cdb0e) (28-06-2026)
- End-to-end mail-server test suite _(mail)_ [f322ece](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f322ecedbc4bff4ccf54695c689ad57a07927008) (28-06-2026)
- Rspamd/dovecot per-user blocklist + notification + Junk-only policy _(changelog)_ [2e95a3d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2e95a3dfa033171993a1291fb72a33320e3459cf) (28-06-2026)
- Add prettier (double quotes, semi, es5 trailing, printWidth 130) to manager-api and manager-ui [ea65664](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ea65664bb30105a378b6d93124b4cfb12f3908f1) (27-06-2026)
- Dovecot healthcheck + postfix and roundcube wait for service*healthy *(compose)\_ [1f6ec3a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1f6ec3a59e2a78a8e0f07558deefadab735cc3cd) (27-06-2026)
- Gitignore `INSTALL_INFO`.txt [fd1a675](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fd1a67512a6e477f78acef415fbe8564fdf02834) (27-06-2026)
- Rewrite INSTALL.md and update CHANGELOG for the installer overhaul [396d94f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/396d94fb0897d495b161f517c47156f9eb625e8a) (27-06-2026)
- Split init scripts per database (roundcube, opendmarc) _(mariadb)_ [8dfd868](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8dfd868c5d123dc3039dad6aee34ccd5e2ceedb0) (27-06-2026)
- Generate v1-compatible schema via TypeORM synchronize and install triggers via Nest bootstrap hook _(manager-api)_ [6de46d7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6de46d769b1cf1a5c60682ecefab66813096e580) (27-06-2026)
- Update CHANGELOG, gitignore and LICENSE for v2 [ce4fc73](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ce4fc7384edd769bc7c9d38172f04bf29b0e4c17) (27-06-2026)
- Rewrite README, INSTALL and add `DOMAIN_DNS` for v2 stack [9389ee3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9389ee3b5cfde98297212b7bd270f1385430dccd) (27-06-2026)
- Drop v1 monolithic stack (Dockerfile, docker-build, libs, webadmin) [7237e7c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7237e7c2c540e504d56d820d9111f2db1fa421a2) (27-06-2026)
- Add to gitignore [3de34f2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3de34f236042b37868d16b60a4ecb1275f4cea62) (26-06-2026)
- Add INSTALL.md and `DOMAIN_DNS`.md, scrub .env.sample of real values [df7dfe8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/df7dfe8cc78869bf67f9561a1dba814af683c0c5) (22-05-2026)
- Unify login on Accounts + persist refresh JWTs in RefreshTokens + extract OpenAPI per controller _(manager-api)_ [f77a46d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f77a46d01440dab6dc402dc66657b293a296c30c) (21-05-2026)
- Ignore .trash/ scratch dir and .profiles state file _(gitignore)_ [6fdeaea](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6fdeaea5469008cbe6b3bc3be40461419e52a62d) (21-05-2026)
- Gitignore mailserver.sql and \*.dump.sql to prevent committing prod hashes [a82c9d1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a82c9d1966036e843c84a7249028d3dd658b390b) (21-05-2026)
- MIGRATION.md zero-data-loss procedure, README and CHANGELOG 2.0.0 entry preserving 1.1.2 history [cd315bf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cd315bf137f9a2cd599894c9cc70dfe204337b96) (21-05-2026)
- Drop 1.x.x monolith files (Dockerfile, docker-build, menu.sh, libs, update-letsencrypt-certs.sh, webadmin scaffold) [e209c28](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e209c28001eda8279f816b2c46c396e7084bfc03) (21-05-2026)
- Merge branch 'hotfix/1.1.7' [e5f37fc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e5f37fca32996bcd0b06bfd5be9470a99bf4a3fd) (24-09-2025)
- Hotfix v1.1.7 [cfa39f0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cfa39f0be85219f0df73a264ca68db9d20d5ac09) (24-09-2025)
- Merge branch 'hotfix/v1.1.5' [a68eedf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a68eedf8a308b1677dcd394751a4ac824ce11e24) (07-02-2025)
- Merge branch 'hotfix/v1.1.4' [75ea224](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/75ea224c6d645b54e184f42282899fb7b558ed4c) (07-02-2025)
- Merge branch 'hotfix/v1.1.3' [bc7a97f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bc7a97fabbb9e8a7d87ee1dc402d3dccc903af4e) (06-02-2025)
- Merge branch 'bugfix/v1.1.2' into develop [c5f5b4d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c5f5b4d26f7f2f07fa553993526b66e0bdbd66ed) (31-01-2025)
- Logs are now in true realtime in menu script [6b481b7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6b481b7776dd942cb7e806ba2403cb236edd54af) (31-01-2025)
- Add a category refactor to changelog [8a770db](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8a770db7a519fde6b6a267ae08894df6b723e676) (31-01-2025)
- Merge tag 'v1.1.1' into develop [16bc156](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/16bc1561b7430bea76caf7c39a2715e1a0b31e92) (27-01-2025)
- Merge branch 'hotfix/v1.1.1' [0cd6022](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0cd6022eb0c7f1d623a9f67c126c99805df87073) (27-01-2025)
- Adds a menu for complete management, installation and configuration of the docker mail server with ease and simplicity [c7ba290](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c7ba2907241038672cea9c752411783a9fab43c2) (26-01-2025)
- Adds a menu for complete management, installation and configuration of the docker mail server with ease and simplicity [555428e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/555428ed7c859fa3299ae2955c25393cca5da394) (26-01-2025)
- Merge branch 'feature/server-management-menu' of https://github.com/padcmoi/simply-a-dockerized-mail-server into feature/server-management-menu [817ecdd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/817ecdd7ad164c675a20c138682824c198270ce8) (26-01-2025)
- Add firewall rules with ufw and add a basic config [48cbf01](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/48cbf01819d45461e80ee6beb1fa26680bc6bd2c) (17-01-2025)
- Cleans up architecture for easier upgrades [a8870e0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a8870e0644e2d5ee87165127c6963d1aeb7f2c66) (17-01-2025)
- Moves docker folder to root folder [788f5c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/788f5c3b30f61683ec63214cd42864413c3d8dbf) (17-01-2025)
- Remove stdout 1 to avoid polluting with target mails root@domainFQDN [43de727](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/43de7279bde57bed85b8c2770f0c31c1e828119d) (17-01-2025)
- Change ambiguous system password [1cb5174](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1cb517406ffb2d86c2428bedd62469dff66945e7) (16-01-2025)
- Update title [922cffe](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/922cffe0562e527cb08cb3b67c1d9ee784ee5f19) (16-01-2025)
- Missing reports at 0h [f67ecc8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f67ecc8bbec8649c3346ad5a78d442d58309c018) (16-01-2025)
- Update datetime file, file constantly modified [e490ab9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e490ab905434db2a52fb4c7941a6703f18343e2f) (16-01-2025)
- Merge pull request #13 from padcmoi/debian11-bullseye [0f32401](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0f32401b709aad44ac96709d3197ab63a9aca431) (15-01-2025)
- Merge pull request #12 from padcmoi/bugfix/mail-server [9a69b7f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9a69b7f1b7edb82493d976dff80451f78dc9795b) (15-01-2025)
- Enable SSL mode for phpmyadmin [c25d404](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c25d404c2383b62a828e7b56d556a39599014f9f) (15-01-2025)
- Fix sql search sql to conf [60b5a64](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/60b5a6419f445200f4d3319a0c1eebd4617ee411) (15-01-2025)
- Install roundcube in the image build, to solve the problem of creating databases from APT, add a SQL dump file [925ebda](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/925ebda0526a9945f3f74866009ba8c3597cd365) (15-01-2025)
- Dmarc report script didn't work (overwrite) [3b26807](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3b26807ac0e9a629faf20fff78c97561b61487c7) (15-01-2025)
- Dmarc report script didn't work [3ae943d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3ae943d108563a4ecaa88e7e4f557950501d0ddf) (15-01-2025)
- Remove useless mysql command [1cce862](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1cce86274b94aa12ee92263f234dac2e025a4b36) (15-01-2025)
- Rfc complete ll command [c45c5f4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c45c5f49e2cddad1b659d2e9e8c8ae459e2b29d6) (15-01-2025)
- Install opendmarc in the image build, to solve the problem of creating databases from APT, add a SQL dump file [c689354](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c68935411bf2bbc2f23560c2154b32d98817e279) (15-01-2025)
- `Check_policy_service` doesn't seem to accept multiple servers, already used by policy-spf [8fb4543](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8fb4543f0a9e7f2427e2ceff358b78038f213ecf) (14-01-2025)
- Move sample config in parent folder [c3a2e76](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c3a2e76839cb5c39ba2ddab4d254158dde82cdad) (14-01-2025)
- Improves the visual appearance of started services [c915261](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c915261c4d7cff618409b0cbb1024d258dc538bc) (14-01-2025)
- Improve network command [0026568](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/00265686cc28bf037cb129930574fea355fb9893) (13-01-2025)
- Remove duplicate roundcube configuration in apache.conf, this configuration file becomes a site available to activate [7f75592](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7f755920da8510ea896a8b62df12d851eae4bd7b) (13-01-2025)
- Fix, show state services [9c13b4a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9c13b4aab09fd8336bbdb47db0f3dde8365cea11) (13-01-2025)
- Move services in each setup script, add default configuration to have functional services [a4720b9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a4720b9bce015975bc9b3a14bf1d255fd17f960e) (13-01-2025)
- Adds run after container in the docker setup sequence [b5758ff](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b5758fffdc97307ab548ac173ac5d00df354ddb7) (13-01-2025)
- Merge pull request #5 from padcmoi/feature/e-mail-transfer-policy-dmarc [b554fef](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b554fef4ef5a9aec3d312c0b3b9c1b9589f4d72d) (13-01-2025)
- Connections to postfix milter [ab6d77b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ab6d77b66c233a8669c065e19e3f8166019c96a6) (13-01-2025)
- Remove duplicate element [796e84f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/796e84f10d13ea959459dc03f376f763a39f7214) (12-01-2025)
- Merge branch 'trunk' into feature/e-mail-transfer-policy-dmarc [294db97](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/294db975f5d1500a091f309097d680445e3bac50) (11-01-2025)
- Remove the clear command, for better observation [0ef2c4b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0ef2c4b11146d56768ef9ab0ff540fdb3d18c374) (11-01-2025)
- Dovecot permissions issues on etc folder [11b545a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/11b545a813ecf9b4a3861aee1783672b690e5729) (10-01-2025)
- Disable roundcube installation temp [fb5dd83](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fb5dd8371097436836e72fb2e95e891bada9bfca) (10-01-2025)
- Fix cp after build database [9af6342](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9af6342e09d9c4d9016204995fd5b5138d1deb49) (10-01-2025)
- Doesnt work [b13ee6c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b13ee6c03d3e017b59ce31a257980a95c9dba431) (10-01-2025)
- Merge branch 'trunk' into feature/e-mail-transfer-policy-dmarc [da7e18e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/da7e18e81db9df98ebff787332b4af473d7ac950) (09-01-2025)
- Merge [85bf273](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/85bf273b6482da7561e206c447472bd56bd1bc17) (09-01-2025)
- Merge pull request #8 from padcmoi/chore/clean-architecture [3a7754a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3a7754af87b3c2a0952409a452dc828ac3db6d69) (09-01-2025)
- Force permission on opendkim keys folder [83766ad](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/83766adf2ff4868be7cbd7ebd82bf1330633c80e) (09-01-2025)
- Remove some useless features [c943f15](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c943f15d25a9856cc9f4ed72e66a691dfc32d0b9) (09-01-2025)
- Remove some useless features [658cf7c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/658cf7c1469a08cddd58606dc30f601941e2978e) (09-01-2025)
- Rfc system file and configuration, packages are now created in the Docker image, allowing faster restart/startup. [6b2c94e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6b2c94e4df4f8579203df25e62851710acfce0e2) (09-01-2025)
- Add original configuration as reference [95f401d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/95f401d2865619e6a03d0b9fb8960aee6e4bad8c) (09-01-2025)
- Fix add template folder and removes useless instructions [d3ee26e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d3ee26ebfa10a29ab9b3d48bb16b6576cbe7cb0d) (08-01-2025)
- Merge branch 'main' into feature/e-mail-transfer-policy-dmarc [1027246](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1027246c7e1d9dce0a26f5d0136439b829cd74a4) (07-01-2025)
- Check fail2ban implementation [1f24901](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1f249013ebd8ae5617259d8a9c15ac818c02928d) (07-01-2025)
- Check dmarc implementation [7f57c9d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7f57c9d5b5f644d6a7ed2a013565d517ad374fc7) (07-01-2025)
- Merge pull request #4 from padcmoi/feature/sign-with-opendkim [aeddd9e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aeddd9ea649fb3a26c7280a66d12ad7a2a90a315) (07-01-2025)
- Fix attempt fix mysql error log [4a5abee](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4a5abee36925bc306f276d2f416563c0bb433c7a) (07-01-2025)
- Merge branch 'main' into feature/sign-with-opendkim [a2342cf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a2342cff7b6c223721bfd4f809f35cfcb0d97792) (06-01-2025)
- Merge branch 'main' into feature/sign-with-opendkim [dd647b2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dd647b2e0fd8c6c0cdf503e90d9c39ffab143237) (06-01-2025)
- Disable logs mysql server [4059584](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4059584ddf57910e054a37fa3a7a80837889fd4d) (06-01-2025)
- Also provides a nice, ready-to-use public key file for sending to DNS [a84b33b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a84b33b1c11718badd219bd964b7c38ff0cb8bed) (06-01-2025)
- Check opendkim [1cce4dd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1cce4dded5629b6bfbf4989e251ba3722c6f2b6f) (05-01-2025)
- Fix api details [3cca0a6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3cca0a6b0757e4c3ee97242cc440f95cea8b7761) (05-01-2025)
- Disable API instruction (no create) to reduce build time [0f824f4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0f824f47ad95cb088c6479e0910166408ebefff6) (05-01-2025)
- Merge pull request #3 from padcmoi/feature/migrate-antivirus-filtering-from-amavis-to-rspam [6fbbf73](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6fbbf73d5fdc1048d123bfbe0be7d00f16944735) (05-01-2025)
- Remove old amavis [7afaad3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7afaad3baa19eaaf6cefa0b4317e975351eadd0f) (05-01-2025)
- Remove useless old mail daemon and add tool [e167281](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e1672812265556d6540f55722083ef4a8b96b719) (05-01-2025)
- Update spam module readme [1436422](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1436422d60811388a9e3054b4550925435ed0b25) (03-01-2025)
- Update modules added, rspam, postscreen [dfe56e8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/dfe56e8f53e1a57f8116145efd613c4f17ccee91) (03-01-2025)
- Merge pull request #1 from padcmoi/feat/spam-implementation [e6768e4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e6768e4308b5d41076b057e785e7075e254fadb4) (03-01-2025)
- Fix postscreen volume lost after diff merge [28b1377](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/28b1377edeb30fae4978b426c0d0a70f81aafdd9) (31-12-2024)
- Resolve conflict from main branch [d742721](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d742721befc2e30c7f38ef3ed4d6584692524ecd) (31-12-2024)
- Move volumes folder to the root project [17348b7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/17348b74a9f6f17e47c69a4aa04fa4ed248d0e71) (31-12-2024)
- Feat; implement postscreen [38ee33c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/38ee33c2cc276ed69b19983de7e5569b9e4ec97e) (31-12-2024)
- Merge branch 'main' into feat/spam-implementation [8d4ff70](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/8d4ff70ba0b01c17669668f53527351a63d8e5f8) (30-12-2024)
- Merge branch 'main' into feat/spam-implementation [0145a4b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0145a4b0ebf961f79a62b7dc0d5f337d77ee39d1) (28-12-2024)
- Init rspam implement [c415bb9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c415bb9a0413dcc3bf0ebb3125a2780e120c9a3e) (28-12-2024)
- Add license [aaf302f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aaf302fe17a118340d6ab41ae4471854bd50ca91) (17-12-2024)
- Create README.md [a9ebf0b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a9ebf0be090179f684ca42b7fc5dd9205f10eef9) (17-12-2024)

### Deprecated

- The deprecated glob an install pulled in is pinned to a supported one _(manager-api)_ [215b5bf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/215b5bf34f5bfbcdac9a6957095ecc3f7c6b74fc) (31-08-2026)
- Bump checkout/upload-artifact to v5 to drop Node 20 deprecation _(actions)_ [9b208c6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9b208c6a40c0e2e56bbddd45ec7182ad289d68fe) (29-06-2026)
- Bump TypeScript to 6.0 to accept ignoreDeprecations 6.0 _(manager-api)_ [3e64164](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3e641642899524f4e364aa91ff3978b5a760bb8c) (27-06-2026)
- Set rootDir explicitly and drop deprecated baseUrl in tsconfig _(manager-api)_ [f0bb8a8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f0bb8a83c95ef360416a9d8244a27a637831d049) (21-05-2026)

### Removed

- Root-only assign-all and remove-all buttons on a group's members tab _(ui)_ [750a70a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/750a70a355945547a4cc2fea5e10308e671af398) (12-07-2026)
- Root-only bulk group membership endpoints (assign all / remove all) _(api)_ [08c6ba9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/08c6ba92e6a6abd28b96388d8992e08f87244486) (12-07-2026)

### Fixed

- Elevated domain ownership asks to read a domain, not to run the whole domains section _(acl)_ [7114c66](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7114c6696dabb3192586710533e9f841f252eb97) (31-08-2026)
- The taken-by-me filter is remembered between visits _(tickets)_ [a9a0e52](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a9a0e52d10a973042e848fc6f711ed487d4e19ce) (31-08-2026)
- A ticket's first message is written in the same rich editor as every reply _(tickets)_ [17ab5e7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/17ab5e7fda15c48c946b0f2af0ae27e6f191dd79) (31-08-2026)
- Create the resource columns a fresh install never had _(invitations)_ [0f362b6](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0f362b6169a0131ca154e5374c211f43a895bbd1) (30-08-2026)
- Drop the import the removed index left behind _(manager-api)_ [2d55eea](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2d55eea592c5dd132721861bd3fed4a964a3e6b9) (30-08-2026)
- Build the manager images from the source, not the working directory _(infra)_ [356bb1e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/356bb1e4641bc2c7638fe986acbc9dbc7565eaba) (05-08-2026)
- Put the stored colours back when the bench is left unsaved _(theme)_ [fc6a478](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/fc6a478ff3a6e883968c84e01e02fcc42a75db41) (05-08-2026)
- Keep a week of machine history by default, not a month _(supervision)_ [35eedce](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/35eedce0c6cfd74eb9ca5926a912160815ba03fa) (05-08-2026)
- Drop the two axis labels pinned to the chart's edges _(supervision)_ [341a99e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/341a99e7d82af3104314e24d0404e9905c4819bc) (05-08-2026)
- The English locale is en*GB, not the invented `en_EN` *(i18n)\_ [1dff11c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1dff11c2fd383b8e429c7a714cffc6056da9914c) (04-08-2026)
- Seed the e2e admin account with scrypt, not the removed bcrypt _(ci)_ [f3927c8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f3927c851676ae04368e733f3119223bf9d4c2ea) (04-08-2026)
- Pause the auto-refresh only for real interactions, not any focused control _(ui)_ [54e32d8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/54e32d829abd0b91cf4e014a0553472f141bd9ee) (04-08-2026)
- Target the ticket link at /admin/tickets _(notifications)_ [acbec69](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/acbec692207cafae0078fd0113e67fdd5160fac6) (04-08-2026)
- Prefix the two /admin nav links missed in the migration _(ui)_ [c4bf12d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c4bf12d5966ac1f4cee2484a31fdedb19dfa593e) (27-07-2026)
- Truncate the recipient domain line on the admin dashboard _(ui)_ [c936d61](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c936d6179ef00178071a93fcfaacaa5e2df16cb7) (27-07-2026)
- Reserve the postmaster in the same transaction and widen maildir _(domains)_ [d69d6c0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d69d6c09fb1202cd2e08b643d0dfc091de0d6520) (27-07-2026)
- Truncate long group names in the accounts list _(ui)_ [5cb627c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5cb627c171fa30b14e4dc3a03f7b974e944f663e) (26-07-2026)
- Full-width invite-by-token page _(ui)_ [c3e45a0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c3e45a086f7510ceedf13cbd3c610c4812d88a5b) (26-07-2026)
- Build the invitation link from the configured interface address _(accounts)_ [c82b510](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c82b510e57a410de49b2e64cf55ab62cccf627cf) (26-07-2026)
- Full-width open-a-ticket page with the standard alert _(support)_ [bd2e1ae](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/bd2e1ae1a438d892720a56d04cf9f2c777c15d2f) (25-07-2026)
- Parse nested emphasis, and quote a message by clicking it _(support)_ [772100d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/772100d221f6c3dc24c6d5c40360f8a0b4ab4952) (23-07-2026)
- Update accounts-invitations test fixtures for the useDomainGroup field _(api)_ [ae16a4d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ae16a4dd331c4e2ae66d973af266473e3183977c) (16-07-2026)
- Format the created/updated dates on the sieve reject-senders list _(ui)_ [cfaeba8](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cfaeba84f299663cae845caf9829c2195ee512dd) (16-07-2026)
- Lowercase recipient/alias/reject-sender/invitation email fields before persisting _(api)_ [630a992](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/630a9920c7a9c68688bf48b49a63270af83f1a95) (16-07-2026)
- Remove duplicate per-page refresh buttons and the per-domain auto-refresh selector _(ui)_ [2cd4539](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2cd453906248ec5393540b4593e8f1bf187d8792) (16-07-2026)
- Align button to right _(group)_ [ffa86bb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ffa86bb8e91c7fa9db5f90361956ba338c2a4fb7) (16-07-2026)
- Sort dashboard recent-domains/recipients widgets by last activity and rename their titles _(ui)_ [f16948c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f16948c2cce9f098c62e1150f06aecc81516397d) (16-07-2026)
- Actually join the invitee to the invite page's dedicated domain group _(ui,api)_ [2a830ca](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2a830caccea35766a3c684a3aa872bb5716e1120) (15-07-2026)
- Isolate each per-domain dashboard sub-fetch so one 403 doesn't zero out the whole page _(ui)_ [768fad0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/768fad0ded31951ed7719e482ef6c92bc6c7bf95) (15-07-2026)
- Stop hardcoded auth.global.ts redirect from blocking non-root accounts from /accounts _(ui)_ [ecd04e3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ecd04e303583607595eb7bbbf6c58a05c8211706) (15-07-2026)
- Rotate refresh token only near expiry to stop focus and reload logouts _(ui)_ [9129982](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/912998275b1901fd95134ddd624536414b3f981d) (14-07-2026)
- Single-flight token refresh to stop mid-session logouts _(ui)_ [c3968c4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c3968c4e2962fdb40f3386f3b0f09f45cf1d66d3) (14-07-2026)
- Run nuxt prepare before vitest in the manager-ui test scripts _(test)_ [b7b994e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b7b994e7bdd662b8968c11b10aa2e1a04f3a10d5) (13-07-2026)
- Seed the CI admin account against the email-identity schema _(ci)_ [6675bde](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6675bdeb738759407badabee1aeeb3ea4a09a6b6) (13-07-2026)
- Seed the admin account with a uuid in the test workflow _(ci)_ [f009ab4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f009ab41dc23f0599ee91e46a4b92aaca212c0f6) (09-07-2026)
- Wire the superadmin resource label into usePermissionLabels _(ui)_ [4cd5c7d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4cd5c7d0764288aa12f4af0ce04405a4e1216c64) (09-07-2026)
- Domain creation form fields misaligning under items-end _(ui)_ [b9aeb74](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/b9aeb7476c6a3a137f522d66e13af00abe39e68f) (08-07-2026)
- Close the mobile sidebar overlay on every navigation _(ui)_ [71b448a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/71b448a199375f44242cee2871a151fec0149b5e) (08-07-2026)
- Truncate long group descriptions instead of overflowing the table _(ui)_ [21f6a6d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/21f6a6d6d13dce3acfc89426221b4a6a024459df) (08-07-2026)
- Stop sieve*`reject_senders`.`created_at` from auto-updating *(api,ui)\_ [ed00ff5](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ed00ff5c0909e2bf64beaf6959ea65da09d95970) (07-07-2026)
- Avoid a Vue patch crash when swapping rspamd's chart card between skeleton and loaded state _(ui)_ [f3110fb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f3110fb9012dd26a4f6c236e11b1d1562acf6bc4) (07-07-2026)
- Keep sidebar navigation highlighted at any route depth _(ui)_ [841cf12](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/841cf1202dbab33632e42a6f4a4c5d5d368d20ec) (06-07-2026)
- Never run pre-push checks when pushing main _(husky)_ [ae6d352](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ae6d352c081d3f726ab2f29efbc701576c676267) (06-07-2026)
- Escape reserved @ in postmaster locked-message i18n string _(ui)_ [68546d0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/68546d0db05bd6f9fa0582e74e360995c1393385) (04-07-2026)
- Domain rspamd card shows recipient address instead of sender _(ui)_ [82889f0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/82889f0bf55dd035d535ff93e38fe54c141bee4b) (01-07-2026)
- Explicit Ref type in provideBreadcrumb, replace non-null injection assert _(ui)_ [61fa826](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/61fa826ab68259f19206fb86da773420acea2f36) (01-07-2026)
- Wrap onClick handlers in void-returning arrow functions to satisfy vue-tsc _(ui)_ [69a8321](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/69a83210fc09c32f18d50a32a83be61054729a27) (01-07-2026)
- Pin rspamd hostname to preserve Redis history keys across restarts _(infra)_ [1b8217c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1b8217c95881980aa7683dc1010009bd41e2d4e8) (01-07-2026)
- Lowercase domain before sidecar call, enforce single key on rotate _(dkim)_ [483fd1f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/483fd1f00b7244c6a579223eba9d5db2681e5acc) (01-07-2026)
- History*redis config, message-id field mapping, domain filter, dedicated UI page *(rspamd)\_ [9222557](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9222557f0843821050203907c12e6a1c4fa83a1c) (01-07-2026)
- Pre-push hook reads pushed commits range from git stdin _(dev)_ [6e37554](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6e37554dba07fde134e86ab273dcfd134df530c0) (01-07-2026)
- Reorder ref before reactive to satisfy define-macros-order lint rule _(ui)_ [713a396](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/713a396c809823910ad9d96ef4253e817fa47e4b) (01-07-2026)
- Strip dead vue-router volar sfc-route-blocks plugin from tsconfig _(ui)_ [7d29c7c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/7d29c7c4d633ce6ce8deeac52f5a018774af22bc) (30-06-2026)
- Wrap inviteOpen assignment in arrow fn to satisfy onClick void type _(ui)_ [5f87a83](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5f87a83ae5cf092d11303b8991f12555af1199e1) (30-06-2026)
- Uppercase AUTOROUTER to satisfy hygiene test _(changelog)_ [786818b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/786818b2d4012cbeaa7b43bfd396a682b43c1f30) (30-06-2026)
- Resolve all lint and typecheck violations for CI pipeline _(manager-ui)_ [831d3d4](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/831d3d4f69ae5ffe913a14b433761e716c842d88) (30-06-2026)
- Align CI seed + test suite with current schema and stack behavior _(ci,tests)_ [6307b73](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6307b731336d561f89a2e3630cbac894796a43fc) (30-06-2026)
- Refresh expired JWT on 401 and stop proxying /api/_nuxt_icon _(manager-ui)\_ [3c70d06](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3c70d06e777dbb599c7b5231e65ec5ee387c1fb6) (30-06-2026)
- Make roundcube optional, suite green on webmail-less stack _(tests)_ [f5d629c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f5d629c2e0c05ecef46f64db9682fd7c7cda4f25) (29-06-2026)
- Wait for postfix+dovecot logs to exist before booting _(fail2ban)_ [c6aadfd](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c6aadfd322d5489333dfeb617b85fba29e5f6537) (29-06-2026)
- Drop first-mailbox provisioning and stop quota-row stacking _(mail)_ [db4e55c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/db4e55c26987246005537c169989232b8b8baa10) (28-06-2026)
- Reserve postmaster@<domain> as inactive write-only sender _(mail)_ [99f650d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/99f650d05a49305d22db60c13894a8bd0fb98954) (28-06-2026)
- Fail2ban sshd-ddos, postfix lmdb, log perms, drop fail2ban skip _(mail)_ [81d5cdb](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/81d5cdba73e4e3ae2a2936567b265bc99fc7608e) (28-06-2026)
- Bake dhparam at build time so cold start never trips the healthcheck _(dovecot)_ [0f2ae03](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0f2ae03571cbe0091ccf11202585dbdd4298ef99) (28-06-2026)
- Enable readline editing on every prompt _(install)_ [71f522b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/71f522b334ac84dfdaf054af97249b8f5ad2aa6c) (28-06-2026)
- Wrap DKIM TXT value in double quotes in INSTALL*INFO.txt *(install)\_ [4bbec6a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4bbec6a776ccbea2e43ec1c69ea6bf981a4e1115) (28-06-2026)
- Handle Let's Encrypt rotation inside postfix and dovecot containers (inotify watcher, no host install) _(tls)_ [d497779](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d4977790def3480aa0924131d0f324fe317aef4e) (27-06-2026)
- Parse DKIM sidecar response with python3 instead of grep, emit compact JSON server-side _(install)_ [77ac92d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/77ac92d492f4d9490cd92880e9e915ea961543a2) (27-06-2026)
- Route reject/redirect/vacation bounces through a milter-free internal postfix port _(sieve)_ [e0ad745](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e0ad745a465d9ab2e0ecf1171b12f2aeefb6bc21) (27-06-2026)
- Make the Alpine container boot cleanly _(opendmarc)_ [41d0003](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/41d00033fd64a46bbf618526706dccc22927cad2) (22-05-2026)
- Records SASL Login failed from postfix only if it has a domain _(fail2ban)_ [e2c079e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e2c079e3af0b045ca5c77c79c36f95e5f2c25625) (07-02-2025)
- Supports 3 auth worker messages [6834fb2](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/6834fb2c8bfb35f626d095b7e413a49caa492e85) (07-02-2025)
- Increase test time for postfix rules _(fail2ban)_ [a37458f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a37458fbc2faf9b305b31be4e01abb276a427523) (07-02-2025)
- Excessive auth failed on legitimate connections [9551a4c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/9551a4c70cde153772fe7556a2d93d56b19a1f67) (07-02-2025)
- Allow no tls connections [e4b784d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e4b784d7530f807a7a5f3df58020556c55f281e9) (06-02-2025)
- Reduces the risk of server crashes due to the antivirus consuming too many resources on a server with too low a memory capacity [913275b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/913275ba042ef53242c7e45b642aced242c7b092) (31-01-2025)
- Removes the ban from log legitime on postfix _(fail2ban)_ [ba69f1d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ba69f1dc035a3eb6966d3a3c60978df34e1b9c10) (27-01-2025)
- Prevents bots from polluting logs with failed connection attempts _(fail2ban)_ [1422bcf](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1422bcf0b2ff5edf1cdee5ae9ddc309f45a8f615) (27-01-2025)
- Provides the possibility of rejection or acceptation of dmarc evaluation failures, by default to false (before set to true) _(opendmarc)_ [a1680ff](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/a1680ff47a99290463121db99d2aeb34e87da3fd) (27-01-2025)
- Adds recursive to copy fail2ban conf folder [f975e0e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/f975e0ebfe8f275136532ab76f8840e3d339985e) (27-01-2025)
- Add custom postfix fail2ban filter [d0716ed](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d0716edd04503663729dc3fe62792bdd367d43aa) (27-01-2025)
- Disable rspamd/greylist causing milter-reject 4.7.1 Try again later on some mails [3d43c41](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3d43c418807b5311e2827e2b336acccfd1f4345f) (27-01-2025)
- If an incoming mail has been sent by a misconfigured mail server that doesn't sign with dkim, the default server policy is to refuse, this commit allows you to set the choice to the administrator with a default value of no _(opendkim)_ [cd9217c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cd9217c587d0b1a6c165297ae7c1a9983a52ad63) (26-01-2025)
- If an incoming mail has been sent by a misconfigured mail server that doesn't sign with dkim, the default server policy is to refuse, this commit allows you to set the choice to the administrator with a default value of no _(opendkim)_ [73ad9ba](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/73ad9ba63a1cb887587ae054607585a067cdd2c7) (26-01-2025)
- If an incoming mail has been sent by a misconfigured mail server that doesn't sign with dkim, the default server policy is to refuse, this commit allows you to set the choice to the administrator with a default value of no _(opendkim)_ [1b79788](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1b79788d077e17ac864d77f7f68607d3f0419836) (26-01-2025)
- Add to environment the key data `DMARC_REPORT_HOUR` [c6ff01e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c6ff01e10c24d75de83231eaf516c106adcacf73) (26-01-2025)
- Multiple bugs before prod [63f37b3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/63f37b330e3fcbf591b5b17ae8d0a6f976931546) (26-01-2025)
- To avoid fail2ban crashing if these logs dont exist [c8c8678](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c8c86789ffa4517159075891f3c421eadd175dcb) (13-01-2025)
- Change default dmarc [2b8e062](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2b8e0620155d47b7cee279c4c7b5f036d95543e9) (13-01-2025)
- Moves part dmarc in dedicated file [156903b](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/156903bffcf06a4719324f82f29903a8f2728342) (12-01-2025)
- Move apache2 concerning rspamd web in 24-rspamd [d40d206](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d40d206397b0872e323bd2c0fafd4973616c0688) (11-01-2025)
- Opens a socket to allow applications to add content to the database during the image build [15053c3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/15053c3b5c57fa12740a5888ac6ce8c3ccaa25f6) (11-01-2025)
- Opens a socket to allow applications to add content to the database during the image build [5d96786](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/5d967867f347017f804c5c657fb0d6733971f2a6) (11-01-2025)
- Separates phpmyadmin from the apache2 module as an optional module [ec6b10c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/ec6b10c2fdb6d15c410c7658b5b10ab22ee9723f) (11-01-2025)
- Separates save spaces from folders destined to become docker volumes [cc730e7](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cc730e7e0b3ee0fcddb77ceea1fa76c87ee9d9b0) (11-01-2025)
- Ambigous name password [2733bb3](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2733bb300df0fbe82ddc9659df2f5c7d2d1493e9) (09-01-2025)
- Issue of permissions on dkim keys once created [0044931](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/00449313a0fd248cebaa7abb0eb4e35185b7aea8) (09-01-2025)
- Crash postfix boot, permission issues resolved [0bdc367](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0bdc367d2563f3c48c0ffba79451e189576404aa) (09-01-2025)
- Permissions on folders clamav, rspamd [da6dd5e](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/da6dd5eb10621db8a35a8428f4901a2b62803567) (09-01-2025)
- Transfer fail2ban log to syslog, notify ban & unban [4b759cc](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/4b759cc9977107bf6378636764dc6822bbdb991d) (08-01-2025)
- Remove mysql log from syslog and move warn mysql log in dedicated file [862dff9](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/862dff9427bd57340d6e64316e04a839dc11d4eb) (07-01-2025)
- Add roundcube table to mailuser mysql user [cb87616](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cb87616d708f3aff0dbb2f9f402556d0f0f06245) (06-01-2025)
- Syslog missing [3994d4a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/3994d4a958dca5994d4ef240aba139e3782f69d2) (03-01-2025)
- Chown errors with unknow vmail user and group [0e8679d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0e8679d3c8ec2f12d259fbd34273077c9cb21ed4) (02-01-2025)
- Default sieve rules to new user [54df54d](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/54df54d7d8f06adb9924a83a4ae7a5517b1cea70) (02-01-2025)
- Enable upstream spam flag [0a33704](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/0a337044c73962e211e47e3814dac936fca3e76d) (01-01-2025)
- Add whistlist ip to postscreen [2a3281f](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/2a3281f56d608b7dce67189a948a1eeb55e495b7) (01-01-2025)
- Sql tables numeric values with bigint [49b2e0c](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/49b2e0cf296fd7419cba8b7ed93b3c1464384168) (30-12-2024)
- Roundcube adress imap, smtp server [d783c25](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/d783c251293049950d88b6f9594c63653ae6f7b3) (30-12-2024)
- Disable IPV6 & restrictions rules & spamd missing conf [aab4630](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/aab46307a2cc2df9dc49e77a3667c5c4a877f88b) (29-12-2024)
- Sieve error on recipient autoresponses [1ec04e0](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/1ec04e01342c53033713acf05f0f8a56d22b059c) (27-12-2024)
- Hostname ambigous key by `fqdn_domain` [e9cd179](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e9cd1799f49385420e200513563d83f5a452a88d) (27-12-2024)
- Provide start ssl cert [e563a69](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/e563a69f206718818d6252616a3b958e77bfe496) (25-12-2024)

### Security

- Swagger single X-Api-Key field, remove JWT from OpenAPI security schemes _(api)_ [c9e2e27](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/c9e2e27287273ec95e53d04fa2c2c3cbd6eabaf3) (02-07-2026)
- Fail2ban host-net jails for postfix and dovecot _(security)_ [9695664](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/969566492b99ceb9cfee3ed4bac32bb477f35b32) (27-06-2026)
- Merge pull request #6 from padcmoi/feature/security-fail2ban-firewall [974519a](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/974519a4a91a0d2a44c7595a530e2f4c9fa70506) (08-01-2025)
- Merge branch 'main' into feature/security-fail2ban-firewall [cf7c1a1](https://github.com/padcmoi/simply-a-dockerized-mail-server/commit/cf7c1a1d6f9d90db6b3a71e852aeeba06668f623) (07-01-2025)
  [unreleased]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.11...HEAD
  [2.0.0-rc.11]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.10...v2.0.0-rc.11
  [2.0.0-rc.10]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.9...v2.0.0-rc.10
  [2.0.0-rc.9]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.8...v2.0.0-rc.9
  [2.0.0-rc.8]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.7...v2.0.0-rc.8
  [2.0.0-rc.7]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.6...v2.0.0-rc.7
  [2.0.0-rc.6]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.5...v2.0.0-rc.6
  [2.0.0-rc.5]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.4...v2.0.0-rc.5
  [2.0.0-rc.4]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.3...v2.0.0-rc.4
  [2.0.0-rc.3]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.2...v2.0.0-rc.3
  [2.0.0-rc.2]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/v2.0.0-rc.1...v2.0.0-rc.2
  [2.0.0-rc.1]: https://github.com/padcmoi/simply-a-dockerized-mail-server/compare/1.1.7...v2.0.0-rc.1
