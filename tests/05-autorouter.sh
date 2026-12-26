#!/usr/bin/env bash
# AUTOROUTER (imap_sieve triggers 3 + 4):
#   * INBOX -> user folder       => upsert AUTOROUTER rule
#   * user folder -> INBOX       => delete the rule, postmaster notice
#   * system folder -> INBOX     => keep the rule (Junk unblock, undelete,
#                                   unarchive, draft-edit, all left alone)
#   * INBOX -> folder not in sieve/autoroute.folders => no rule, an existing
#                                   rule for the sender stays where it was
#   * a rule write waits for the mailbox's lock (sieve/.autoroute.lock), the
#                                   one the manager takes, and leaves no temp file
#   * manager side (skipped without mail-manager-api): switching a folder off
#     deletes its rules, switching all off deletes every rule, a folder renamed
#     from a mail client keeps its rules under its new name, one thrown into the
#     Trash loses them, and the sweep removes the rules of a deleted folder,
#     journals it and sends the mailbox a postmaster notice

t_autorouter_create() {
  section "AUTOROUTER triggers"
  docker exec mail-dovecot sh -c "echo > /var/mail/vhosts/${TEST_DOMAIN}/at4/sieve/roundcube.sieve && rm -f /var/mail/vhosts/${TEST_DOMAIN}/at4/sieve/roundcube.svbin && chown vmail:vmail /var/mail/vhosts/${TEST_DOMAIN}/at4/sieve/roundcube.sieve" >/dev/null 2>&1
  inject_mail at4 INBOX "autoroute-victim@example.com" "autoroute-c-$$"
  imap_move at4 INBOX DA >/dev/null 2>&1 || true
  local hit=0
  for _ in $(seq 1 10); do
    if sieve_script at4 | grep -q 'AUTOROUTER DA autoroute-victim@example.com'; then hit=1; break; fi
    sleep 1
  done
  if [[ $hit -eq 1 ]]; then
    pass "autorouter.create" "rule created INBOX->DA"
  else
    fail "autorouter.create" "rule not written; script: $(sieve_script at4 | tr '\n' '|')"
  fi
}

t_autorouter_update() {
  inject_mail at4 INBOX "autoroute-victim@example.com" "autoroute-u-$$"
  imap_move at4 INBOX DF >/dev/null 2>&1 || true
  local has_df=0 has_da=0
  for _ in $(seq 1 10); do
    sieve_script at4 | grep -q 'AUTOROUTER DF autoroute-victim@example.com' && has_df=1 || true
    sieve_script at4 | grep -q 'AUTOROUTER DA autoroute-victim@example.com' && has_da=1 || true
    [[ $has_df -eq 1 && $has_da -eq 0 ]] && break
    sleep 1
  done
  if [[ $has_df -eq 1 && $has_da -eq 0 ]]; then
    pass "autorouter.update" "rule moved DA -> DF without duplicate"
  else
    fail "autorouter.update" "DF=$has_df DA=$has_da; script: $(sieve_script at4 | tr '\n' '|')"
  fi
}

t_autorouter_undo_user_folder() {
  inject_mail at4 DF "autoroute-victim@example.com" "autoroute-undo-$$"
  imap_move at4 DF INBOX >/dev/null 2>&1 || true
  local cleared=0
  for _ in $(seq 1 10); do
    sieve_script at4 | grep -q 'AUTOROUTER .* autoroute-victim@example.com' || { cleared=1; break; }
    sleep 1
  done
  if [[ $cleared -eq 1 ]]; then
    pass "autorouter.undo_user" "DF -> INBOX removed the rule"
  else
    fail "autorouter.undo_user" "rule still present"
  fi
  local notified=0
  for _ in $(seq 1 10); do
    undo_notices at4 "autoroute-victim@example.com is no longer auto-routed to DF" | grep -q '^1$' && {
      notified=1
      break
    }
    sleep 1
  done
  if [[ $notified -eq 1 ]]; then
    pass "autorouter.undo_user.notice" "one notice: no longer auto-routed to DF"
  else
    fail "autorouter.undo_user.notice" "notices: $(undo_notices at4 'is no longer auto-routed')"
  fi
}

