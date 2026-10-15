#!/usr/bin/env python3
# Web Blok 213 mutation run: each mutant undoes one change of the block; the named tests must go red.
# Run from the repo root: SK_SERVER_DIR=../Server python3 karne/web/w-ayna-213/mutasyon.py
import subprocess, sys, os
TESTS = ['tests/w-ayna-213.test.ts', 'tests/w-tr-onay-6.test.ts', 'tests/demo-zincir.test.ts', 'tests/urun-yuzeyi.test.ts', 'tests/w-paket-113.test.ts', 'tests/w-tr-taslak.test.ts']
M = [
  ('M1 ledger keeps W1', 'src/i18n/tr-onaysiz.json', '{}', '{"strike": ["result.flat"]}'),
  ('M1b ledger keeps an approved forge line', 'src/i18n/tr-onaysiz.json', '{}', '{"forge": ["ladder.real.pal"]}'),
  ('M2 order.optional pending again', 'src/i18n/tr-pending.json', '"order.problem.sl.short",', '"order.problem.sl.short",\n    "order.optional",'),
  ('M3 ladder pal names Jupiter Perps', 'src/i18n/en/forge.json', "An on-chain perps exchange's cap", 'Jupiter Perps cap'),
  ('M4 ladder TR says sınırı', 'src/i18n/tr/forge.json', "Hyperliquid'in tavanı", "Hyperliquid'in sınırı"),
  ('M5 Vote bar says Pyth', 'packages/sk-core/src/rules/community.ts', 'Bar: on-chain oracle price', 'Bar: Pyth price'),
  ('M6 outside lists Pyth', 'src/i18n/surface-map.json', '"Binance, OKX, Bitget, Hyperliquid"', '"Binance, Pyth, OKX, Bitget, Hyperliquid"'),
  ('M7 a curly apostrophe back in en', 'src/i18n/en/agent.json', "I'll count for you", 'I’ll count for you'),
  ('M8 curly back in web-overrides', 'src/content/info/web-overrides.json', "Binance's BTC trades", 'Binance’s BTC trades'),
  ('M9 Server copy straightened', 'src/i18n/en/forge.json', 'That item isn’t an identical copy.', "That item isn't an identical copy."),
  ('M10 other chain word on the ladder', 'src/i18n/en/forge.json', "An on-chain perps exchange's cap", "An on-chain perps exchange's mint cap"),
  ('M11 curly back in a shown code string', 'packages/sk-core/src/rules/growth.ts', "Winning isn't required.", 'Winning isn’t required.'),
]
def run():
    r = subprocess.run(['npx', 'vitest', 'run', *TESTS], capture_output=True, text=True)
    return r.returncode
ok = True
if run() != 0: print('CONTROL red: stop'); sys.exit(2)
print('CONTROL green')
for name, f, a, b in M:
    s = open(f, encoding='utf-8').read()
    assert s.count(a) >= 1, (name, a)
    open(f, 'w', encoding='utf-8').write(s.replace(a, b, 1))
    try: rc = run()
    finally: open(f, 'w', encoding='utf-8').write(s)
    print(name, 'RED' if rc else 'GREEN (survived)'); ok &= rc != 0
if run() != 0: print('CONTROL after: red'); ok = False
else: print('CONTROL after green')
sys.exit(0 if ok else 1)
