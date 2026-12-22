#!/usr/bin/env bash
set -uo pipefail

SETTINGS_DIR=/var/lib/postfix-managed/settings
SETTINGS_FILE="$SETTINGS_DIR/settings.json"
CREDENTIALS_FILE="$SETTINGS_DIR/relay-credentials.json"
STATUS_DIR=/var/lib/postfix-managed/status
STATUS_FILE="$STATUS_DIR/status.json"
TEMPLATE_DIR=/etc/postfix-bounce
CONF_DIR=/etc/postfix
BOUNCE_FILE="$CONF_DIR/bounce.cf"
BACKUP_DIR="$CONF_DIR/.managed-backup"
DOMAINS_SQL="$CONF_DIR/sql/mysql-virtual-domains.cf"
DOMAINS_MAP="mysql:$DOMAINS_SQL"
# Holds the relay keys: 0600, removed in local mode.
RELAY_SASL="$CONF_DIR/relay_sasl_passwd"
RELAY_TLS="$CONF_DIR/relay_tls_policy"
RELAY_SQL="$CONF_DIR/sql/mysql-sender-relay.cf"
RELAY_FILES=("$RELAY_SASL" "$RELAY_SASL.lmdb" "$RELAY_TLS" "$RELAY_TLS.lmdb" "$RELAY_SQL")
RELAY_PARAMETERS=(
	sender_dependent_default_transport_maps
	smtp_sasl_auth_enable
	smtp_sasl_password_maps
	smtp_sasl_security_options
	smtp_sasl_tls_security_options
	smtp_tls_policy_maps
)
DEFAULTS='{"version":0,"bounceSenderLocal":"mailer-daemon","bounceSenderDomain":"","delayWarningHours":0,"maximalQueueLifetimeDays":3,"outboundMode":"local","relays":[]}'
TAG="settings-watcher[postfix]"
RETRY_FILE=/tmp/settings-watcher.retry

log() { printf "%s %s\n" "$TAG" "$*"; }

now() { date -u +%Y-%m-%dT%H:%M:%SZ; }

previous() { jq -r "$1 // empty" "$STATUS_FILE" 2>/dev/null; }

# Read from main.cf, so a refused or rolled back version reports what is really in force.
running_mode() {
	if [ -n "$(postconf -h sender_dependent_default_transport_maps 2>/dev/null)" ]; then
		echo relay
	else
		echo local
	fi
}

write_status() {
	local version="$1" applied="$2" applied_at="$3" error="$4"
	mkdir -p "$STATUS_DIR"
	jq -n \
		--argjson version "$version" \
		--argjson applied "$applied" \
		--arg appliedAt "$applied_at" \
		--arg error "$error" \
		--arg checkedAt "$(now)" \
		--arg mode "$(running_mode)" \
		'{version: $version, appliedVersion: $applied, appliedAt: (if $appliedAt == "" then null else $appliedAt end), error: (if $error == "" then null else $error end), checkedAt: $checkedAt, outboundMode: $mode}' \
		>"$STATUS_FILE.tmp" && chmod 0644 "$STATUS_FILE.tmp" && mv "$STATUS_FILE.tmp" "$STATUS_FILE"
}

# A 2.0 settings file has no outbound keys: local.
mode_of() { jq -r '.outboundMode // "local"' "$1"; }

# Restarting every container at once starts Postfix before MariaDB answers:
# a lookup that fails is not a domain that is missing.
hosted() {
	local domain="$1" found errors
	errors=$(mktemp)
	found=$(postmap -q "$domain" "$DOMAINS_MAP" 2>"$errors")
	if [ "$found" = "1" ]; then
		rm -f "$errors"
		return 0
	fi
	if [ -s "$errors" ]; then
		head -n 1 "$errors"
		rm -f "$errors"
		return 2
	fi
	rm -f "$errors"
	return 1
}

