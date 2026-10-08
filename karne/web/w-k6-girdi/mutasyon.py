# W-K6 input mutation round: each mutant puts the comma bug (or a parser slip) back and must turn
# tests/w-k6-girdi.test.ts red; K0 (comment only) must stay green. Run: python3 karne/web/w-k6-girdi/mutasyon.py
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/w-k6-girdi.test.ts'
F = 'packages/sk-core/src/core/format.ts'
M = [
 ('G1 margin field strips the comma again', 'src/screens/terminal/OrderPanel.tsx', "onChange={(e) => onChange(decimalInputChars(e.target.value))}", "onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))}", T),
 ('G2 the field filter drops the comma', F, "export const decimalInputChars = (text: string) => text.replace(/[^0-9.,]/g, '')", "export const decimalInputChars = (text: string) => text.replace(/[^0-9.]/g, '')", T),
 ('G3 parser deletes the comma (TR 2,99 -> 299)', F, "  const t = text.replace(/[\\s\\u00a0\\u202f]/g, '')", "  const t = text.replace(/[\\s\\u00a0\\u202f,]/g, '')", T),
 ('G4 margin read with Number()', 'src/screens/terminal/OrderPanel.tsx', "  const margin = parseDecimalInput(form.margin, currentLang()) ?? Number.NaN\n  const costs", "  const margin = Number(form.margin)\n  const costs", T),
 ('G5 first mark is decimal, not the last', F, "    const mark = t.lastIndexOf('.') > t.lastIndexOf(',') ? '.' : ','", "    const mark = t.indexOf('.') < t.indexOf(',') ? '.' : ','", T),
 ('G6 ambiguous case ignores the language', F, "    const groups = mark === other && frac.length === 3", "    const groups = frac.length === 3", T),
 ('G7 a zero lead groups thousands', F, "&& /^[1-9]/.test(whole) && whole.length <= 3", "&& whole.length <= 3", T),
 ('G8 broken groups accepted', F, "parts.slice(1).every((p) => /^[0-9]{3}$/.test(p))", "parts.slice(1).every((p) => /^[0-9]+$/.test(p))", T),
 ('G9 optionalNumber back to Number()', 'src/screens/terminal/OrderPanel.tsx', "  const n = parseDecimalInput(s, currentLang())\n  return n != null && n > 0 ? n : null", "  const n = Number(s)\n  return s.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null", T),
 ('G10 vote lock read with parseFloat', 'src/screens/Vote.tsx', "(parseDecimalInput(lock, currentLang()) ?? 0)", "(Number.parseFloat(lock) || 0)", T),
 ('G11 open-position TP field strips the comma', 'src/screens/terminal/PositionPanel.tsx', "onChange={(e) => set(decimalInputChars(e.target.value))}", "onChange={(e) => set(e.target.value.replace(/[^0-9.]/g, ''))}", T),
 ('K0 control: comment only', F, "// Keeps only what a typed number can hold", "// control\n// Keeps only what a typed number can hold", T),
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
print('git diff clean:', subprocess.run(['git', 'diff', '--stat', '--', 'src', 'packages'], cwd=ROOT, capture_output=True, text=True).stdout.strip()[-80:])
