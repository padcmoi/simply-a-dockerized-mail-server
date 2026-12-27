#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

COMPOSE=(docker compose -f docker-compose.roundcube.yml)

usage() {
	echo "Usage: $0 full | ui | api | ui api" >&2
	exit 1
}

[ "$#" -gt 0 ] || usage

FULL=0
SERVICES=()

for arg in "$@"; do
	case "$arg" in
	full) FULL=1 ;;
	ui) [[ " ${SERVICES[*]-} " == *" manager-ui "* ]] || SERVICES+=(manager-ui) ;;
	api) [[ " ${SERVICES[*]-} " == *" manager-api "* ]] || SERVICES+=(manager-api) ;;
	*) usage ;;
	esac
done

[ "$FULL" -eq 0 ] || [ "$#" -eq 1 ] || usage

git fetch --force --tags origin master

PUBLISHED=$(git tag --merged origin/master --list 'v*' | awk '/^v[0-9]+\.[0-9]+\.[0-9]+$/ { print substr($0, 2) }' | sort -V | tail -n 1)

# sort -V ranks 2.2.0-rc.1 above 2.2.0; with ~ in place of the dash it ranks
# it below, as semver does.
is_higher() {
	local current="${1/-rc./~rc.}" candidate="${2/-rc./~rc.}"
	[ "$current" != "$candidate" ] &&
		[ "$(printf '%s\n%s\n' "$current" "$candidate" | sort -V | tail -n 1)" = "$candidate" ]
}

# A pre-release carries a version above the published one: first the highest
# release/X.Y.Z or hotfix/X.Y.Z branch, and only when there is none the highest
# vX.Y.Z-rc.N tag.
BRANCH=""
TAG=""
VERSION="$PUBLISHED"
while read -r candidate; do
	version="${candidate#*/}"
	[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || continue
	if is_higher "$VERSION" "$version"; then
		BRANCH="$candidate"
		VERSION="$version"
	fi
done < <(git ls-remote --heads origin 'release/*' 'hotfix/*' | awk '{ sub("^refs/heads/", "", $2); print $2 }')

if [ -z "$BRANCH" ]; then
	while read -r candidate; do
		if is_higher "$VERSION" "${candidate#v}"; then
			TAG="$candidate"
			VERSION="${candidate#v}"
		fi
	done < <(git tag --list 'v*' | awk '/^v[0-9]+\.[0-9]+\.[0-9]+-rc\.[0-9]+$/')
fi

if [ -z "$BRANCH" ] && [ -z "$TAG" ]; then
	echo "No pre-release: no release/ or hotfix/ branch and no vX.Y.Z-rc.N tag carries a version above v${PUBLISHED:-none}, the one master has published. Nothing was changed." >&2
	exit 1
fi

if [ -n "$BRANCH" ]; then
	echo "Pre-release $BRANCH, above v${PUBLISHED:-none} published on master"
	# The explicit refspec also brings a branch the clone has never fetched, and
	# takes it as it is when it was rewritten and force-pushed.
	git fetch origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
	git checkout -B "$BRANCH" --track "origin/$BRANCH"
else
	echo "Pre-release $TAG, above v${PUBLISHED:-none} published on master"
	git checkout --detach "refs/tags/$TAG"
fi

if [ "$FULL" -eq 1 ]; then
	"${COMPOSE[@]}" build
	"${COMPOSE[@]}" up -d
	exit 0
fi

"${COMPOSE[@]}" build "${SERVICES[@]}"
"${COMPOSE[@]}" up -d --no-deps "${SERVICES[@]}"
