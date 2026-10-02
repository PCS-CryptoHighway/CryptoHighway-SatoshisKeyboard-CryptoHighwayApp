# Web-6 TR code mutation round: each mutant must turn its own test red; K0 (comment only) must stay green.
# Run: python3 karne/web/web6/mutasyon.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/web6-sunucu.test.ts'
T2 = 'tests/web6-tr.test.ts'
M = [
 ('T1 a draft counts as approved', 'scripts/info-tr-al.ts', "    const ovTr = ov.tr?.durum === 'onayli' ? ov.tr[field] : undefined", "    const ovTr = ov.tr ? ov.tr[field] : undefined", T2),
 ('T2 override Turkish ignored', 'scripts/info-tr-al.ts', "    const trValue = overridden ? ovTr : trText[field]", "    const trValue = overridden ? undefined : trText[field]", T2),
 ('T3 line count not checked', 'scripts/info-tr-al.ts', "    else if (Array.isArray(env) !== Array.isArray(trv) || (Array.isArray(env) && Array.isArray(trv) && env.length !== trv.length)) problems.push(`web override ${id}: tr.${field} does not match the English lines`)\n", "\n", T2),
 ('T4 state not checked', 'scripts/info-tr-al.ts', "  if (ov.tr.durum !== 'onayli' && ov.tr.durum !== 'taslak') problems.push(`web override ${id}: tr durum must be onayli or taslak`)\n", "\n", T2),
 ('D1 day count in English only', 'src/i18n/days.ts', "  return t('common:days', { count: n, n: fmtInt(n) })", "  return `${fmtInt(n)} ${n === 1 ? 'day' : 'days'}`", T2),
 ('D2 a screen back on the English formatter', 'src/screens/Streak.tsx', "t('milestones.toGo', { days: fmtDaysT(", "t('milestones.toGo', { days: String(", T2),
 ('K0 control: comment only', 'src/i18n/days.ts', "export function fmtDaysT(", "// control\nexport function fmtDaysT(", T2),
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