# How many undo notices whose subject holds $2 sit in the mailbox's INBOX.
undo_notices() {
  docker exec mail-dovecot doveadm fetch -u "$(email_of "$1")" "hdr.subject" mailbox INBOX all 2>/dev/null |
    grep -cF "$2" || true
}

t_autorouter_keep_on_system_source() {
  inject_mail at4 INBOX "autoroute-victim@example.com" "autoroute-recreate-$$"
  imap_move at4 INBOX DA >/dev/null 2>&1 || true
  sleep 2
  local before
  before=$(undo_notices at4 "is no longer auto-routed")
  for src in Junk Trash Drafts Archive; do
    inject_mail at4 "$src" "autoroute-victim@example.com" "autoroute-sys-$src-$$" "X-Spam-Flag: YES"
    imap_move at4 "$src" INBOX >/dev/null 2>&1 || true
    sleep 1
    if sieve_script at4 | grep -q 'AUTOROUTER DA autoroute-victim@example.com'; then
      pass "autorouter.keep_on.$src" "rule preserved"
    else
      fail "autorouter.keep_on.$src" "rule wrongly deleted by $src -> INBOX"
      inject_mail at4 INBOX "autoroute-victim@example.com" "autoroute-reseed-$src-$$"
      imap_move at4 INBOX DA >/dev/null 2>&1 || true
      sleep 1
    fi
  done
  if [[ $(undo_notices at4 "is no longer auto-routed") -eq $before ]]; then
    pass "autorouter.keep_on.no_notice" "no undo notice for a rule kept"
  else
    fail "autorouter.keep_on.no_notice" "an undo notice was sent while the rule stayed"
  fi
}

t_autorouter_folder_not_enabled() {
  docker exec mail-dovecot doveadm mailbox create -u "$(email_of at4)" -s DN >/dev/null 2>&1 || true
  inject_mail at4 INBOX "autoroute-closed@example.com" "autoroute-closed-$$"
  imap_move at4 INBOX DN >/dev/null 2>&1 || true
  inject_mail at4 INBOX "autoroute-victim@example.com" "autoroute-closed-victim-$$"
  imap_move at4 INBOX DN >/dev/null 2>&1 || true
  sleep 3
  if sieve_script at4 | grep -q 'AUTOROUTER .* autoroute-closed@example.com'; then
    fail "autorouter.folder_not_enabled" "rule written for a folder left off"
  else
    pass "autorouter.folder_not_enabled" "INBOX -> DN wrote no rule"
  fi
  if sieve_script at4 | grep -q 'AUTOROUTER DA autoroute-victim@example.com'; then
    pass "autorouter.folder_not_enabled.keeps_rule" "the DA rule stayed"
  else
    fail "autorouter.folder_not_enabled.keeps_rule" "script: $(sieve_script at4 | tr '\n' '|')"
  fi
}

t_autorouter_lock() {
  local sieve="/var/mail/vhosts/${TEST_DOMAIN}/at4/sieve"
  docker exec -d mail-dovecot sh -c "exec 9>>${sieve}/.autoroute.lock; flock -x 9; sleep 4"
  sleep 1
  inject_mail at4 INBOX "autoroute-locked@example.com" "autoroute-lock-$$"
  local start=$SECONDS
  imap_move at4 INBOX DA >/dev/null 2>&1 || true
  local hit=0
  for _ in $(seq 1 10); do
    if sieve_script at4 | grep -q 'AUTOROUTER DA autoroute-locked@example.com'; then hit=1; break; fi
    sleep 1
  done
  local waited=$((SECONDS - start))
  if [[ $hit -eq 1 && $waited -ge 2 ]]; then
    pass "autorouter.lock.waits" "the rule was written once the lock was released (${waited}s)"
  else
    fail "autorouter.lock.waits" "written=$hit after ${waited}s while the lock was held for 3s"
  fi
  local leftovers
  leftovers=$(docker exec mail-dovecot sh -c "ls -A ${sieve} | grep '^\.autoroute\.' | grep -vx '\.autoroute\.lock'" 2>/dev/null || true)
  if [[ -z "$leftovers" ]]; then
    pass "autorouter.lock.no_temp_files" "no temporary file left beside the script"
  else
    fail "autorouter.lock.no_temp_files" "left: $leftovers"
  fi
}

