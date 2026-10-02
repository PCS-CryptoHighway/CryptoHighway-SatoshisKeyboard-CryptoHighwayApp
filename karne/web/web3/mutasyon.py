# Web-3 mutation round: each mutant must turn its own test red; K0 (comment only) must stay green.
# Run from anywhere: python3 karne/web/web3/mutasyon.py (every file is restored after its run).
import subprocess, sys, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
M=[
 ('M1 link answer patched, wallet not re-read','src/store/sunucu/ekonomi.ts',"  if (result.ok) await accountLinked()\n  return result","  if (result.ok) useEconomy.setState({ wallet: { data: result.data, failure: null } })\n  return result",'tests/web3-sunucu3.test.ts'),
 ('M2 strike drops the material','src/store/sunucu/ekonomi.ts',"{ strikeId, keyboardId, boost, copy: false, materialId: material }","{ strikeId, keyboardId, boost, copy: true }",'tests/web3-sunucu3.test.ts'),
 ('M3 board row needs a market (pre-S2-b\')','src/api/sk.ts',"  const marketId = strOrNull(r?.marketId)\n  const rank","  const marketId = str(r?.marketId) ?? undefined\n  const rank",'tests/terminal-sunucu.test.ts'),
 ('M4 hidden row may carry a market','src/api/sk.ts',"position != null || side != null || marketId != null || copyable) return null","position != null || side != null || copyable) return null",'tests/terminal-sunucu.test.ts'),
 ('M5 trade source not read','src/api/terminal.ts',"const source = t?.source === undefined ? null : (TRADE_SOURCES.find((x) => x === t.source) ?? undefined)","const source = null as TradeSource | null | undefined",'tests/terminal-sunucu.test.ts'),
 ('M6 gift pack sends a currency','src/store/sunucu/ekonomi.ts',"postPackOpen({ openingId, packId: 'cosmetic', gift: true })","postPackOpen({ openingId, packId: 'cosmetic', currency: 'gold' })",'tests/web3-sunucu3.test.ts'),
 ('M7 margin keys from the local balance','src/screens/terminal/OrderPanel.tsx',"  const { balances } = useServerBalances()\n","  const { balances } = { balances: { usdCents: useGame((s) => s.balances.usd) * 100 } }\n",'tests/web3-sunucu3.test.ts'),
 ('M8 KARAR 36 sentence reverted','src/i18n/en/account.json','"server.accountRequired": "Connect your account with Apple or Google first."','"server.accountRequired": "Only accounts linked with Apple or Google can use this on the game server."','tests/ekonomi-contract.test.ts'),
 ('M9 preview ignores the material','src/api/ekonomi.ts',"const q = material === 'copy' ? 'copy=1' : `copy=0&material=${encodeURIComponent(material)}`","const q = 'copy=1'",'tests/web3-sunucu3.test.ts'),
 ('M10 cosmetics shelf unfiltered','src/api/ekonomi.ts',"?query=${encodeURIComponent('item.itemCode==SK_COSMETIC')}&limit","?limit",'tests/web3-sunucu3.test.ts'),
 ('M11 First Strike gift read as costs waived','src/screens/terminal/TradeHistory.tsx',"{fmtUsd(trade.costs.total)}\n                    {trade.costsGifted","{trade.costsGifted ? '' : fmtUsd(trade.costs.total)}\n                    {trade.costsGifted",'tests/web3-sunucu3.test.ts'),
 ('M12 quote keyboard dropped','src/api/terminal.ts',"leverage, markPrice, priceAt, battery: { gold, h2o, networkFeeH2o }, keyboard }","leverage, markPrice, priceAt, battery: { gold, h2o, networkFeeH2o }, keyboard: null }",'tests/terminal-sunucu.test.ts'),
 ('K0 control: comment only','src/api/sk.ts',"export type FunBoardState = 'live' | 'flat' | 'hidden'","// control\nexport type FunBoardState = 'live' | 'flat' | 'hidden'",'tests/terminal-sunucu.test.ts'),
]
res=[]
for name,f,a,b,test in M:
    p=os.path.join(ROOT,f); orig=open(p).read()
    if orig.count(a)!=1: res.append((name,'ANCHOR?')); continue
    if test is None: res.append((name,'NO TEST (see note)')); continue
    open(p,'w').write(orig.replace(a,b))
    try:
        r=subprocess.run(['npx','vitest','run',test],cwd=ROOT,capture_output=True,text=True,timeout=400)
        red = r.returncode!=0
    finally:
        open(p,'w').write(orig)
    res.append((name,'RED' if red else 'green'))
for n,v in res: print(f'{v:6} {n}')
print('git clean:', subprocess.run(['git','status','--short'],cwd=ROOT,capture_output=True,text=True).stdout.strip() or 'yes')
