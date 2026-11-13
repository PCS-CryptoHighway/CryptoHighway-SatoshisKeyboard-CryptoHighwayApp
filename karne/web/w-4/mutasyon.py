#!/usr/bin/env python3
"""W-4 (P04) mutation run (not a guard): each mutation must turn tests/w-train-p04.test.ts RED; the file is restored after."""
import os, subprocess, sys
S = 'src/screens/train/patterns/zones/sunum.ts'
V = 'src/screens/train/patterns/Zones.tsx'
T = 'src/store/sunucu/train.ts'
M = [
    ('M1 role: scoring muted', S, "eval: 'amber', held: 'veri'", "eval: 'soluk', held: 'veri'"),
    ('M2 event: held reads as touched', S, "    case 'held':\n      return 'tuttu'", "    case 'held':\n      return 'degdi'"),
    ('M3 diff: the round-closing read sounds (double sound)', S, 'sounds: !(z.roundEnded && !o.roundEnded)', 'sounds: true'),
    ('M4 band: an ended zone outside the window drawn', S, 'if (windowStartMs == null || z.resT == null || z.resT < windowStartMs) return []', 'if (windowStartMs == null || z.resT == null) return []'),
    ('M5 draft side flipped', S, "return (start + end) / 2 > liveY ? 'S' : 'R'", "return (start + end) / 2 < liveY ? 'S' : 'R'"),
    ('M6 closeness inverted', S, 'Math.min(1, Math.max(0, 1 - distanceAtr / far))', 'Math.min(1, Math.max(0, distanceAtr / far))'),
    ('M7 focus: the scored zone loses priority', S, "  const e = maxBy(zones.filter((z) => z.st === 'eval'), (z) => z.touchT ?? 0)\n  if (e) return e\n", ''),
    ('M8 lock: an OFFLINE chart still draws', S, 'export const drawLocked = (liveFresh: boolean, chartOffline: boolean) => !liveFresh || chartOffline', 'export const drawLocked = (liveFresh: boolean, chartOffline: boolean) => !liveFresh && chartOffline'),
    ('M9 view: the OFFLINE veil not drawn', V, '          {locked && <LockVeil />}', '          {false && <LockVeil />}'),
    ('M10 refusal: P04 reason read as the generic line', V, "  if (failure === 'INVALID_DECISION' && reason && (P04_REASONS as readonly string[]).includes(reason))", "  if (false)"),
    ('M11 refusal reason from any answer', T, "(r.status === 400 && r.code === 'INVALID_DECISION' && typeof r.details?.neden === 'string'", "(typeof r.details?.neden === 'string'"),
    ('M12 table: a broken row kept', V, "(o.side !== 'S' && o.side !== 'R') || ", ''),
    ('M13 distance digits from the difference (TR $900,000)', V, 'min: priceDigits(reference), max: priceDigits(reference)', 'min: priceDigits(d), max: priceDigits(d)'),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) — NOT RUN'); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p04.test.ts'], capture_output=True, text=True, env=env)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}")
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
