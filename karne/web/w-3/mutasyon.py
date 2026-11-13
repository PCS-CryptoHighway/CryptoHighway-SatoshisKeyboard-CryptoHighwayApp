#!/usr/bin/env python3
"""W-3 (P03) mutation run (not a guard): each mutation must turn tests/w-train-p03.test.ts RED; the file is restored after."""
import os, subprocess, sys
D = 'src/screens/train/patterns/'
P = D + 'BreakoutParts.tsx'
V = D + 'Breakout.tsx'
M = [
    ('M1 tab: watching word not data', P, "export const tabRole = (t: Tab): P03Role => (t.kind === 'uzaklik' ? 'veri' : 'amber')", "export const tabRole = (t: Tab): P03Role => (t.kind === 'uzaklik' ? 'amber' : 'amber')"),
    ('M2 grid: scoring value amber', P, "{ word: 'amber', value: 'metin' }", "{ word: 'amber', value: 'amber' }"),
    ('M3 distance: dollar digits from the difference', P, "min: priceDigits(reference), max: priceDigits(reference)", "min: priceDigits(price), max: priceDigits(price)"),
    ('M4 countdown ratio: floor, not ceil', P, 'Math.ceil(Math.max(0, leftSec)) / callSec', 'Math.floor(Math.max(0, leftSec)) / callSec'),
    ('M5 wait start: the earliest end', P, 'return c.length ? Math.max(...c) : null', 'return c.length ? Math.min(...c) : null'),
    ('M6 chart symbol: the chosen tab over the call', P, "  if (call != null) return call\n  if (chosen != null && symbols.includes(chosen)) return chosen", "  if (chosen != null && symbols.includes(chosen)) return chosen\n  if (call != null) return call"),
    ('M7 triple: X29 interim numbers shown', P, "if ((open && !sentence) || breaks == null", "if (breaks == null"),
    ('M8 decision pending: a written choice still amber', P, 'export const decisionPending = (waiting: boolean, choice: string | null) => waiting && choice == null', 'export const decisionPending = (waiting: boolean, choice: string | null) => waiting'),
    ('M9 watch rows: absent read as empty (no OFFLINE)', V, '  if (!Array.isArray(raw)) return null', '  if (!Array.isArray(raw)) return []'),
    ('M10 409: keys stay after WINDOW_CLOSED', V, "      {closed ? (\n        <Line>{w.failure('WINDOW_CLOSED')}</Line>", "      {false ? (\n        <Line>{w.failure('WINDOW_CLOSED')}</Line>"),
    ('M11 keys locked by the local clock', V, 'disabled={busy} onClick={() => onDecide(GO)}', 'disabled={busy || left == null || left <= 0} onClick={() => onDecide(GO)}'),
    ('M12 another cagri lesson plays the P03 screen', 'src/screens/train/parts.tsx', "export const cagriPlayable = (lessonId: string) => lessonId === 'P03'", "export const cagriPlayable = (lessonId: string) => lessonId.startsWith('P')"),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) — NOT RUN'); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p03.test.ts'], capture_output=True, text=True, env=env)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}")
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
