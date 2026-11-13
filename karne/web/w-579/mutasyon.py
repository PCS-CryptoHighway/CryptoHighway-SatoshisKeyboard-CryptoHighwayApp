#!/usr/bin/env python3
"""Blok 579 mutation run (not a guard): each mutation must turn tests/w-train-p01.test.ts RED; the file is restored after."""
import os, subprocess, sys
D = 'src/screens/train/patterns/tp-sl-tur/'
M = [
    ('M1 trail: a zero net counts as a win', D + 'P01Parts.tsx', "(closedNets[i] > 0 ? 'kazanc'", "(closedNets[i] >= 0 ? 'kazanc'"),
    ('M2 ticket: SL share from the TP side', D + 'P01Parts.tsx', 'const g = (entry - sl) / w', 'const g = (tp - entry) / w'),
    ('M3 button: 429 shows OFFLINE', D + 'P01Parts.tsx', "    case 'canli':\n    case 'sinirli':\n      return { kind: 'baslat', n }", "    case 'canli':\n      return { kind: 'baslat', n }\n    case 'sinirli':\n      return { kind: 'cevrimdisi' }"),
    ('M4 kip: P12 no longer forbids FLAG_MS', D + 'kip.ts', "'TP_SL_VARSAYILAN', 'FLAG_MS',", "'TP_SL_VARSAYILAN',"),
    ('M5 loop: a lasting failure keeps asking', D + 'P01.tsx', "next: lasting ? 'stop' : 'backoff'", "next: 'backoff'"),
    ('M6 rows: the plan drawn for another step', D + 'P01.tsx', 'sameStep(o.tpAtr, tpKat, step) && sameStep(o.slAtr, slKat, step) && (', 'true && ('),
    ('M7 grid: the default index ignored', D + 'kip.ts', 'defaultIndex: found < 0 ? 0 : found', 'defaultIndex: 0'),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) — NOT RUN'); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p01.test.ts'], capture_output=True, text=True, env=env)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}")
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
