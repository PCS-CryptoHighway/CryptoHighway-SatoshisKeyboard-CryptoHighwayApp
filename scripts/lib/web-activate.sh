#!/usr/bin/env bash
#
# Server half of the web deploy: swap web/dist.new in, prove the server serves it, or put the old build back.
# Runs on the game server (piped over ssh by scripts/deploy.sh) or locally against any directory and URL.
#
#   bash web-activate.sh <web-dir> <sha> <server-url>
#
# <web-dir>/dist.new  the build just rsynced (must carry version.json naming <sha>)
# <web-dir>/dist      what the server reads (Server src/features/sk-web: SK_WEB_DIR, default <repo>/web/dist)
#
# The server answers /fun in one of three legitimate shapes (Server-web DURUM, S-web-4):
#   200  flag on, build present   -> index.html must carry <meta name="sk-build" content="<sha>">
#   404  SK_WEB_ENABLED off (it is born off) -> nothing to read over HTTP; the sha on disk is the proof
#   503  flag on, build missing   -> after a swap this means the server reads another directory: roll back
# 401 means /fun fell behind the authenticator (mount order broken): roll back, same rule as the
# Server's own deploy.sh S6c. Anything else (000 = server down, 5xx) is not a verdict either: roll back.
#
# The old build lives until the new one is proven (swap, never delete first). A failed build is kept
# as dist.failed for inspection.
set -euo pipefail

WEB_DIR="${1:?web dir}"
SHA="${2:?sha}"
URL="${3:?server url}"
CURL="${CURL:-curl}"

cd "$WEB_DIR"

stamp_of() {
  # The sha inside a version.json, empty when missing or unreadable.
  sed -n 's/.*"sha":"\([^"]*\)".*/\1/p' "$1" 2>/dev/null | head -1
}

echo "== W1 dist.new check =="
if [ ! -f dist.new/index.html ] || [ ! -f dist.new/version.json ]; then
  echo "!! dist.new is missing index.html or version.json: no swap. The live build is untouched."
  exit 1
fi
NEW_SHA="$(stamp_of dist.new/version.json)"
if [ "$NEW_SHA" != "$SHA" ]; then
  echo "!! dist.new names '$NEW_SHA', expected '$SHA': no swap. The live build is untouched."
  exit 1
fi

echo "== W2 swap =="
HAD_OLD=0
rm -rf dist.old
if [ -d dist ]; then
  mv dist dist.old
  HAD_OLD=1
fi
mv dist.new dist

rollback() {
  echo "!! $1"
  rm -rf dist.failed
  mv dist dist.failed
  if [ "$HAD_OLD" -eq 1 ]; then
    mv dist.old dist
    echo "!! Rolled back: the previous build ($(stamp_of dist/version.json)) is live again. The new one is in dist.failed."
  else
    echo "!! First deploy on this machine: no previous build to restore. The new one is in dist.failed."
  fi
  exit 1
}

echo "== W3 /fun verdict =="
BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT
CODE="$("$CURL" -s -m 10 -o "$BODY" -w '%{http_code}' "$URL/fun" || true)"
echo "   /fun -> HTTP $CODE (200 names the sha · 404 flag off · never 401)"
case "$CODE" in
  200)
    if ! grep -q "name=\"sk-build\" content=\"$SHA\"" "$BODY"; then
      rollback "/fun is 200 but does not name $SHA: the server reads another directory."
    fi
    VCODE="$("$CURL" -s -m 10 -o "$BODY" -w '%{http_code}' "$URL/game/version.json" || true)"
    if [ "$VCODE" != "200" ] || [ "$(stamp_of "$BODY")" != "$SHA" ]; then
      rollback "/game/version.json (HTTP $VCODE) does not name $SHA."
    fi
    echo "   served build = $SHA"
    ;;
  404)
    echo "   SK_WEB_ENABLED is off: not readable over HTTP. On disk: dist/version.json names $(stamp_of dist/version.json)."
    ;;
  401)
    rollback "/fun is 401: the web route falls behind the authenticator."
    ;;
  503)
    rollback "/fun is 503 after the swap: the server does not see $WEB_DIR/dist."
    ;;
  *)
    rollback "/fun answered HTTP $CODE: no verdict."
    ;;
esac

rm -rf dist.old
echo "== WEB DEPLOY OK ($SHA) =="
