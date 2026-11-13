#!/usr/bin/env python3
"""X167 mutation run (not a guard): each must turn tests/w-x167-compare.test.ts or theme-lint RED; restored after."""
import os, subprocess, sys
M = [
    ('M1 ch compare = gold', 'packages/sk-core/src/theme/palette.ts', "    compare: '#A78BFA',", "    compare: '#FFC24B',"),
    ('M2 amber compare = the ch byte', 'packages/sk-core/src/theme/palette.ts', "    compare: '#c9a0ff',", "    compare: '#A78BFA',"),
    ('M3 css amber token missing', 'src/theme/tokens.css', "  --color-compare: #c9a0ff;\n", ''),
    ('M4 table role back to gold', 'src/screens/train/patterns/zamana-yayma/IkiPlanTablosu.tsx', "  simdi: 'text-compare',", "  simdi: 'text-gold',"),
    ('M5 chart line back to gold', 'src/screens/train/patterns/zamana-yayma/P06.tsx', 'color: palette.compare,', 'color: palette.gold,'),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} — NOT RUN'); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-x167-compare.test.ts', 'tests/theme-lint.test.ts'], capture_output=True, text=True, env=env)
    finally:
        open(path, 'w').write(src)
    held += r.returncode != 0
    print(f"{name}: {'HELD (red)' if r.returncode else 'ESCAPED (green)'}")
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