# Runs $1 against the AutorouteService the running manager-api ships, on at4.
autoroute_manager() {
  docker exec -e MD="${TEST_DOMAIN}/at4/" mail-manager-api node -e "
const { AutorouteService } = require('/app/dist/core/autoroute/autoroute.service.js');
const svc = new AutorouteService();
(async () => { $1 })().catch((e) => { console.log('ERR ' + e.message); process.exit(1); });" 2>>"$LOG_FILE"
}

rule_folders() {
  sieve_script at4 | tr -d '\r' | sed -n 's/^# rule:\[AUTOROUTER \(.*\) [^ ]*\]$/\1/p' | sort -u | tr '\n' ' '
}

# A rule for $2 into folder $1, written the way a user writes one: a move.
autoroute_seed() {
  docker exec mail-dovecot doveadm mailbox create -u "$(email_of at4)" "$1" >/dev/null 2>&1 || true
  inject_mail at4 INBOX "$2" "autoroute-seed-$1-$$"
  imap_move at4 INBOX "$1" >/dev/null 2>&1 || true
  for _ in $(seq 1 10); do
    sieve_script at4 | grep -q "AUTOROUTER $1 $2" && return 0
    sleep 1
  done
  return 1
}

t_autorouter_manager() {
  if [[ "$(docker inspect -f '{{.State.Running}}' mail-manager-api 2>/dev/null)" != "true" ]]; then
    skip "autorouter.manager" "mail-manager-api is not running"
    return
  fi
  local sieve="/var/mail/vhosts/${TEST_DOMAIN}/at4/sieve"

  autoroute_manager "await svc.setEnabledFolders(process.env.MD, ['DF'], ['DA']);" >/dev/null
  if [[ " $(rule_folders) " != *" DA "* ]] && [[ "$(docker exec mail-dovecot cat ${sieve}/autoroute.folders 2>/dev/null)" == "DF" ]]; then
    pass "autorouter.manager.switch_off" "switching DA off deleted its rules, DF stays on"
  else
    fail "autorouter.manager.switch_off" "rules in: $(rule_folders)"
  fi

  autoroute_manager "await svc.setEnabledFolders(process.env.MD, ['DA', 'DF']);" >/dev/null
  autoroute_seed DA "autoroute-all@example.com" || true
  autoroute_manager "const s = await svc.state(process.env.MD); await svc.setEnabledFolders(process.env.MD, [], [...new Set(s.rules.map((r) => r.folder))]);" >/dev/null
  if [[ -z "$(rule_folders)" ]] && ! docker exec mail-dovecot test -e "${sieve}/autoroute.folders"; then
    pass "autorouter.manager.switch_all_off" "every folder off, no AUTOROUTER rule left"
  else
    fail "autorouter.manager.switch_all_off" "rules in: $(rule_folders)"
  fi

  docker exec mail-dovecot doveadm mailbox create -u "$(email_of at4)" DR DT DG >/dev/null 2>&1 || true
  autoroute_manager "await svc.setEnabledFolders(process.env.MD, ['DR', 'DT', 'DG']);" >/dev/null
  autoroute_seed DR "autoroute-rename@example.com" || true
  autoroute_seed DT "autoroute-trash@example.com" || true
  autoroute_seed DG "autoroute-gone@example.com" || true
  autoroute_manager "await svc.prune(process.env.MD);" >/dev/null

  docker exec mail-dovecot doveadm mailbox rename -u "$(email_of at4)" DR DR2 >/dev/null 2>&1
  docker exec mail-dovecot doveadm mailbox rename -u "$(email_of at4)" DT Trash/DT >/dev/null 2>&1
  autoroute_manager "await svc.prune(process.env.MD);" >/dev/null
  if sieve_script at4 | tr -d '\r' | grep -qE '^[[:space:]]*fileinto "DR2";$' && [[ " $(rule_folders) " == *" DR2 "* ]] &&
    docker exec mail-dovecot grep -qx DR2 "${sieve}/autoroute.folders"; then
    pass "autorouter.manager.rename_follows" "DR renamed DR2 kept its rule and its switch"
  else
    fail "autorouter.manager.rename_follows" "rules in: $(rule_folders)"
  fi
  printf 'From: autoroute-rename@example.com\r\nTo: %s\r\nSubject: autoroute-renamed-%s\r\n\r\nx\r\n' "$(email_of at4)" "$$" |
    docker exec -i mail-dovecot /usr/libexec/dovecot/dovecot-lda -d "$(email_of at4)" -f autoroute-rename@example.com >/dev/null 2>&1
  if mailbox_has_subject at4 DR2 "autoroute-renamed-$$"; then
    pass "autorouter.manager.rename_delivers" "a new mail from the sender lands in DR2"
  else
    fail "autorouter.manager.rename_delivers" "the mail did not land in DR2"
  fi
  if [[ " $(rule_folders) " != *"DT"* ]]; then
    pass "autorouter.manager.trash_deletes" "DT thrown into the Trash lost its rule"
  else
    fail "autorouter.manager.trash_deletes" "rules in: $(rule_folders)"
  fi

  docker exec mail-dovecot doveadm mailbox delete -u "$(email_of at4)" DG >/dev/null 2>&1
  local gone=0
  for _ in $(seq 1 80); do
    [[ " $(rule_folders) " != *" DG "* ]] && { gone=1; break; }
    sleep 1
  done
  if [[ $gone -eq 1 ]]; then
    pass "autorouter.manager.sweep_deletes" "the sweep deleted the rule of DG"
  else
    fail "autorouter.manager.sweep_deletes" "rules in: $(rule_folders)"
  fi
  local noticed=0
  for _ in $(seq 1 15); do
    undo_notices at4 "Folder DG is gone" | grep -q '^1$' && { noticed=1; break; }
    sleep 1
  done
  if [[ $noticed -eq 1 ]]; then
    pass "autorouter.manager.sweep_notice" "one postmaster notice: Folder DG is gone"
  else
    fail "autorouter.manager.sweep_notice" "notices: $(undo_notices at4 'is gone')"
  fi
  local journaled
  journaled=$(docker exec -i mail-mariadb mariadb -uroot -p"$DB_ROOT_PASSWORD" mailserver -N -e \
    "SELECT COUNT(*) FROM activity_log WHERE action = 'autoroute.synced' AND entity_label = '$(email_of at4)' AND details LIKE '%DG%'" 2>/dev/null)
  if [[ "$journaled" -ge 1 ]]; then
    pass "autorouter.manager.sweep_journal" "journaled as autoroute.synced"
  else
    fail "autorouter.manager.sweep_journal" "no autoroute.synced line for $(email_of at4)"
  fi
  docker exec -i mail-mariadb mariadb -uroot -p"$DB_ROOT_PASSWORD" mailserver -e \
    "DELETE FROM activity_log WHERE action = 'autoroute.synced' AND entity_label = '$(email_of at4)'" >>"$LOG_FILE" 2>&1
}

t_autorouter_create
t_autorouter_update
t_autorouter_undo_user_folder
t_autorouter_keep_on_system_source
t_autorouter_folder_not_enabled
t_autorouter_lock
t_autorouter_manager
