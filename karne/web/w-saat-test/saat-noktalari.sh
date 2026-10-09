#!/bin/sh
# Web Blok 135: the full suite at the real clock and at 5 shifted instants (tests/setup/saat.ts, SK_TEST_NOW).
# Usage (from the repo root): sh karne/web/w-saat-test/saat-noktalari.sh > karne/web/w-saat-test/saat-noktalari.txt
: "${SK_SERVER_DIR:=../Server-tr-keyboard}" "${SK_SERVER_REF:=8ec9b5c8}"
export SK_SERVER_DIR SK_SERVER_REF
OUT=$(mktemp -d)
for P in gercek 2026-10-09T23:59:30Z 2026-10-10T00:00:30Z 2026-10-31T23:59:30Z 2026-12-31T23:59:30Z 2026-10-19T12:00:00Z; do
  if [ "$P" = gercek ]; then E=; else E=$P; fi
  SK_TEST_NOW=$E npx vitest run --reporter=json --outputFile="$OUT/$P.json" >/dev/null 2>&1
  node -e '
    const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))
    const fail = d.testResults.flatMap((r) => r.assertionResults.filter((a) => a.status === "failed").map((a) => a.fullName))
    console.log(`${process.argv[2].padEnd(22)} passed ${d.numPassedTests} · skipped ${d.numPendingTests} · failed ${d.numFailedTests} / ${d.numTotalTests}`)
    for (const f of fail) console.log(`    ✕ ${f}`)
  ' "$OUT/$P.json" "$P"
done
rm -r "$OUT"
