#!/usr/bin/env python3
# W5 economy mutation exam: each mutation is applied to one file (backup → mutate → vitest → restore from backup).
import json, shutil, subprocess, sys, os
# usage (from the repo root): python3 karne/web/w6-ekonomi/mutasyon.py [M1 M2 …]
W = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
TESTS = ['tests/demo-zincir.test.ts', 'tests/ekonomi-contract.test.ts', 'tests/ekonomi-sunucu.test.ts']

M = [
 ('M1 AppBar draws the made-up address again', 'src/components/layout/AppBar.tsx', [
   ("                {wallet.handle}\n", "                {wallet.handle} {shortAddress(wallet.address)}\n"),
   ("import { useGame } from '../../store/store'\n", "import { useGame } from '../../store/store'\nimport { shortAddress } from '@ch/sk-core/rules/handles'\n")]),
 ('M2 Wallet shows "confirmed in X s"', 'src/screens/Wallet.tsx', [
   ("      <span className={`text-right tabular-nums ${positive", "      <span>{t('activity.confirmed', { s: 1 })}</span>\n      <span className={`text-right tabular-nums ${positive")]),
 ('M3 AppBar balances from the in-browser store', 'src/components/layout/AppBar.tsx', [
   ("  const { balances, failure } = useServerBalances()\n", "  const { failure } = useServerBalances()\n  const balances = useGame((s) => s.balances) as never as null\n")]),
 ('M4 Packs offers a KEYS price', 'src/screens/Packs.tsx', [
   ("        {PACK_CURRENCIES.map((c) => (", "        {[...PACK_CURRENCIES, 'keys' as PackCurrency].map((c) => (")]),
 ('M5 Inventory badge says CORE NFT', 'src/screens/Inventory.tsx', [
   ("                          badge={t('badge.inGame')}\n", "                          badge={t('badge.coreNft')}\n")]),
 ('M6 Recipe opens the Core NFT ⓘ', 'src/screens/forge/Recipe.tsx', [
   ("        <Info id=\"forge.recipe\" />\n      </h2>", "        <Info id=\"forge.recipe\" />\n        <Info id=\"forge.nft\" />\n      </h2>")]),
 ('M7 Forge reads the local hot streak', 'src/screens/Forge.tsx', [
   ("  const items = useForgeItems()\n", "  const items = useForgeItems()\n  const localHot = useGame((s) => s.forgeHot)\n  void localHot\n"),
   ("import { useTranslation } from '../i18n'\n", "import { useTranslation } from '../i18n'\nimport { useGame } from '../store/store'\n")]),
 ('M8 a missing keyUnits becomes 0 KEYS', 'src/api/ekonomi.ts', [
   ("  const keyUnits = b?.keyUnits === undefined ? null : num(b.keyUnits)\n", "  const keyUnits = b?.keyUnits === undefined ? 0 : num(b.keyUnits)\n")]),
 ('M9 a resent strike gets a new strikeId (double charge)', 'src/store/sunucu/ekonomi.ts', [
   ("  const result = await once(() => postForgeStrike({ strikeId, keyboardId, boost, copy: true }))\n", "  void strikeId\n  const result = await once(() => postForgeStrike({ strikeId: newId(), keyboardId, boost, copy: true }))\n")]),
 ('M10 the wallet is asked without a session', 'src/api/ekonomi.ts', [
   ("export const fetchWallet = (signal?: AbortSignal) => apiGet('/sk/wallet', parseWallet, { auth: true, signal })", "export const fetchWallet = (signal?: AbortSignal) => apiGet('/sk/wallet', parseWallet, { signal })")]),
 ('M11 the parser reads `h2o` instead of `h2oCenti`', 'src/api/ekonomi.ts', [
   ("  const h2oCenti = num(b?.h2oCenti)\n", "  const h2oCenti = num(b?.h2o)\n")]),
 ('M12 Fairness trusts the server (no recompute)', 'src/store/sunucu/ekonomi.ts', [
   ("    if (verifyRoll({ serverSeed, hash: r.seedHash, clientSeed: r.clientSeed, nonce: r.nonce, bps: r.bps })) valid++\n", "    if (verifyRoll || true) valid++\n")]),
 ('M13 sell-back offered on an older opening', 'src/store/sunucu/ekonomi.ts', [
   ("  return o.soldBackAt == null && o.id === latestId && now < Date.parse(o.buybackUntil)\n", "  return o.soldBackAt == null && latestId != null && now < Date.parse(o.buybackUntil)\n")]),
 ('M14 a new session keeps the last player\'s wallet', 'src/store/sunucu/ekonomi.ts', [
   ("subscribeSession(() => useEconomy.setState(", "void subscribeSession; (() => useEconomy.setState(")]),
 ('K0 control: a comment only', 'src/screens/Wallet.tsx', [
   ("// W5: the wallet is the game server's", "// (control) W5: the wallet is the game server's")]),
]

def run():
    r = subprocess.run(['npx', 'vitest', 'run', '--project', 'rules', *TESTS, '--reporter=dot'], cwd=W, capture_output=True, text=True)
    return r.returncode

results = []
only = sys.argv[1:]
for name, path, reps in M:
    if only and not any(name.startswith(o) for o in only):
        continue
    full = os.path.join(W, path)
    backup = full + '.mutbak'
    shutil.copyfile(full, backup)
    try:
        s = open(full).read()
        for a, b in reps:
            assert s.count(a) == 1, (name, a)
            s = s.replace(a, b)
        open(full, 'w').write(s)
        code = run()
        results.append((name, 'RED' if code != 0 else 'GREEN'))
        print(name, '→', 'RED' if code != 0 else 'GREEN', flush=True)
    finally:
        shutil.move(backup, full)
print(json.dumps(results, ensure_ascii=False))
