# Web-4 mutation round: each mutant must turn its own test red; K0 (comment only) must stay green.
# Run: python3 karne/web/web4/mutasyon.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/web4-sunucu.test.ts'
M = [
 ('E1 a refusal overwrites the slot shown', 'src/store/sunucu/terminal.ts', "  if (r.ok) useServerTerminal.setState({ slots: { data: r.data } })\n  else if", "  if (r.ok) useServerTerminal.setState({ slots: { data: r.data } })\n  else if (r.code === 'EQUIP_BUSY') useServerTerminal.setState({ slots: { data: null, failure: { reason: r.reason } } })\n  else if", T),
 ('E2 ended trial does not re-read', 'src/store/sunucu/terminal.ts', "  else if (r.code === 'TRIAL_ENDED' || r.code === 'LEGEND_LOST' || r.code === 'KEYBOARD_NOT_FOUND') void refreshKeyboardSlots()\n", "\n", T),
 ('E3 a Master may be listed', 'src/api/terminal.ts', "if (!k || open === undefined || k.kind !== 'KEYBOARD') return null", "if (!k || open === undefined) return null", T),
 ('E4 equipped not checked against the list', 'src/api/terminal.ts', "  if (equipped && !keyboards.some((k) => k.id === equipped.id && k.equipped)) return null\n", "\n", T),
 ('E5 dock reads the local store', 'src/screens/terminal/KeyboardDock.tsx', "  const slots = useServerTerminal((s) => s.slots)\n", "  const slots = useServerTerminal((s) => s.slots)\n  void useGame((s) => s.equippedId)\n", T),
 ('L1 retry gets a new attemptId', 'src/store/sunucu/m4.ts', "  if (!r.ok && r.reason === 'offline') r = await postLfkForge(itemId, action, attemptId)", "  if (!r.ok && r.reason === 'offline') r = await postLfkForge(itemId, action, clientKey())", T),
 ('L2 wallet not read after the gold was spent', 'src/store/sunucu/m4.ts', "    void refreshEconomy('wallet')\n", "\n", T),
 ('L3 reforge with a threshold reads', 'src/api/m4.ts', "if (action === 'plus' ? rolls.length !== 1 || chanceBps == null : rolls.length !== 2 || chanceBps != null) return null", "if (action === 'plus' && rolls.length !== 1) return null", T),
 ('L4 open forge without a seed', 'src/api/m4.ts', "  if (forgeOpen && !forgeSeed) return null\n", "\n", T),
 ('L5 + key drawn while the forge is closed', 'src/screens/lfa/ServerLfk.tsx', "            {me.forgeOpen ? (\n              <button\n                type=\"button\"\n                data-lfk-forge=\"plus\"", "            {true ? (\n              <button\n                type=\"button\"\n                data-lfk-forge=\"plus\"", T),
 ('L6 cost table drifts from the server', 'packages/sk-core/src/rules/lfa.ts', "  return Math.round(15 * 1.5 ** plus)", "  return Math.round(15 * 1.6 ** plus)", T),
 ('L7 broken serial reads', 'src/api/m4.ts', "  const serial = e.serial === undefined ? null : orNull(e.serial, num)", "  const serial = typeof e.serial === 'number' ? e.serial : null", T),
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
