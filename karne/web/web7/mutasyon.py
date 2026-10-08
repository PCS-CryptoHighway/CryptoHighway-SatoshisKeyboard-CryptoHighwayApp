# Web-7 KARAR 52 mutation round: each mutant must turn its own test red; K0 (comment only) must stay green.
# Run: python3 karne/web/web7/mutasyon.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/web7-sanal-dolar.test.ts'
M = [
 ('S1 U+2212 back in money', 'packages/sk-core/src/core/format.ts', "  return c < 0 ? usdFull[lang].format(c) : `+${usdFull[lang].format(c)}`", "  return c < 0 ? '\u2212' + usdFull[lang].format(-c) : `+${usdFull[lang].format(c)}`", T),
 ('S2 -0 not normalised', 'packages/sk-core/src/core/format.ts', "  return c === 0 ? 0 : c\n", "  return c\n", T),
 ('S3 short rounds to nearest', 'packages/sk-core/src/core/format.ts', "maximumFractionDigits: digits, roundingMode: 'floor' }", "maximumFractionDigits: digits }", T),
 ('S4 small amounts not floored', 'packages/sk-core/src/core/format.ts', "  let x = small ? Math.floor(usd) : usd", "  let x = small ? Math.round(usd) : usd", T),
 ('S5 tr formatted as en', 'packages/sk-core/src/core/format.ts', "  tr: new Intl.NumberFormat('tr-TR', { style: 'currency'", "  tr: new Intl.NumberFormat('en-US', { style: 'currency'", T),
 ('S6 no plus at zero', 'packages/sk-core/src/core/format.ts', "  return c < 0 ? usdFull[lang].format(c) : `+${usdFull[lang].format(c)}`", "  return c <= 0 ? usdFull[lang].format(c) : `+${usdFull[lang].format(c)}`", T),
 ('S7 a screen formats money in English always', 'src/screens/terminal/TradeHistory.tsx', "{fmtUsd(trade.costs.total, currentLang())}", "{fmtUsd(trade.costs.total, 'en')}", 'tests/web3-sunucu3.test.ts'),
 ('S8 hand-written $ compact back', 'src/screens/terminal/PerpsFlowPanel.tsx', "{fmtUsdShort(p.sizeUsd, currentLang())}", "${fmtCompact(p.sizeUsd)}", T),
 ('S9 TR catalog gets an en-US amount', 'src/i18n/tr/common.json', "{\n", "{\n  \"zzTest\": \"$10,000\",\n", T),
 ('S10 pinned vectors drift', 'tests/fixtures/sanal-dolar-vektorleri.json', '{ "p1x": 75, "en": "$0.75", "tr": "$0,75" },', '{ "p1x": 75, "en": "$0.75", "tr": "$0.75" },', T),
 ('K0 control: comment only', 'packages/sk-core/src/core/format.ts', "export function fmtUsdShort(", "// control\nexport function fmtUsdShort(", T),
]
for name, f, a, b, test in M:
    p = os.path.join(ROOT, f); orig = open(p).read()
    if orig.count(a) != 1:
        print(f'ANCHOR? {name}'); continue
    open(p, 'w').write(orig.replace(a, b))
    try:
        red = subprocess.run(['npx', 'vitest', 'run', test], cwd=ROOT, capture_output=True, text=True, timeout=400).returncode != 0
    finally:
        open(p, 'w').write(orig)
    print(f"{'RED   ' if red else 'green '} {name}")
print('git clean:', subprocess.run(['git', 'status', '--short'], cwd=ROOT, capture_output=True, text=True).stdout.strip() or 'yes')
