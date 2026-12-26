# AUTOROUTER

Per-sender auto-routing driven by IMAP drag-and-drop. A user moves an
inbox mail into one of their own folders, and from then on every future
mail from the same sender lands in that folder automatically.

The rules show up in Roundcube **Settings -> Filters**, named
`AUTOROUTER <folder> <sender>`, so the user can edit or delete them by
hand alongside their hand-crafted filters.

Only the folders the mailbox owner opened to auto-routing take part: see
[Folders open to auto-routing](#folders-open-to-auto-routing). Every other
folder, and every folder by default, takes a moved mail as a plain move.

## Behaviour matrix

| user action                                                                                               | effect on the AUTOROUTER rule for that sender                                                                  |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| drag mail from `INBOX` to a USER folder (e.g. `DA`)                                                       | **create** rule `AUTOROUTER DA <sender>`                                                                       |
| drag mail from `INBOX` to a USER folder not opened to auto-routing                                        | no-op: no rule, no postmaster notice; a rule the sender already has stays where it was                         |
| drag mail from `INBOX` to a USER folder when an existing rule already files that mail (e.g. `@domain`)    | no-op: no rule, no postmaster notice (see [Existing rules win](#existing-rules-win))                           |
| drag mail from `INBOX` to a different USER folder (e.g. `DF`)                                             | **update** the rule in place to `AUTOROUTER DF <sender>` -- no duplicate, no leftover from the previous folder |
| drag mail from `INBOX` to a SYSTEM folder (`Drafts`, `Sent`, `Junk`, `Trash`, `Archive`, `Keep`)          | no-op                                                                                                          |
| drag mail from a USER folder back to `INBOX`                                                              | **delete** the rule -- the rule is gone for that sender, and a postmaster notice says so                       |
| drag mail from a SYSTEM folder back to `INBOX` (e.g. Junk -> INBOX spam unblock, Trash -> INBOX undelete) | rule **kept** -- the move was for spam un-marking or undeletion, not for opting out of routing                 |
| drag user folder to user folder (e.g. `DA -> DF`)                                                         | no-op -- trigger 3 only fires when source = INBOX                                                              |
| edit / delete the rule via Roundcube Filtres                                                              | works exactly like any user-written rule                                                                       |

System folders are recognised by their IMAP name only, case-insensitively:
`INBOX`, `Drafts`, `Sent`, `Junk`, `Trash`, `Archive`, `Archives`, `Keep`.
The SPECIAL-USE flag is not consulted, so a folder a client created under
another name (`Spam`, `Sent Messages`, ...) counts as a user folder.

`Keep` is created and subscribed for every mailbox by dovecot. It stores
mail worth keeping without being an archive, so it carries no SPECIAL-USE
flag and clients do not treat it as `\Archive`.

## Architecture

```
IMAP COPY/MOVE event
     |
     v
+----------------------------------------------------------------+
| imap_sieve trigger                                             |
|   trigger 3 (`name=*, from=INBOX, causes=COPY`)                |
|     -> auto-route.sieve  -> auto-route-pipe.sh                 |
|        (skip if destination is a system folder)                |
|        -> stop here unless the destination is listed in        |
|           ~/sieve/autoroute.folders                           |
|        -> sieve-test runs the user's active script on the      |
|           moved mail; stop here if a rule already files it     |
|        -> hook 10, then hook 20 (postmaster notice)            |
|        => `# rule:[AUTOROUTER <dest> <from>]` upserted in the  |
|           user's roundcube.sieve.                              |
|                                                                |
|   trigger 4 (`name=INBOX, from=*, causes=COPY`)                |
|     -> auto-route-undo.sieve -> auto-route-undo-pipe.sh        |
|        -> hook 10, then hook 20 (postmaster notice, sent only  |
|           when hook 10 removed a rule)                         |
|        => `doveadm fetch mailbox '*' header Message-ID <id>`   |
|           recovers the source (pigeonhole fires the trigger    |
|           BEFORE the EXPUNGE that completes a MOVE, so the     |
|           original copy still exists in the source mailbox).   |
|           If every non-INBOX hit is a system folder, the rule  |
|           is kept; otherwise the matching                      |
|           `# rule:[AUTOROUTER ... <from>]` block is removed.   |
+----------------------------------------------------------------+
     |
     v
~/sieve/roundcube.sieve  -- rewritten in CRLF + Roundcube-compatible
                            format (allof, `{` on its own line,
                            tab-indented body) so the file remains
                            editable from Roundcube Filtres.
     |
     v
sievec recompiles to .svbin so the next delivery uses the updated rule
without waiting for dovecot to notice the file change.
```

## Folders open to auto-routing

The owner of a mailbox chooses, in the manager (**My space -> the
mailbox -> Auto-routing** tab), the folders that accept auto-routing; an
administrator of the domain holding `recipients:edit-recipient` does the
same from the recipient's edit page (**Auto-routing** tab). The
choice lives in the mailbox itself, `~/sieve/autoroute.folders`, one
folder per line, under the name a mail client shows (`Été/Août`, with
`/` between levels), which is also the name Dovecot hands
`auto-route-pipe.sh` for the destination. On disk the folder is
`.&AMk-t&AOk-.Ao&APs-t`: the manager decodes that modified UTF-7 before
it writes the file.

- No file, or a destination not in it: the pipe stops before anything
  else, no rule is written and no notice is sent. A mailbox upgraded
  from an earlier version has no file, so no folder takes part until
  its owner switches one on.
- A folder in the file behaves exactly as described above: create, or
  move the sender's rule to that folder.
- Undoing is not gated: moving a mail from a user folder back to
  `INBOX` still deletes the sender's rule, whatever the folder.
- Switching a folder off in the manager deletes its `AUTOROUTER` rules
  from the active script (the `PUT` carries the folder in
  `deleteRulesOf`), after a confirmation when the folder has any; its
  compiled `.svbin` is removed so Dovecot compiles the script again at
  the next delivery. Switching it back on before the save goes keeps
  them. Rules written by hand, and rules of a folder that was never
  switched on, keep filing mail whatever the file says: the file only
  decides whether a move writes or changes one.

Each folder of the list shows the number of its `AUTOROUTER` rules in a
badge. **Switch all off**, in the header of the list, switches every
folder off and deletes every `AUTOROUTER` rule of the mailbox, whatever
folder it files into, after a 10-click confirmation (one `PUT` with
`folders: []` and every such folder in `deleteRulesOf`).

A search field above the list narrows it to the folders whose name
holds what is typed, case and accents ignored (`assur` finds
`Assurance` and `Assurance/Avocat`).

A protected mailbox takes these choices too: protection freezes the
mailbox (no edit, no deletion, no new owner), while auto-routing is a
mail client setting its owner keeps changing.

## Folders renamed or deleted from a mail client

A sweep of every mailbox runs every minute in `manager-api`
(`AutorouteJanitorService`), and an open page runs the same one before
each live refresh, so a change shows within a few seconds:

- **Renamed or moved**: the folder's rules and its switch follow it to its
  new name (marker and `fileinto` rewritten). Dovecot keeps a folder's
  GUID across a rename, the `G` field heading its `dovecot-uidlist`; the
  manager remembers the GUID of every folder the rules and the enabled
  list name in `~/sieve/autoroute.guids` (`<guid>\t<name>` per line) and
  finds the folder again under its new name.
- **Deleted**, or thrown under `Trash`, `Junk`, `Deleted Messages` or
  `Deleted Items` (how Thunderbird and Apple Mail delete a folder): its
  rules are deleted and its name leaves the enabled list, where it would
  come back enabled with a new folder of that name.
- Each change is journaled as `autoroute.synced`, in the mailbox owner's
  journal, and when a rule moved or went the mailbox receives a postmaster
  notice like the hooks' ones ("Auto-routing to `<old>` now files into
  `<new>`", "Folder `<folder>` is gone: its auto-routing filters are
  deleted"), handed to the local Postfix (`AUTOROUTE_SMTP_HOST`,
  `AUTOROUTE_SMTP_PORT`).
- `INBOX` is never treated as gone; a mailbox with nothing to change is
  only read.

## One writer at a time

The Dovecot hooks that write or undo a rule and the manager (switching a
folder off, the sweep) rewrite the same active script. Each takes an
exclusive `flock` on `~/sieve/.autoroute.lock` first and keeps it until its
write is done, so none of them loses another's change. A hook waits at
most 10 s, then writes anyway rather than lose the rule; the manager gives
up after 10 s with an error. Both write a temporary file beside the script
and rename it over, so a reader sees the old script or the new one, never
half of it. Roundcube's own filter edits go through ManageSieve and are not
part of this lock.

The manager also lists every `AUTOROUTER` rule of the mailbox, sender
and folder, read from the active script; rules are still edited and
deleted from Roundcube or by moving a mail back to `INBOX`. The open
page stays live: a folder created, renamed or removed from a mail client
and a rule a move writes show up within a few seconds, without a reload
(realtime topic `recipient-autoroute:<id>`, see
[docs/manager/realtime.md](../manager/realtime.md)).

## Existing rules win

Before any hook runs, [`auto-route-pipe.sh`](../../images/dovecot/conf/sieve/bin/auto-route-pipe.sh)
asks Sieve itself whether the move is already covered. It copies the
user's active script (the one `~/.dovecot.sieve` points to) and runs
`sieve-test` on it with the **moved mail** as input. When the result
contains a `store message in folder` action, an existing rule already
files that mail at delivery time, so the orchestrator exits: no
AUTOROUTER rule is written and no postmaster notice is sent.

The check reads nothing but the Sieve script, so it sees every kind of
rule the user has: AUTOROUTER entries, Roundcube filters on an address,
on a domain, with `contains` or with a `*` pattern. It follows exactly
what Dovecot would do at delivery, in rule order.

The sender's own AUTOROUTER rule is left out of the check only while it
is still the generated form, `address :is "From" "<sender>"`. That keeps
the folder change working (`DA` then `DF` for the same sender). As soon
as the user edits that rule in Roundcube, for instance to cover a whole
domain, it counts like any other filter.

Example: a filter `From contains @messagerie.leboncoin.fr -> leboncoin`
exists. Dragging a mail from `abc123@messagerie.leboncoin.fr` into any
user folder creates nothing.

### The operator matters

A domain filter only covers the domain when its condition can match a
real address. What Roundcube writes for `From ... @pd.fr`, checked
against `toto@pd.fr` and `Toto <toto@pd.fr>`:

| Roundcube operator           | Sieve written                       | files the mail | AUTOROUTER   |
| ---------------------------- | ----------------------------------- | -------------- | ------------ |
| contains                     | `header :contains "from" "@pd.fr"`  | yes            | skipped      |
| contains (on an edited rule) | `address :contains "From" "@pd.fr"` | yes            | skipped      |
| matches `*@pd.fr`            | `address :matches "From" "*@pd.fr"` | yes            | skipped      |
| is equal to                  | `address :is "from" "@pd.fr"`       | no             | creates rule |
| matches `@pd.fr` (no `*`)    | `header :matches "from" "@pd.fr"`   | no             | creates rule |

`is equal to @pd.fr` compares the whole address, which is never just
`@pd.fr`. Such a filter files nothing at delivery either, so the
AUTOROUTER does its normal job. Use `contains` for a domain.

## Why hand-crafted rules are never touched

Both hooks key off the **marker prefix** `# rule:[AUTOROUTER `. A
user-named filter (`test123`, `Receipts`, ...) keeps its own
`# rule:[<name>]` marker and is invisible to the awk pass. Even if a
user filter happens to do `fileinto "DA"` for the same sender, the
AUTOROUTER undo trigger leaves it alone -- only entries named
`AUTOROUTER ...` are in scope.

## Why pigeonhole's source-mailbox limitation forced the doveadm hack

`imap_sieve` exposes `imap.mailbox` (= destination) but not the source
of a COPY event. The trigger config can filter by source
(`imapsieve_mailbox4_from = INBOX`) but the **sieve script** itself does
not know whether the user dragged from `Junk` (spam unblock procedure)
or from `DA` (real auto-route undo).

Workaround documented inline in
[`auto-route-undo-pipe.sh`](../../images/dovecot/conf/sieve/bin/auto-route-undo-pipe.sh):
pigeonhole fires `_name = INBOX, _causes = COPY` triggers **before** the
EXPUNGE that completes a MOVE, so the original copy still exists in the
source mailbox at trigger time. The pipe does
`doveadm fetch -u <user> mailbox '*' header Message-ID <id>`, takes
every non-INBOX hit as a candidate source, and only proceeds with the
deletion when at least one source is a user folder.

## Generated rule format

The hook writes exactly what Roundcube's `rcube_sieve_script` PHP
generator produces, so the rule shows up as a regular filter in
**Settings -> Filters**:

```
# rule:[AUTOROUTER DF padcmoi@naskot.fr]
if allof (address :is "From" "padcmoi@naskot.fr")
{
	fileinto "DF";
	stop;
}
```

CRLF line endings. `allof (...)` wrapper even for a single test (mimics
Roundcube). `{` on its own line. TAB-indented body. The `stop;` after
the fileinto prevents subsequent rules from re-classifying the message
-- combined with `sieve_before` for spam-to-junk, this is what makes the
priority order documented in [delivery/](../delivery/README.md) hold.

## Visible from Roundcube

Once a rule is upserted, the user sees it in **Settings -> Filters**
under the active script (typically `roundcube`). The name is the marker
text -- `AUTOROUTER DF padcmoi@naskot.fr` -- which makes "what does this
do" obvious at a glance. The user can:

- **edit** it via the form -- our hooks will continue to update it on
  future drag events as long as the marker prefix stays `AUTOROUTER`.
- **delete** it via the trash icon -- the next drag from INBOX to a user
  folder re-creates it.
- **rename** the rule -- once the `AUTOROUTER` marker is gone the rule
  becomes a normal user filter, our hooks no longer touch it.

## How to debug

- `docker exec mail-dovecot cat /var/mail/vhosts/<domain>/<user>/sieve/roundcube.sieve`
  -- the source of truth.
- `docker exec mail-dovecot tail -f /var/log/mail/dovecot.log` -- look
  for `sieve:` lines mentioning `pipe`/`auto-route`.
- The hooks call `sievec` to recompile after every change; if recompile
  fails, the dovecot log will show the syntax error.
- To see what the existence check sees, run the same probe by hand:

  ```
  docker exec mail-dovecot sh -c 'printf "From: sender@example.com\nSubject: probe\n\nbody\n" > /tmp/probe.eml && chmod 644 /tmp/probe.eml && su -s /bin/sh vmail -c "sieve-test /var/mail/vhosts/<domain>/<user>/sieve/roundcube.sieve /tmp/probe.eml"'
  ```

  `store message in folder: <folder>` under `Performed actions` means
  the AUTOROUTER will skip that sender.

- Manual unit test:

  ```
  docker exec -i mail-dovecot /usr/local/lib/dovecot/sieve/auto-route-pipe.sh user@example.com DA <<EOF
  From: sender@example.com
  Subject: probe

  body
  EOF
  ```

## How it is tested

See [tests/05-autorouter.sh](../../tests/05-autorouter.sh). Every
behaviour (create, update, undo from user folder, keep on system
folder for Junk/Trash/Drafts/Archive, no rule for a folder left off)
has a dedicated check. The fixtures open `DA` and `DF` to
auto-routing. The
existence check has no automated check yet; it was verified by hand on
a live mailbox with `contains`, `matches` and `is equal to` filters.
