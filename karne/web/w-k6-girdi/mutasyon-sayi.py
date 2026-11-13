# W-K6 numbers mutation round: each mutant puts one slip back and must turn tests/w-k6-sayi.test.ts red; K0 (comment only)
# must stay green. Run: python3 karne/web/w-k6-girdi/mutasyon-sayi.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/w-k6-sayi.test.ts'
F = 'packages/sk-core/src/core/format.ts'
M = [
 ('N1 TR separators swapped back to en-US', F, "tr: { group: '.', decimal: ',' }", "tr: { group: ',', decimal: '.' }", T),
 ('N2 U+2212 back as the minus', F, "  const sign = zero ? '' : n < 0 ? '-' : signed ? '+' : ''", "  const sign = zero ? '' : n < 0 ? '\\u2212' : signed ? '+' : ''", T),
 ('N3 a rounded-to-zero negative keeps its sign', F, "  const zero = /^0*$/.test(whole + frac)\n  const sign", "  const zero = false\n  const sign", T),
 ('N4 TR percent sign after the number', F, "return lang === 'tr' ? `${sign}%${body}` : `${sign}${body}%`", "return `${sign}${body}%`", T),
 ('N5 leverage glyph ×', F, "  return fmtNumber(x, lang, { min: digits, max: digits }) + 'x'", "  return fmtNumber(x, lang, { min: digits, max: digits }) + '×'", T),
 ('N6 fmtLeverage ignores the language', 'packages/sk-core/src/rules/keyboard.ts', "  return fmtLeverageText(x, lang, 1)", "  return fmtLeverageText(x, 'en', 1)", T),
 ('N7 axis digits per label, not per chart', 'src/components/charts/axis.ts', "priceFormatter: axisPriceFormatter(digits, lang)", "priceFormatter: (p: number) => axisPriceFormatter(priceDigits(p), lang)(p)", T),
 ('N8 axis formatter adds $', F, "  return (price) => fmtAxis(price, lang, digits)", "  return (price) => '$' + fmtAxis(price, lang, digits)", T),
 ('N9 vector copy drifts from the Server', 'tests/fixtures/sayi-vektorleri.json', '"en": "1,234,567.891"', '"en": "1,234,567.89"', T),
 ('N10 hand-written combo multiplier back', 'src/screens/lfa/ReflexGame.tsx', "{fmtMultiplier(comboMultiplier(hud.combo), currentLang(), { min: 1, max: 1 })}", "{comboMultiplier(hud.combo).toFixed(1)}x", T),
 ('N11 leading × on the Arcade payout', 'src/screens/Arcade.tsx', "▲ {fmtMultiplier(payoutMultiple(pools, 'up'), currentLang(), { min: 2, max: 2 })}", "▲ ×{payoutMultiple(pools, 'up').toFixed(2)}", T),
 ('N12 U+2212 in a web catalog', 'src/i18n/en/fx.json', 'rent · -{{amount}}', 'rent · −{{amount}}', T),
 ('N13 a default language on a formatter', F, "export function fmtInt(n: number, lang: MoneyLang): string {", "export function fmtInt(n: number, lang: MoneyLang = 'en'): string {", T),
 ('N14 toLocaleString back in format.ts', F, "export function fmtInt(n: number, lang: MoneyLang): string {\n  return fmtNumber(n, lang, { min: 0, max: 0 })", "export function fmtInt(n: number, lang: MoneyLang): string {\n  return lang === 'en' ? Math.round(n).toLocaleString('en-US') : fmtNumber(n, lang, { min: 0, max: 0 })", T),
 ('N15 TR compact keeps EN units', F, "tr: ['\\u00a0B', '\\u00a0Mn', '\\u00a0Mr']", "tr: ['K', 'M', 'B']", T),
 ('N16 Intl-like rounding (shortest decimal form, half-expand: 1.005 -> 1.01)', F, "  const [whole, rawFrac = ''] = Math.abs(n).toFixed(max).split('.') as [string, string?]", "  const [whole, rawFrac = ''] = new Intl.NumberFormat('en-US', { minimumFractionDigits: max, maximumFractionDigits: max, useGrouping: false }).format(Math.abs(n)).split('.') as [string, string?]", T),
 ('N17 KARAR 154 (a): the 1–1000 price band back to 3 digits', F, "  if (p >= 1) return 2\n", "  if (p >= 1) return 3\n", T),
 ('K0 control: comment only', F, "// The chart's price formatter", "// control\n// The chart's price formatter", T),
]
for name, f, a, b, test in M:
    p = os.path.join(ROOT, f); orig = open(p, encoding='utf8').read()
    if orig.count(a) < 1:
        print(f'ANCHOR? {name}'); continue
    open(p, 'w', encoding='utf8').write(orig.replace(a, b, 1))
    try:
        red = subprocess.run(['npx', 'vitest', 'run', test], cwd=ROOT, capture_output=True, text=True, timeout=400).returncode != 0
    finally:
        open(p, 'w', encoding='utf8').write(orig)
    print(f"{'RED   ' if red else 'green '} {name}", flush=True)
print('git status:', subprocess.run(['git', 'status', '--short', '--', 'src', 'packages', 'tests/fixtures'], cwd=ROOT, capture_output=True, text=True).stdout.strip() or 'clean')
