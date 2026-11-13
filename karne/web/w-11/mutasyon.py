#!/usr/bin/env python3
"""W-11 (P11) mutation run (not a guard): each mutation must turn tests/w-train-p11.test.ts RED; the file is restored after."""
import os, subprocess, sys
P = 'src/screens/train/patterns/tp-sl-tur/P11Parts.tsx'
V = 'src/screens/train/patterns/tp-sl-tur/P11.tsx'
M = [
    ('M1 rate: the 0..1 ratio drawn as percent units', P, 'export const rateText = (r: number, l: MoneyLang) => fmtPercent(ratePercent(r), l)', 'export const rateText = (r: number, l: MoneyLang) => fmtPercent(r, l)'),
    ('M2 stop %: no decimals', P, 'export const stopPercent = (p: number, l: MoneyLang) => fmtPercent(p, l, { min: 2, max: 2 })', 'export const stopPercent = (p: number, l: MoneyLang) => fmtPercent(p, l)'),
    ('M3 money: zero takes the data role', P, "p1x == null ? EMPTY : { text: pnlAt(p1x, l), role: p1x > 0 ? 'veri' : p1x < 0 ? 'zarar' : 'soluk' }", "p1x == null ? EMPTY : { text: pnlAt(p1x, l), role: p1x >= 0 ? 'veri' : 'zarar' }"),
    ('M4 preview: an answer of another choice drawn', P, 'o && c && o.iv === c.iv && sameStep(o.slAtr, c.slAtr, step) ? o : null', 'o'),
    ('M5 preview state: no ATR counts as live', P, "current.atr == null || current.plan == null ? 'bekleniyor' : 'canli'", "'canli'"),
    ('M6 open row: the closed count, not the server n', P, '  const row = k + 1\n', '  const row = closed + 1\n'),
    ('M7 open row: beyond the target kept', P, '  if (target != null && row > Math.min(target, MAX_ROWS)) return null\n', ''),
    ('M8 open row: STOP % derived on the client', P, "          EMPTY,\n          cell(a.feeRate, 'vurgu'", "          cell(a.feeRate, 'metin', (x) => stopPercent(x, l)),\n          cell(a.feeRate, 'vurgu'"),
    ('M9 scorecard: GROSS drawn before a round closed', P, '    gross: played ? money(num(k.brutP1x), l) : EMPTY,', '    gross: money(num(k.brutP1x), l),'),
    ('M10 scorecard: the fee unsigned', P, "{ text: pnlAt(-fee, l), role: fee > 0 ? 'zarar' : 'metin' }", "{ text: pnlAt(fee, l), role: fee > 0 ? 'zarar' : 'metin' }"),
    ('M11 footer: VOID count dropped', P, "  if (voids != null && voids > 0) parts.push(w.t('p11.voidSayisi', { p1: whole(voids, w.lang) }))\n", ''),
    ('M12 footer: always the singular', P, "{ p1: whole(left, w.lang), count: left }", "{ p1: whole(left, w.lang), count: 1 }"),
    ('M13 waiting line beside the sentence', P, '  if (!o.campaignOpen || said || o.target == null) return null', '  if (!o.campaignOpen || o.target == null) return null'),
    ('M14 candle key: a made-up name for an unknown interval', P, "export const candleName = (iv: string, w: P11Words) => (iv === '1m' || iv === '15m' ? w.t(`p11.mum.${iv}`) : DASH)", 'export const candleName = (iv: string, w: P11Words) => intervalLabel(iv, w.lang)'),
    ('M15 ticket: TP shows the entry', P, '    tp: g?.tp != null ? priceAt(g.tp, l) : DASH,', '    tp: g?.giris != null ? priceAt(g.giris, l) : DASH,'),
    ('M16 threshold: the ATR part dropped', P, "${e.x == null ? '' : ` · ${timesAtrAt(e.x, l)}`}", ''),
    ('M17 same fee: F/R as the stop percent', P, 'feeR: rateText(a.ucretOrani, w.lang)', 'feeR: stopPercent(a.ucretOrani, w.lang)'),
    ('M18 badge: the target dropped', P, "o.target == null ? whole(n, l) : `${whole(n, l)} / ${whole(o.target, l)}`", 'whole(n, l)'),
    ('M19 loop: 429 clears the last answer', V, "  if (r.status === 429) return { keep: true,", "  if (r.status === 429) return { keep: false,"),
    ('M20 loop: a lasting failure keeps asking', V, "  const lasting = f === 'account' || f === 'closed' || f === 'notFound' || f === 'notReady' || f === 'CAMPAIGN_CLOSED'", "  const lasting = f === 'account' || f === 'closed'"),
    ('M21 VOID line: not the LAST finished round', V, '.sort((a, b) => b.seq - a.seq)[0]', '[0]'),
    ('M22 choice: a running round ignores its decision', V, '  if (o.running) return o.running.slAtr == null ? null : { iv: o.running.iv ?? o.defaultInterval, slAtr: o.running.slAtr }\n', ''),
    ('M23 START body: the client sends TP', V, "{ iv: choice.iv, slAtr: choice.slAtr })", "{ iv: choice.iv, slAtr: choice.slAtr, tpAtr: kip.tpTimes })"),
    ('M24 running round: the candle keys open', V, '  const locked = running != null || player.busy', '  const locked = player.busy'),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) - NOT RUN', flush=True); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p11.test.ts'], capture_output=True, text=True, env=env, stdin=subprocess.DEVNULL)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}", flush=True)
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
