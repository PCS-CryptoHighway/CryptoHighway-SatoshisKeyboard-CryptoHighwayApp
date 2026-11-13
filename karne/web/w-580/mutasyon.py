#!/usr/bin/env python3
"""Blok 580 mutation run (not a guard): each mutation must turn tests/w-train-p05.test.ts RED; the file is restored after."""
import os, subprocess, sys
D = 'src/screens/train/patterns/tp-sl-tur/'
M = [
    ('M1 meter: the threshold not gold', D + 'P05Parts.tsx', "role: r.atThreshold ? 'amber' : 'veri'", "role: 'veri'"),
    ('M2 badge: OFFLINE no longer first', D + 'P05Parts.tsx', "  if (offline) return { kind: 'cevrimdisi' }\n  switch (phase) {\n    case null:\n      return { kind: 'sakin' }", "  switch (phase) {\n    case null:\n      return { kind: 'sakin' }"),
    ('M3 trail: the scale ignores the top', D + 'P05Parts.tsx', 'const ceil = Math.max(fl, top ?? now ?? 0, now ?? 0, dec ?? 0) * TRAIL_ROOM', 'const ceil = Math.max(fl, now ?? 0, dec ?? 0) * TRAIL_ROOM'),
    ('M4 replay: no lead candles', D + 'P05Parts.tsx', 'export const REPLAY_LEAD = 4', 'export const REPLAY_LEAD = 0'),
    ('M5 note: 429 read as unreachable', D + 'P05Parts.tsx', "    if (status === 429) return 'sinirli'\n", ''),
    ('M6 flag window: keys drawn while locked', D + 'P05.tsx', '      {!locked && (\n        <div className="flex gap-2">', '      {(true || !locked) && (\n        <div className="flex gap-2">'),
    ('M7 meters: absent field read as present', D + 'P05.tsx', '  if (!Array.isArray(raw)) return null', '  if (!Array.isArray(raw)) return []'),
    ('M8 429 line: P01 draws nothing', D + 'P01.tsx', "if (!o) return limited ? <Line>{t('trainScreen:rateLimited')}</Line> :", 'if (!o) return'),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) — NOT RUN'); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p05.test.ts'], capture_output=True, text=True, env=env)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}")
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