validate() {
	local file="$1" extra domain lookup
	if ! jq -e 'type == "object"' "$file" >/dev/null 2>&1; then
		echo "the settings file is not a JSON object"
		return 1
	fi
	extra=$(jq -r 'keys - ["version","bounceSenderLocal","bounceSenderDomain","delayWarningHours","maximalQueueLifetimeDays","outboundMode","relays"] | join(", ")' "$file")
	if [ -n "$extra" ]; then
		echo "unknown settings: $extra"
		return 1
	fi
	if ! jq -e '
		(.version | type == "number" and . == floor and . >= 0)
		and (.bounceSenderLocal | type == "string" and length <= 64 and test("^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$") and (test("\\.\\.") | not))
		and (.bounceSenderDomain | type == "string" and (. == "" or (length <= 253 and test("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$"))))
		and (.delayWarningHours | type == "number" and . == floor and . >= 0 and . <= 24)
		and (.maximalQueueLifetimeDays | type == "number" and . == floor and . >= 1 and . <= 5)
		and (.delayWarningHours < .maximalQueueLifetimeDays * 24)
	' "$file" >/dev/null 2>&1; then
		echo "a setting is missing or outside its allowed range"
		return 1
	fi
	if ! jq -e '
		((.outboundMode // "local") | . == "local" or . == "relay")
		and ((.relays // []) | type == "array" and length <= 5 and all(.[];
			type == "object"
			and ((keys - ["host","port","username"]) | length == 0)
			and (.host | type == "string" and length <= 253 and test("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$"))
			and (.port | type == "number" and . == floor and . >= 1 and . <= 65535 and . != 465)
			and (.username | type == "string" and length >= 1 and length <= 255 and test("^[^\\s:[:cntrl:]]+$"))
		))
		and ([(.relays // [])[] | "\(.host):\(.port)"] | length == (unique | length))
		and ((.outboundMode // "local") == "local" or ((.relays // []) | length >= 1))
	' "$file" >/dev/null 2>&1; then
		echo "the outbound mode or a relay is missing or outside its allowed range"
		return 1
	fi
	domain=$(jq -r '.bounceSenderDomain' "$file")
	if [ -n "$domain" ]; then
		lookup=$(hosted "$domain")
		case $? in
		0) ;;
		2)
			echo "the hosted domains could not be read yet, tried again in a few seconds: $lookup"
			return 2
			;;
		*)
			echo "$domain is not an active domain hosted on this server"
			return 1
			;;
		esac
	fi
	if [ "$(mode_of "$file")" = "relay" ]; then
		validate_credentials "$file" || return 1
	fi
}

# Keys left over from another version or relay list would go to the wrong host.
validate_credentials() {
	local file="$1"
	if [ ! -f "$CREDENTIALS_FILE" ]; then
		echo "the relay credentials file is missing"
		return 1
	fi
	if ! jq -e --slurpfile settings "$file" '
		type == "object"
		and .version == $settings[0].version
		and (.relays | type == "array")
		and ([.relays[] | {host, port, username}] == [$settings[0].relays[] | {host, port, username}])
		and all(.relays[]; .password | type == "string" and length >= 1 and length <= 512 and (test("[[:cntrl:]]") | not))
	' "$CREDENTIALS_FILE" >/dev/null 2>&1; then
		echo "the relay credentials do not match the relays of this version"
		return 1
	fi
}

backup() {
	local path
	rm -rf "$BACKUP_DIR"
	mkdir -p "$BACKUP_DIR"
	chmod 0700 "$BACKUP_DIR"
	cp -p "$CONF_DIR/main.cf" "$BACKUP_DIR/main.cf"
	[ ! -f "$BOUNCE_FILE" ] || cp -p "$BOUNCE_FILE" "$BACKUP_DIR/bounce.cf"
	for path in "${RELAY_FILES[@]}"; do
		[ ! -f "$path" ] || cp -p "$path" "$BACKUP_DIR/$(basename "$path")"
	done
}

restore() {
	local path
	cp -p "$BACKUP_DIR/main.cf" "$CONF_DIR/main.cf"
	if [ -f "$BACKUP_DIR/bounce.cf" ]; then
		cp -p "$BACKUP_DIR/bounce.cf" "$BOUNCE_FILE"
	else
		rm -f "$BOUNCE_FILE"
	fi
	for path in "${RELAY_FILES[@]}"; do
		if [ -f "$BACKUP_DIR/$(basename "$path")" ]; then
			cp -p "$BACKUP_DIR/$(basename "$path")" "$path"
		else
			rm -f "$path"
		fi
	done
}

configure() {
	local file="$1" local_part domain delay lifetime sender
	IFS='|' read -r local_part domain delay lifetime < <(
		jq -r '[.bounceSenderLocal, .bounceSenderDomain, .delayWarningHours, .maximalQueueLifetimeDays] | map(tostring) | join("|")' "$file"
	)
	sender="mailer-daemon"
	[ -z "$domain" ] || sender="${local_part}@${domain}"
	sed "s/__SENDER__/${sender}/g" "$TEMPLATE_DIR/bounce.cf" >"$BOUNCE_FILE.tmp" || return 1
	mv "$BOUNCE_FILE.tmp" "$BOUNCE_FILE"
	postconf -e "bounce_template_file = $BOUNCE_FILE" || return 1
	postconf -e "delay_warning_time = ${delay}h" "maximal_queue_lifetime = ${lifetime}d" || return 1
	if [ "$(mode_of "$file")" = "relay" ]; then
		configure_relay "$file"
	else
		configure_local
	fi
}

configure_local() {
	postconf -X "${RELAY_PARAMETERS[@]}" || return 1
	rm -f "${RELAY_FILES[@]}"
}

# Only hosted senders are relayed: bounces and outside forwards go direct, a relay would refuse them.
configure_relay() {
	local file="$1" nexthops
	nexthops=$(jq -r '[.relays[] | "[\(.host)]:\(.port)"] | join(", ")' "$file") || return 1

	(umask 077 && jq -r '.relays[] | "[\(.host)]:\(.port) \(.username):\(.password)"' "$CREDENTIALS_FILE" >"$RELAY_SASL.tmp") || return 1
	mv "$RELAY_SASL.tmp" "$RELAY_SASL"
	chmod 0600 "$RELAY_SASL"
	postmap "lmdb:$RELAY_SASL" || return 1
	chmod 0600 "$RELAY_SASL.lmdb"

	jq -r '.relays[] | "[\(.host)]:\(.port) encrypt"' "$file" >"$RELAY_TLS.tmp" || return 1
	mv "$RELAY_TLS.tmp" "$RELAY_TLS"
	postmap "lmdb:$RELAY_TLS" || return 1

	# Host names were validated against a strict pattern: safe inside the literal.
	{
		grep -vE '^[[:space:]]*query[[:space:]]*=' "$DOMAINS_SQL"
		printf "query    = SELECT 'smtp:%s' FROM virtual_domains WHERE domain='%%d' AND active=1\n" "$nexthops"
	} >"$RELAY_SQL.tmp" || return 1
	chmod "$(stat -c %a "$DOMAINS_SQL")" "$RELAY_SQL.tmp"
	mv "$RELAY_SQL.tmp" "$RELAY_SQL"

	postconf -e \
		"sender_dependent_default_transport_maps = mysql:$RELAY_SQL" \
		"smtp_sasl_auth_enable = yes" \
		"smtp_sasl_password_maps = lmdb:$RELAY_SASL" \
		"smtp_sasl_security_options = noanonymous" \
		"smtp_sasl_tls_security_options = noanonymous" \
		"smtp_tls_policy_maps = lmdb:$RELAY_TLS" || return 1
	log "outbound mail of the hosted domains goes through $nexthops"
}

apply() {
	local running="$1" file version error refused output applied applied_at
	file="$SETTINGS_FILE"
	if [ ! -f "$file" ]; then
		file=$(mktemp)
		echo "$DEFAULTS" >"$file"
	fi
	version=$(jq -r '.version // 0' "$file" 2>/dev/null)
	[[ "$version" =~ ^[0-9]+$ ]] || version=0
	if [ "$running" = "yes" ]; then
		applied=$(previous .appliedVersion)
		applied_at=$(previous .appliedAt)
	fi
	[[ "${applied:-}" =~ ^[0-9]+$ ]] || applied=0

	rm -f "$RETRY_FILE"
	error=$(validate "$file")
	refused=$?
	if [ "$refused" -ne 0 ]; then
		log "settings version $version refused: $error"
		write_status "$version" "$applied" "${applied_at:-}" "$error"
		[ "$refused" -eq 2 ] && : >"$RETRY_FILE"
		[ "$file" = "$SETTINGS_FILE" ] || rm -f "$file"
		return 1
	fi

	backup
	if ! configure "$file" || ! output=$({ postfix check && postconf -b >/dev/null; } 2>&1); then
		restore
		error="${output:-postconf could not write the settings}"
		log "settings version $version rolled back: $error"
		write_status "$version" "$applied" "${applied_at:-}" "$error"
		[ "$file" = "$SETTINGS_FILE" ] || rm -f "$file"
		return 1
	fi
	[ "$file" = "$SETTINGS_FILE" ] || rm -f "$file"

	if [ "$running" = "yes" ] && postfix status >/dev/null 2>&1; then
		if ! output=$(postfix reload 2>&1); then
			restore
			postfix reload >/dev/null 2>&1
			log "settings version $version rolled back, reload failed: $output"
			write_status "$version" "$applied" "${applied_at:-}" "$output"
			return 1
		fi
	fi
	rm -rf "$BACKUP_DIR"
	log "settings version $version applied"
	write_status "$version" "$version" "$(now)" ""
}

checksum() { sha256sum "$SETTINGS_FILE" 2>/dev/null | cut -d' ' -f1; }

if [ "${1:-}" = "apply" ]; then
	apply no
	exit 0
fi

mkdir -p "$SETTINGS_DIR"
last=$(checksum)
log "watching $SETTINGS_FILE"
while :; do
	wait_s=60
	[ -f "$RETRY_FILE" ] && wait_s=5
	inotifywait -q -t "$wait_s" -e close_write,moved_to,delete "$SETTINGS_DIR" >/dev/null 2>&1
	sleep 1
	current=$(checksum)
	if [ "$current" != "$last" ] || [ -f "$RETRY_FILE" ]; then
		apply yes
		last="$current"
	fi
done
