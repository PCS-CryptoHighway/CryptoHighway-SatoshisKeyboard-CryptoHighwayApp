#!/usr/bin/env python3
"""W-5 (P06) mutation run (not a guard): each mutation must turn tests/w-train-p06.test.ts RED; the file is restored after."""
import os, subprocess, sys
S = 'src/screens/train/patterns/zamana-yayma/sunum.ts'
K = 'src/screens/train/patterns/zamana-yayma/kip.ts'
V = 'src/screens/train/patterns/zamana-yayma/P06.tsx'
M = [
    ('M1 scorecard: leader from the pilot record, not the ledger', S, "const ahead = df && typeof df === 'object' && !Array.isArray(df) ? text((df as Obj).onde) : text(so.onde)", 'const ahead = text(so.onde)'),
    ('M2 scorecard: fee unsigned', S, "export const minusText = (usd: number, l: MoneyLang) => (direction(usd) === 0 ? fmtUsd(usd, l) : `-${fmtUsd(usd, l)}`)", 'export const minusText = (usd: number, l: MoneyLang) => fmtUsd(usd, l)'),
    ('M3 scorecard: low-high keeps decimals above 1000', S, 'priceAt(f, l, f > 1000 ? 0 : 2)', 'priceAt(f, l, 2)'),
    ('M4 scorecard: badge long interval', S, "× ${interval == null ? DASH : intervalLabel(interval, l)}`", "× ${interval == null ? DASH : intervalLong(interval, w)}`"),
    ('M5 zero PnL signed', S, 'export const pnlText = (usd: number, l: MoneyLang) => (direction(usd) === 0 ? fmtUsd(usd, l) : fmtSignedUsd(usd, l))', 'export const pnlText = (usd: number, l: MoneyLang) => fmtSignedUsd(usd, l)'),
    ('M6 qty digits: SOL 6', S, '({ BTC: 6, ETH: 5, SOL: 3 }', '({ BTC: 6, ETH: 5, SOL: 6 }'),
    ('M7 kare 3: VALUE not gated by live', S, "const value = (x: number | null): Cell => ({ ...usd(gate(x)), role: live ? 'metin' : 'soluk' })", "const value = (x: number | null): Cell => ({ ...usd(x), role: 'metin' })"),
    ('M8 kare 3: NET not gated by live', S, "    { label: w.t('ikiplan.net'), now: pnl(gate(a.net)), spread: pnl(gate(b.net)) },", "    { label: w.t('ikiplan.net'), now: pnl(a.net), spread: pnl(b.net) },"),
    ('M9 counter: seconds above an hour', S, '  if (s < 3_600) return `${p(dk)}:${p(s % 60)}`', '  if (s < 86_400) return `${p(dk)}:${p(s % 60)}`'),
    ('M10 counter: ENDING when a slice is due', S, "  if (g.siradakiParcaMs != null) return w.t('ikiplan.fiyatBekleniyor')\n", ''),
    ('M11 summary: a stale preview drawn', S, 'const p = o && samePlan(o.plan, chosen) ? o : null', 'const p = o'),
    ('M12 lock order: pick before feed', S, "  if (!feedLive || offline) return 'cevrimdisi'\n  if (pick == null) return 'secimYok'", "  if (pick == null) return 'secimYok'\n  if (!feedLive || offline) return 'cevrimdisi'"),
    ('M13 kip: P14 opens as P06', K, "export const p14Kip = (keys: readonly string[]) => P14_KEYS.every((k) => keys.includes(k)) && P06_SETUP_KEYS.every((k) => !keys.includes(k))", 'export const p14Kip = (keys: readonly string[]) => false'),
    ('M14 setup: a broken amount list kept', K, '  if (ti.length !== t.length || pi.length !== p.length) return null\n', ''),
    ('M15 view: LEAVE in one tap', V, "export const leaveStep = (confirming: boolean): 'ask' | 'send' => (confirming ? 'send' : 'ask')", "export const leaveStep = (confirming: boolean): 'ask' | 'send' => 'send'"),
    ('M15b view: LEAVE asks but the view sends anyway', V, "    if (leaveStep(confirm) === 'ask') {\n      setConfirm(true)\n      timer.current = setTimeout(() => setConfirm(false), LEAVE_CONFIRM_MS)\n      return\n    }", "    if (leaveStep(confirm) === 'ask') {\n      setConfirm(true)\n      timer.current = setTimeout(() => setConfirm(false), LEAVE_CONFIRM_MS)\n    }"),
    ('M16 view: live cells ignore a failed read', V, 'const live = g.canli != null && player.failure == null', 'const live = g.canli != null'),
    ('M17 preview: a 404 keeps asking', V, "  const lasting = f === 'account' || f === 'closed' || f === 'notFound' || f === 'notReady' || f === 'CAMPAIGN_CLOSED'", "  const lasting = f === 'account' || f === 'closed'"),
]
env = {**os.environ, 'SK_SERVER_DIR': '../Server', 'SK_IOS_DIR': '../IOS'}
held = 0
for name, path, a, b in M:
    src = open(path).read()
    if src.count(a) != 1:
        print(f'{name}: ANCHOR {src.count(a)} (not 1) — NOT RUN'); continue
    open(path, 'w').write(src.replace(a, b))
    try:
        r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-train-p06.test.ts'], capture_output=True, text=True, env=env)
    finally:
        open(path, 'w').write(src)
    red = r.returncode != 0
    held += red
    print(f"{name}: {'HELD (red)' if red else 'ESCAPED (green)'}")
print(f'{held}/{len(M)} held')
sys.exit(0 if held == len(M) else 1)
