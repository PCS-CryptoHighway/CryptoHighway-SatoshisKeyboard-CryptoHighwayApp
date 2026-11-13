#!/usr/bin/env python3
"""W-12 (P12) mutation run (not a guard): each mutation must turn tests/w-train-p12.test.ts RED; the file is restored after."""
import os, subprocess, sys
P = 'src/screens/train/patterns/tp-sl-tur/P12Parts.tsx'
V = 'src/screens/train/patterns/tp-sl-tur/P12.tsx'
M = [
    ('M1 open state: the 409 OFFLINE answer not first', P, '  if (o.offlineAnswer) return \'cevrimdisi\'\n', ''),
    ('M2 open state: no server live but feed live counted as open', P, "  if (!o.live) return o.feedLive ? 'kayitOkunuyor' : 'cevrimdisi'", "  if (!o.live) return o.feedLive ? 'acik' : 'cevrimdisi'"),
    ('M3 pair lock: busy ignored', P, "export const pairOpen = (running: boolean, s: OpenState, busy: boolean) => running && s === 'acik' && !busy", "export const pairOpen = (running: boolean, s: OpenState, busy: boolean) => running && s === 'acik'"),
    ('M4 pair lock: CLOSING keeps it open', P, "running && s === 'acik' && !busy", "running && (s === 'acik' || s === 'kapaniyor') && !busy"),
    ('M5 decision: ROUND_CLOSED drawn as an error line', P, "f === 'ROUND_CLOSED' ? 'yenile' :", "f === 'ROUND_CLOSED' ? 'hata' :"),
    ('M6 decision: MARKET_OFFLINE as an error line', P, "f === 'MARKET_OFFLINE' ? 'cevrimdisi' : 'hata'", "'hata'"),
    ('M7 live net drawn while OFFLINE', P, "const net = s === 'acik' || s === 'kapaniyor' ? (g?.canli?.acik?.netP1x ?? null) : null", 'const net = g?.canli?.acik?.netP1x ?? null'),
    ('M8 closed ticket: the fee unsigned', P, 'const feeAt = (p1x: number, l: MoneyLang) => pnlAt(-p1x, l)', 'const feeAt = (p1x: number, l: MoneyLang) => pnlAt(p1x, l)'),
    ('M9 afterwards: the wrong-order moments give a number', P, 'afterMs == null || t1Ms == null || afterMs < t1Ms ? null', 'afterMs == null || t1Ms == null ? null'),
    ('M10 afterwards: an unknown value gets a level', P, "  if (after === 'TP' || after === 'SL') return cikis == null", "  if (typeof after === 'string') return cikis == null"),
    ('M11 afterwards: a non-HAND round is followed', P, "  if (text(s?.res) !== 'HAND' || i == null || i < 1) return { kind: 'yok' }", "  if (i == null || i < 1) return { kind: 'yok' }"),
    ('M12 mirror: ratio with two digits', P, 'fmtMultiplier(x, l, { min: 1, max: 1 })', 'fmtMultiplier(x, l, { min: 2, max: 2 })'),
    ('M13 mirror: bars not relative to the larger', P, '(x == null || !(top > 0) || !(x > 0) ? 0 : Math.min(x / top, 1))', '(x == null || !(x > 0) ? 0 : 1)'),
    ('M14 mirror: a side without hand closes counted', P, '  const any = n != null ? n > 0 : [done, watched ?? 0, voids ?? 0].some((x) => x > 0)\n  if (!any) return EMPTY\n', ''),
    ('M15 mirror: VOID count dropped from a side', P, "  if (voids != null && voids > 0) s += ` · ${whole(voids, l)} ${w.t('p12.void')}`\n", ''),
    ('M16 ledger: AFTER drawn for a non-HAND round', P, "  if (res !== 'HAND') return EMPTY\n  if (after == null)", '  if (after == null)'),
    ('M17 ledger: HAND exit as a level colour', P, "res === 'HAND' ? { text: w.t('p12.elle'), role: 'veri' }", "res === 'HAND' ? { text: w.t('p12.elle'), role: 'amber' }"),
    ('M18 ledger: rounds left computed, not the server', P, '  const left = num(z.kalan)', '  const left = o.target != null && n != null ? o.target - n : null'),
    ('M19 preview: the fee label not the lesson rate', P, "feeLabel: w.t('p12.ucretYuzde', { p1: feePercent(feeRate, l) }),", "feeLabel: w.t('p12.ucretYuzde', { p1: feePercent(0.002, l) }),"),
    ('M20 preview: a plan-less answer counted live', P, "o.atr == null || o.plan == null ? 'bekleniyor' : 'canli'", "o.atr == null ? 'bekleniyor' : 'canli'"),
    ('M21 view: VOID line number = the seq', V, '  if (last?.state === \'VOID\') return { void: closed.length + 1 }', "  if (last?.state === 'VOID') return { void: last.seq }"),
    ('M22 view: HOLD sends a request', V, "onHold={() => playTrain('action')}", "onHold={() => void player.decide(round.id, { islem: 'tut' })}"),
    ('M23 view: START sends a choice', V, "player.openRound('tp-sl-tur', {})", "player.openRound('tp-sl-tur', { slAtr: 1 })"),
    ('M24 view: CLOSING badge never shown', V, "g?.kapatIstegiMs != null ? <Badge tone=\"amber\" dot>{t('p12.yol.kapaniyor')}</Badge> :", 'false ? null :'),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) - NOT RUN', flush=True); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p12.test.ts'], capture_output=True, text=True, env=env, stdin=subprocess.DEVNULL)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}", flush=True)
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
