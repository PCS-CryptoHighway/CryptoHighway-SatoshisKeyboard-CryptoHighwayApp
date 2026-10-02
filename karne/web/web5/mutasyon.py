# Web-5 mutation round: each mutant must turn its own test red; K0 (comment only) must stay green.
# Run: python3 karne/web/web5/mutasyon.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/web5-sunucu.test.ts'
M = [
 ('F1 the server position is ignored on read', 'src/screens/lfa/ServerLfk.tsx', "        if (r.data.position !== undefined) setFocusPosition(r.data.position)\n", "\n", T),
 ('F2 a broken position reads as none', 'src/api/m4.ts', "  if (d.position !== null && !position) return null\n", "\n", T),
 ('F3 an older server reads as no position', 'src/api/m4.ts', "  if (d.position === undefined) return out\n", "  if (d.position === undefined) return { ...out, position: null }\n", T),
 ('F4 leverage of the session not read', 'src/api/m4.ts', "  const leverage = d.leverage === undefined ? null : num(d.leverage)", "  const leverage = null as number | null", T),
 ('K1 focusKeyboard not read', 'src/api/m4.ts', "  const focusKeyboard = d.focusKeyboard === undefined ? null : parseFocusKeyboard(d.focusKeyboard)", "  const focusKeyboard = null as FocusKeyboard | null", T),
 ('K2 start card battery from the local rule', 'src/screens/lfa/ServerLfk.tsx', "me.focusKeyboard ? t('m4:focus.batteryValue', { gold: me.focusKeyboard.battery.gold })", "me.focusKeyboard ? t('m4:focus.batteryValue', { gold: 1 })", T),
 ('B1 board tier dropped', 'src/api/m4.ts', "{ rank, userId, handle, you, value, count, tier, plus }", "{ rank, userId, handle, you, value, count, tier: null, plus: null }", T),
 ('B2 half pair reads', 'src/api/m4.ts', "if (tier === undefined || plus === undefined || (tier == null) !== (plus == null)) return null", "if (tier === undefined || plus === undefined) return null", T),
 ('P1 one threshold for every coin', 'src/sim/prices.ts', "if (Date.now() - since > staleMsOf(this.coin)) this.setStatus('offline')", "if (Date.now() - since > STALE_MS) this.setStatus('offline')", T),
 ('P2 a socket frame is taken as the whole snapshot', 'src/sim/prices.ts', "      if (prices && !partial) this.setStatus('offline')", "      if (prices) this.setStatus('offline')", T),
 ('P3 frames not marked partial', 'src/api/priceFeed.ts', "    broadcast(prices, true)", "    broadcast(prices)", T),
 ('P4 PAXG threshold drifts from the server', 'src/sim/prices.ts', "JUP: 39_000, PAXG: 33_000 }", "JUP: 39_000, PAXG: 30_000 }", T),
 ('K0 control: comment only', 'src/api/m4.ts', "export const ATTEMPT_ID = ", "// control\nexport const ATTEMPT_ID = ", T),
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
