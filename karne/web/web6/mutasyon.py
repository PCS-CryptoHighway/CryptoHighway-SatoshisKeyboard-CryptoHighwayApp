# Web-6 mutation round: each mutant must turn its own test red; K0 (comment only) must stay green.
# Run: python3 karne/web/web6/mutasyon.py (every file is restored after its run).
import subprocess, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
T = 'tests/web6-sunucu.test.ts'
M = [
 ('D1 BUY rounds down', 'src/api/coins.ts', "    const gross = ceilDiv(num_, den)", "    const gross = num_ / den", T),
 ('D2 fee bps drift', 'src/api/coins.ts', "export const DESK_FEE_BPS = 10n", "export const DESK_FEE_BPS = 20n", T),
 ('D3 SELL net rounds up', 'src/api/coins.ts', "  const net = (num_ * feeNum) / (den * 10_000n)", "  const net = ceilDiv(num_ * feeNum, den * 10_000n)", T),
 ('D4 off-step amount passes', 'src/api/coins.ts', "    if (amountE8 % stepE8 !== 0n) return { kind: 'offStep', step }\n", "\n", T),
 ('D5 no minimum', 'src/api/coins.ts', "  if (amount.belowMinimum) return { kind: 'belowMinimum' }\n", "\n", T),
 ('D6 retry with a new key', 'src/store/sunucu/coins.ts', "  if (!r.ok && r.reason === 'offline') r = await postDeskTrade(req)", "  if (!r.ok && r.reason === 'offline') r = await postDeskTrade({ ...req, clientKey: req.clientKey + 'x' })", T),
 ('D7 key kept across a new amount', 'src/screens/Coins.tsx', "    setKey(newKey())\n    setConfirming(false)\n  }, [input, side])", "    setConfirming(false)\n  }, [input, side])", T),
 ('D8 desk key without a live price', 'src/screens/Coins.tsx', "disabled={!ready || !live || busy}", "disabled={!ready || busy}", T),
 ('H1 a coin row without amount reads as zero', 'src/api/coins.ts', "  if (r.coinSymbol === undefined || r.quantityE8 === undefined) return 'skip'", "  if (r.coinSymbol === undefined) return 'skip'\n  if (r.quantityE8 === undefined) return { coinSymbol: String(r.coinSymbol), quantityE8: 0n, availableE8: 0n }", T),
 ('P1 general network listed as a coin', 'src/api/coins.ts', "    if (p !== 'general' && p.status === 'ACTIVE') out.push(p)", "    if (p !== 'general') out.push(p)", T),
 ('R1 seat keyboard half pair reads', 'src/api/m4.ts', "  if (tier === undefined || plus === undefined || (tier == null) !== (plus == null) || leverage == null || batteryGold == null) return undefined", "  if (tier === undefined || plus === undefined || leverage == null || batteryGold == null) return undefined", T),
 ('B1 MF board tier not drawn', 'src/screens/MergeFall.tsx', "{board?.you?.tier && ", "{false && board?.you?.tier && ", T),
 ('K0 control: comment only', 'src/api/coins.ts', "export const E8 = 100_000_000n", "// control\nexport const E8 = 100_000_000n", T),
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
