#!/bin/sh
# Tell the mailbox its AUTOROUTER rule for this sender is gone, the same way
# auto-route-hooks/20-notify.sh tells it one was written. Hook 10 leaves the
# folder of the removed rule in $AUTOROUTE_STATE/removed; without that file
# nothing was removed and nothing is sent.
set -eu
export PATH="${PATH:-/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin}"

USER="${1:?recipient required}"
FROM="${2:?sender required}"

REMOVED="${AUTOROUTE_STATE:-/nonexistent}/removed"
[ -s "$REMOVED" ] || exit 0
FOLDER="$(head -n 1 "$REMOVED")"

USER_DOMAIN="${USER#*@}"
POSTMASTER="postmaster@${USER_DOMAIN}"

date_hdr="$(date -R 2>/dev/null || date)"
mid="<autoroute-undo-notice.$$.$(date +%s 2>/dev/null || echo 0)@${USER_DOMAIN}>"
APP_VERSION="$(head -n 1 /host/manager-api/VERSION 2>/dev/null | tr -d '[:space:]' || true)"
MAILER="Simply Mail Server ${APP_VERSION:-unknown}"

NOTICE="$(mktemp)"
trap 'rm -f "$NOTICE"' EXIT

cat >"$NOTICE" <<NOTICE_EOF
From: ${POSTMASTER}
To: ${USER}
Date: ${date_hdr}
Subject: Sender ${FROM} is no longer auto-routed to ${FOLDER}
Message-ID: ${mid}
X-Mailer: ${MAILER}
MIME-Version: 1.0
Content-Type: text/plain; charset=UTF-8

Hello,

You have just moved a message from ${FROM} back to your Inbox.
The filter "AUTOROUTER ${FOLDER} ${FROM}" is deleted: from now on,
every new message from this sender lands in your Inbox again instead
of ${FOLDER}.

If you want ${FROM} auto-routed again, move any message from this
sender from your Inbox to a folder that accepts auto-routing. That
single move writes the rule back.

postmaster
NOTICE_EOF

if /usr/libexec/dovecot/dovecot-lda -d "$USER" -f "$POSTMASTER" <"$NOTICE" 2>/dev/null; then
	exit 0
fi

if doveadm save -u "$USER" -m INBOX <"$NOTICE" 2>/dev/null; then
	exit 0
fi

echo "20-notify: autoroute undo notice NOT delivered to $USER (sender $FROM, folder $FOLDER)" >&2
exit 0
