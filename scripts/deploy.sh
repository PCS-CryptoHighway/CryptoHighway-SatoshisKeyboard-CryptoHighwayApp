#!/usr/bin/env bash
#
# Web deploy: the game at cryptohighway.app/fun and /ranked, served by the game server (Server src/features/sk-web).
#
#   bash scripts/deploy.sh --dry-run   gates + build + artefact checks; touches no server
#   bash scripts/deploy.sh             the same, then rsync to web/dist.new and swap on the server
#
# Production deploys are the Reader's (M8). This script never pushes, never merges, never builds on the server.
#
# The build happens here, never on the server (the Server's deploy.sh records why: a 911 MB machine, three OOM
# outages). The server only receives dist/ by rsync and swaps directories; the old build lives until the new
# one is proven (scripts/lib/web-activate.sh). The server needs no restart: it reads the directory per request.
#
# Required: VITE_SK_API_BASE — where the page finds the game server's API. It is baked into the bundle at build
# time, so it must be given here, deliberately: '' means same origin (the page and the API on one host),
# 'https://api.cryptohighway.app' means the API host. '/sk-api' is the dev proxy and is refused.
#
# Optional overrides: SK_DEPLOY_SERVER, SK_DEPLOY_PEM, SK_DEPLOY_REMOTE_DIR (defaults match the Server's deploy.sh).
set -euo pipefail

SERVER="${SK_DEPLOY_SERVER:-ubuntu@api.cryptohighway.app}"
PEM="${SK_DEPLOY_PEM:-$HOME/.ssh/cryptohighway-server.pem}"
REMOTE_DIR="${SK_DEPLOY_REMOTE_DIR:-/home/ubuntu/CryptoHighwayServer}"
REMOTE_WEB="$REMOTE_DIR/web"

DRY=0
case "${1:-}" in
  --dry-run) DRY=1 ;;
  '') ;;
  *) echo "usage: bash scripts/deploy.sh [--dry-run]"; exit 2 ;;
esac

cd "$(dirname "$0")/.."

echo "== 1/6 clean tree, merged commit =="
if [ -n "$(git status --porcelain)" ]; then
  echo "!! Uncommitted changes. The deployed build must name a commit, not a working tree."
  exit 1
fi
SHA="$(git rev-parse HEAD)"
git fetch -q origin main
if ! git merge-base --is-ancestor "$SHA" origin/main; then
  if [ "$DRY" -eq 1 ]; then
    echo "   · $SHA is not on origin/main yet (allowed in --dry-run only)"
  else
    echo "!! $SHA is not on origin/main. Only merged code is deployed; merging to main is the Reader's."
    exit 1
  fi
fi
echo "   · commit $SHA"

echo "== 2/6 API address =="
if [ -z "${VITE_SK_API_BASE+set}" ]; then
  echo "!! VITE_SK_API_BASE is not set. Give it deliberately: '' (same origin) or the API host, e.g."
  echo "!!   VITE_SK_API_BASE=https://api.cryptohighway.app bash scripts/deploy.sh"
  exit 1
fi
case "$VITE_SK_API_BASE" in
  /sk-api*) echo "!! '/sk-api' is the dev proxy; a deployed build has no proxy."; exit 1 ;;
  ''|https://*) ;;
  *) echo "!! VITE_SK_API_BASE must be '' or an https:// address (got '$VITE_SK_API_BASE')."; exit 1 ;;
esac
export VITE_SK_API_BASE
echo "   · VITE_SK_API_BASE='${VITE_SK_API_BASE}'"

echo "== 3/6 tests =="
npm test

echo "== 4/6 build =="
rm -rf dist
SK_BUILD_SHA="$SHA" npm run build > /tmp/sk-web-build.log 2>&1 || { echo "!! BUILD BROKEN:"; tail -30 /tmp/sk-web-build.log; exit 1; }

echo "== 5/6 artefact =="
fail() { echo "!! $1 — nothing is sent."; exit 1; }
[ -f dist/index.html ] || fail "dist/index.html missing"
[ -f dist/version.json ] || fail "dist/version.json missing"
STAMP="$(sed -n 's/.*"sha":"\([^"]*\)".*/\1/p' dist/version.json)"
[ "$STAMP" = "$SHA" ] || fail "dist/version.json names '$STAMP', not $SHA"
grep -q "name=\"sk-build\" content=\"$SHA\"" dist/index.html || fail "index.html does not name $SHA"
grep -rqF "$SHA" dist/assets || fail "the bundle does not carry $SHA (the toast would compare against nothing)"
# Every asset index.html asks for must exist under the /game/ base.
REFS="$(grep -oE '(src|href)="/game/[^"]+"' dist/index.html | sed -E 's/.*"\/game\/([^"]+)"/\1/' | sort -u)"
[ -n "$REFS" ] || fail "index.html references no /game/ assets (vite base changed?)"
for ref in $REFS; do
  [ -f "dist/$ref" ] || fail "index.html asks for /game/$ref, not in dist"
done
if [ -n "$VITE_SK_API_BASE" ]; then
  grep -rqF "$VITE_SK_API_BASE" dist/assets || fail "the bundle does not carry VITE_SK_API_BASE (is W3 price feed merged?)"
fi
echo "   · $(echo "$REFS" | wc -l | tr -d ' ') assets referenced, all present · version.json, meta and bundle name $SHA"

if [ "$DRY" -eq 1 ]; then
  echo "== DRY RUN OK — nothing sent. Server steps skipped: rsync to $SERVER:$REMOTE_WEB/dist.new, swap, /fun verdict =="
  exit 0
fi

echo "== 6/6 rsync + swap on the server =="
ssh -i "$PEM" -o ConnectTimeout=20 "$SERVER" "mkdir -p '$REMOTE_WEB'"
rsync -az --delete -e "ssh -i $PEM -o ConnectTimeout=20" dist/ "$SERVER:$REMOTE_WEB/dist.new/"
ssh -i "$PEM" -o ConnectTimeout=20 -o ServerAliveInterval=15 "$SERVER" \
  bash -s -- "$REMOTE_WEB" "$SHA" "http://localhost:3000" < scripts/lib/web-activate.sh
