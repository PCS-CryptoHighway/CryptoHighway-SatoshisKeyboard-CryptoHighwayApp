#!/bin/sh
# Web Blok 149: the full suite at the real clock, at the 5 shifted instants of Blok 135 (tests/setup/saat.ts,
# SK_TEST_NOW) and YIL_TEKRAR more times at the year-end instant (default 10).
# Usage (from the repo root): sh karne/web/w-saat-yilsonu/saat-noktalari.sh > karne/web/w-saat-yilsonu/saat-noktalari.txt
: "${SK_SERVER_DIR:=../Server-136}" "${SK_SERVER_REF:=9a2ed6a2}" "${YIL_TEKRAR:=10}"
export SK_SERVER_DIR SK_SERVER_REF
OUT=$(mktemp -d)
YIL=2026-12-31T23:59:30Z
LIST="gercek 2026-10-09T23:59:30Z 2026-10-10T00:00:30Z 2026-10-31T23:59:30Z $YIL 2026-10-19T12:00:00Z"
i=1
while [ "$i" -le "$YIL_TEKRAR" ]; do LIST="$LIST $YIL#$i"; i=$((i + 1)); done
for P in $LIST; do
  AT=${P%%#*}
  if [ "$AT" = gercek ]; then E=; else E=$AT; fi
  SK_TEST_NOW=$E npx vitest run --reporter=json --outputFile="$OUT/run.json" >/dev/null 2>&1
  node -e '
    const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))
    const fail = d.testResults.flatMap((r) => r.assertionResults.filter((a) => a.status === "failed").map((a) => a.fullName))
    console.log(`${process.argv[2].padEnd(26)} passed ${d.numPassedTests} · skipped ${d.numPendingTests} · failed ${d.numFailedTests} / ${d.numTotalTests}`)
    for (const f of fail) console.log(`    ✕ ${f}`)
  ' "$OUT/run.json" "$P"
  rm -f "$OUT/run.json"
done
rm -r "$OUT"
