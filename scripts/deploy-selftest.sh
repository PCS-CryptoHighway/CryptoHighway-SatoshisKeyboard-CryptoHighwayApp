#!/usr/bin/env bash
#
# The deploy's own gate is tested: scripts/lib/web-activate.sh against a scratch directory and a stub curl
# that answers what each case needs. A gate nobody runs is only a claim.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ACTIVATE="$ROOT/scripts/lib/web-activate.sh"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

NEW=aaaaaaaa
OLD=bbbbbbbb

# Stub curl: /fun answers $FUN_CODE with a page naming $FUN_SHA; /game/version.json answers $VER_CODE naming $VER_SHA.
cat > "$WORK/curl" <<'STUB'
#!/usr/bin/env bash
out=""; url=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    -w|-m) shift 2 ;;
    -s) shift ;;
    *) url="$1"; shift ;;
  esac
done
case "$url" in
  */fun) code="$FUN_CODE"; body="<html><head><meta name=\"sk-build\" content=\"$FUN_SHA\"></head></html>" ;;
  */game/version.json) code="$VER_CODE"; body="{\"sha\":\"$VER_SHA\",\"builtAt\":\"2026-09-28T00:00:00.000Z\"}" ;;
  *) code=404; body="" ;;
esac
[ -n "$out" ] && printf '%s' "$body" > "$out"
[ "$code" = "000" ] && { printf '000'; exit 7; }
printf '%s' "$code"
STUB
chmod +x "$WORK/curl"

build() { # build <dir> <sha>
  mkdir -p "$1"
  printf '<html><head><meta name="sk-build" content="%s"></head></html>' "$2" > "$1/index.html"
  printf '{"sha":"%s","builtAt":"2026-09-28T00:00:00.000Z"}\n' "$2" > "$1/version.json"
}
live_sha() { sed -n 's/.*"sha":"\([^"]*\)".*/\1/p' "$1/dist/version.json" 2>/dev/null || true; }

PASS=0
FAIL=0
# case <name> <expected exit> <expected live sha, '-' = no dist> <setup> [FUN_CODE FUN_SHA VER_CODE VER_SHA]
case_() {
  local name="$1" want_exit="$2" want_live="$3" setup="$4"
  local dir="$WORK/$name"
  rm -rf "$dir"; mkdir -p "$dir"
  case "$setup" in
    *old*) build "$dir/dist" "$OLD" ;;
  esac
  case "$setup" in
    *wrongnew*) build "$dir/dist.new" "cccccccc" ;;
    *new*) build "$dir/dist.new" "$NEW" ;;
  esac
  local got_exit=0
  FUN_CODE="$5" FUN_SHA="$6" VER_CODE="$7" VER_SHA="$8" CURL="$WORK/curl" \
    bash "$ACTIVATE" "$dir" "$NEW" "http://stub" > "$dir.log" 2>&1 || got_exit=$?
  local got_live; got_live="$(live_sha "$dir")"; [ -n "$got_live" ] || got_live='-'
  local extra=""
  [ -d "$dir/dist.old" ] && extra=" (dist.old left behind)"
  [ -d "$dir/dist.new" ] && [ "$want_exit" -eq 0 ] && extra=" (dist.new left behind)"
  if [ "$got_exit" -eq "$want_exit" ] && [ "$got_live" = "$want_live" ] && [ -z "$extra" ]; then
    PASS=$((PASS + 1)); echo "  ok   $name"
  else
    FAIL=$((FAIL + 1)); echo "  FAIL $name: exit $got_exit (want $want_exit), live $got_live (want $want_live)$extra"
    sed 's/^/       | /' "$dir.log"
  fi
}

echo "== web-activate verdicts =="
case_ served-200         0 "$NEW" "old+new" 200 "$NEW" 200 "$NEW"
case_ flag-off-404       0 "$NEW" "old+new" 404 ""     404 ""
case_ first-deploy-200   0 "$NEW" "new"     200 "$NEW" 200 "$NEW"
case_ auth-401-rollback  1 "$OLD" "old+new" 401 ""     401 ""
case_ missing-503        1 "$OLD" "old+new" 503 ""     503 ""
case_ server-down-000    1 "$OLD" "old+new" 000 ""     000 ""
case_ server-error-500   1 "$OLD" "old+new" 500 ""     500 ""
case_ other-dir-200      1 "$OLD" "old+new" 200 "$OLD" 200 "$OLD"
case_ stale-version-200  1 "$OLD" "old+new" 200 "$NEW" 200 "$OLD"
case_ stale-page-200     1 "$OLD" "old+new" 200 "$OLD" 200 "$NEW"
case_ first-deploy-401   1 "-"    "new"     401 ""     401 ""
case_ no-dist-new        1 "$OLD" "old"     200 "$NEW" 200 "$NEW"
case_ wrong-dist-new     1 "$OLD" "old+wrongnew" 200 "$NEW" 200 "$NEW"

# A rolled-back build is kept for inspection, never deleted.
[ -f "$WORK/auth-401-rollback/dist.failed/version.json" ] && PASS=$((PASS + 1)) && echo "  ok   failed build kept as dist.failed" \
  || { FAIL=$((FAIL + 1)); echo "  FAIL failed build not kept"; }

echo "== $PASS passed, $FAIL failed =="
[ "$FAIL" -eq 0 ]
