#!/usr/bin/env bash
# Personal-name scan (CLAUDE.md rule 6): run before every commit.
# The words themselves never live in this repo (the rule would trip its own scan).
# Pattern source, first found wins: $SK_AD_DESENI (extended regex, e.g. "word1|word2")
# or the file ~/.config/sk/ad-deseni (one line, same format).
# Scope: staged files + commit identity by default; --all scans every tracked file.
# Exit 0 = clean, 1 = hit (do not commit), 2 = not measured (no pattern) - never green.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

pattern="${SK_AD_DESENI:-}"
if [[ -z "$pattern" && -r "$HOME/.config/sk/ad-deseni" ]]; then
  pattern="$(head -n1 "$HOME/.config/sk/ad-deseni" | tr -d '\r\n')"
fi
if [[ -z "$pattern" ]]; then
  echo "ad-tarama: NOT MEASURED - set SK_AD_DESENI or ~/.config/sk/ad-deseni" >&2
  exit 2
fi

if [[ "${1:-}" == "--all" ]]; then
  files=$(git ls-files)
else
  files=$(git diff --cached --name-only --diff-filter=ACMR)
fi

hits=0
if [[ -n "$files" ]]; then
  # file names and contents
  if echo "$files" | grep -iE -- "$pattern" >/dev/null; then hits=1; echo "ad-tarama: hit in a file name" >&2; fi
  if echo "$files" | tr '\n' '\0' | xargs -0 grep -ilE -- "$pattern" 2>/dev/null; then hits=1; fi
fi
ident="$(git config user.name) $(git config user.email)"
if echo "$ident" | grep -iE -- "$pattern" >/dev/null; then hits=1; echo "ad-tarama: hit in commit identity" >&2; fi

count=$(echo -n "$files" | grep -c . || true)
if [[ $hits -ne 0 ]]; then echo "ad-tarama: HIT - do not commit" >&2; exit 1; fi
echo "ad-tarama: 0 hits ($count files + identity)"
