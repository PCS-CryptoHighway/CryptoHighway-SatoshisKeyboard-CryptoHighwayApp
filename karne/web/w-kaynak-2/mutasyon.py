#!/usr/bin/env python3
"""W-kaynak-2 guards (`tests/w-kaynak-2.test.ts` + neighbours) mutation run.
Each mutation puts back a number the page does not show: an LFK sheet that reads this browser's game while the page
draws the game server's answer (or the wrong server field, or a row the server does not say), the source pick drifting
from the page's (`own && me`, board with the server crowd), or the wallet address row the server keeps no source for, or a mint offered while the server mints nothing (KARAR 76), or the trial sheet\nmissing the manipulation positions the trial closes (KARAR 75 b).
The guards must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-kaynak-2/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
P = "src/content/info/live/play.ts"
A = "src/content/info/live/account.ts"
I = "src/store/sunucu/ilerleme.ts"
M = "src/store/sunucu/m4.ts"
L = "src/screens/Lfa.tsx"
IT = "src/screens/lfa/LfaItems.tsx"
C = "src/api/config.ts"
G = "src/content/info/live/growth.ts"
MA = "src/api/manip.ts"
T = "src/store/sunucu/terminal.ts"
TESTS = ["tests/w-kaynak-2.test.ts", "tests/w-info-cutoff-klavye.test.ts", "tests/w-info-mint-gizle.test.ts", "tests/w-sunucu-deger.test.ts", "tests/w-info-tr.test.ts", "tests/info.test.ts", "tests/demo-zincir.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "serverProgress forgets the LFK answer", [
        (I, "  const lfk = lfkSource(uid, useM4.getState())", "  const lfk = lfkSource(uid, useM4.getState()) && null"),
    ]),
    ("M2", "RED", "lfkSource ignores the session (another player's rows)", [
        (M, "  return m4Own(uid) ? (s.lfk?.data ?? null) : null", "  return uid !== '' ? (s.lfk?.data ?? null) : null"),
    ]),
    ("M3", "RED", "lfa.board server rows without the server crowd", [
        (I, "    lfkBoard: lfk != null && m4Crowd(uid),", "    lfkBoard: lfk == null && m4Crowd(uid),"),
    ]),
    ("M4", "RED", "lfa.page runs today counted from the truncated run list", [
        (P, "        [L('lfa.runsToday'), fmtInt(you?.count ?? 0, lang())],\n        [L('bestToday')", "        [L('lfa.runsToday'), fmtInt(me.runs.length, lang())],\n        [L('bestToday')"),
    ]),
    ("M5", "RED", "lfa.page items back to the browser's", [
        (P, "        [L('lfa.lfkItems'), fmtInt(me.items.length, lang())],", "        [L('lfa.lfkItems'), fmtInt(ctx.game.lfa.items.length, lang())],"),
    ]),
    ("M6", "RED", "lfa.focus: the page's preview combo comes back as a server row", [
        (P, "        [L('focus.sessionCash'), fmtUsd(f.bankrollP1x / 100, lang())],\n      ]", "        [L('focus.sessionCash'), fmtUsd(f.bankrollP1x / 100, lang())],\n        [L('focus.combo'), fmtMultiplier(ctx.game.lfa.focus?.combo ?? 1, lang())],\n      ]"),
    ]),
    ("M7", "RED", "lfa.focus cash reads the stake, not the bankroll", [
        (P, "fmtUsd(f.bankrollP1x / 100, lang())", "fmtUsd(f.stakeP1x / 100, lang())"),
    ]),
    ("M8", "RED", "lfa.combo back to the browser's loadout", [
        (P, "  'lfa.combo': (ctx) => comboRows(ctx.server.lfk ? serverEffects(ctx.server.lfk) : loadoutEffects(lfaLoadout(ctx.game.lfa))),", "  'lfa.combo': (ctx) => comboRows(loadoutEffects(lfaLoadout(ctx.game.lfa))),"),
    ]),
    ("M9", "RED", "lfa.drops sure first item from the browser's flag", [
        (P, "dropRows(serverEffects(me), me.items.length === 0)", "dropRows(serverEffects(me), !ctx.game.lfa.firstDropDone)"),
    ]),
    ("M10", "RED", "lfa.grade draws a void run", [
        (P, "      if (!run || run.status !== 'DONE' || run.grade == null) return []", "      if (!run) return []"),
        (P, "L(run.kind === 'laser' ? 'grade.reflex' : 'grade.focus', { grade: run.grade })", "L(run.kind === 'laser' ? 'grade.reflex' : 'grade.focus', { grade: run.grade ?? '—' })"),
    ]),
    ("M11", "RED", "lfa.items equipped of the browser's slots", [
        (P, "        [L('items.equipped'), nOfMax(me.loadout.length, me.slots)],", "        [L('items.equipped'), nOfMax(me.loadout.length, ctx.game.lfa.loadout.length + 1)],"),
    ]),
    ("M12", "RED", "lfa.powers ignores the server session's used powers", [
        (P, "f?.powers.some((p) => p.itemId === item.id)", "ctx.game.lfa.focus?.usedActives.includes(item.id)"),
    ]),
    ("M13", "RED", "lfa.reforge/plus gold back to the browser's", [
        (P, "const serverGold = (ctx: LiveCtx) => unit(goldOf(ctx.server.balances), (n) => L('gold', { n }))", "const serverGold = (ctx: LiveCtx) => gold(ctx.game.balances.gold)"),
    ]),
    ("M14", "RED", "dice nonce: the browser's while the forge is closed (a row the server does not say)", [
        (P, "(me.forgeSeed ? [[L('diceNonce'), fmtInt(me.forgeSeed.nonceCount, lang())]] : [])", "[[L('diceNonce'), fmtInt(me.forgeSeed?.nonceCount ?? 0, lang())]]"),
    ]),
    ("M15", "RED", "reforges counted as 0 on an older server", [
        (P, "  me.items.every((i) => i.reforges != null) ? [[L('reforge.done')", "  me.items.length >= 0 ? [[L('reforge.done')"),
    ]),
    ("M16", "RED", "lfa.board best from the browser's runs", [
        (P, "        [L('yourBestToday'), you ? fmtInt(you.value, lang()) : L('lfa.noRunYet')],", "        [L('yourBestToday'), best(today(ctx, ctx.game.lfa.runs).map((r) => r.score), L('lfa.noRunYet'))],"),
    ]),
    ("M17", "RED", "the page's pick drifts from the sheets' (board without crowd)", [
        (L, "{server && crowd ? <ServerLfkBoard me={server}", "{server ? <ServerLfkBoard me={server}"),
    ]),
    ("M18", "RED", "bar.wallet address row back", [
        (A, "    if (!c.game.wallet) return [[L('wallet'), L('notConnected')]]\n    return [\n", "    if (!c.game.wallet) return [[L('wallet'), L('notConnected')]]\n    return [\n      [L('address'), c.game.wallet.address.slice(0, 4)],\n"),
    ]),
    ("M19", "RED", "wallet.handle address row back (same role)", [
        (A, "(c.game.wallet ? [[L('handle'), c.game.wallet.handle]] :", "(c.game.wallet ? [[L('handle'), c.game.wallet.handle], [L('address'), c.game.wallet.address.slice(0, 4)]] :"),
    ]),
    ("M20", "RED", "KARAR 76: the mint button drawn again without the switch", [
        (IT, "            {MINT_ON_SERVER && (\n              <button type=\"button\" disabled={selected.nft != null}", "            {(MINT_ON_SERVER || true) && (\n              <button type=\"button\" disabled={selected.nft != null}"),
    ]),
    ("M21", "RED", "KARAR 76: the inventory.nft sheet back without the switch", [
        (IT, "{MINT_ON_SERVER && <Info id=\"inventory.nft\" />}", "<Info id=\"inventory.nft\" />"),
    ]),
    ("M22", "RED", "KARAR 76: a Core NFT mark on the shelf without the switch", [
        (IT, "{MINT_ON_SERVER && it.nft ? ` · ${t('items.coreNft')}` : ''}", "{it.nft ? ` · ${t('items.coreNft')}` : ''}"),
    ]),
    ("M23", "RED", "KARAR 76: the mint address row without the switch", [
        (IT, "{MINT_ON_SERVER && selected.nft ? <span", "{selected.nft ? <span"),
    ]),
    ("M24", "RED", "KARAR 76: the switch born open", [
        (C, "export const MINT_ON_SERVER: boolean = import.meta.env?.VITE_SK_MINT === 'server'", "export const MINT_ON_SERVER: boolean = import.meta.env?.VITE_SK_MINT !== 'off'"),
    ]),
    ("M25", "RED", "KARAR 76: the SOL feed watched for a mint that is not offered", [
        (IT, "useWatchSymbols(MINT_ON_SERVER ? SOL : NONE)", "useWatchSymbols(SOL)"),
    ]),
    ("M26", "RED", "KARAR 76: reforge hidden too (more than the mint goes)", [
        (IT, "              {t('detail.reforge', { gold: fmtInt(reforgeCostGold(selected.rarity), currentLang()) })}", "              {MINT_ON_SERVER && t('detail.reforge', { gold: fmtInt(reforgeCostGold(selected.rarity), currentLang()) })}"),
    ]),
    ("M27", "RED", "KARAR 75 b: the trial sheet counts the terminal only", [
        (G, " + server.manipPositions.filter((p) => p.status === 'OPEN' && onTrial(p.keyboard)).length", ""),
    ]),
    ("M28", "RED", "KARAR 75 b: closed manipulation positions counted as closing", [
        (G, "server.manipPositions.filter((p) => p.status === 'OPEN' && onTrial(p.keyboard))", "server.manipPositions.filter((p) => p.status !== 'LIQUIDATED' && onTrial(p.keyboard))"),
    ]),
    ("M29", "RED", "KARAR 75 b: manipulation positions counted without the trial keyboard check", [
        (G, "p.status === 'OPEN' && onTrial(p.keyboard)", "p.status === 'OPEN' && p.keyboard != null"),
    ]),
    ("M30", "RED", "KARAR 75 b: a count while the manipulation answer is missing", [
        (G, "      server.positions && server.manipPositions\n", "      server.positions\n"),
        (G, " + server.manipPositions.filter(", " + (server.manipPositions ?? []).filter("),
    ]),
    ("M31", "RED", "parser: a malformed keyboard becomes no keyboard (a stand-in)", [
        (MA, "if (!id || !instrument || !status || (p?.keyboard != null && !keyboard) || closeReason === undefined) return null", "if (!id || !instrument || !status || closeReason === undefined) return null"),
    ]),
    ("M32", "RED", "parser: an unknown close reason passes", [
        (MA, "(MANIP_CLOSE_REASONS.find((r) => r === p.closeReason) ?? undefined)", "(MANIP_CLOSE_REASONS.find((r) => r === p.closeReason) ?? null)"),
    ]),
    ("M33", "RED", "the manipulation positions are never asked for", [
        (T, "  const stopManip = holdPoll('sk/manip/positions', POSITIONS_MS, fetchManipPositions, (r) => useServerTerminal.setState({ manipPositions: said(r) }), true)\n", "  const stopManip = () => {}\n"),
    ]),
    ("M34", "RED", "another player's manipulation rows carry over", [
        (T, "useServerTerminal.setState({ positions: undefined, manipPositions: undefined, trades: undefined,", "useServerTerminal.setState({ positions: undefined, trades: undefined,"),
    ]),
    ("M35", "RED", "serverProgress forgets the manipulation answer", [
        (I, "    manipPositions: useServerTerminal.getState().manipPositions?.data ?? null,", "    manipPositions: null,"),
    ]),
    ("K1", "GREEN", "control: comment reworded", [
        (P, "// Reforges the server counted on each item; an older server sends none (null): no row.", "// Reforges the server counted on each item. An older server sends none (null): no row."),
    ]),
    ("K2", "GREEN", "control: same plus text, other spelling", [
        (P, "(list.length > 0 ? `+${fmtInt(Math.max(...list.map((i) => i.plus)), lang())}` : '—')", "(list.length === 0 ? '—' : `+${fmtInt(Math.max(...list.map((i) => i.plus)), lang())}`)"),
    ]),
]

def tests():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", *TESTS], cwd=ROOT, capture_output=True, text=True)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True).returncode == 0


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        files = sorted({f for f, _, _ in edits})
        texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in files}
        new = dict(texts)
        applied = True
        for f, old, rep in edits:
            if new[f].count(old) != 1:
                applied = False; break
            new[f] = new[f].replace(old, rep)
        if not applied:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); continue
        baks = {}
        try:
            for f in files:
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(new[f], encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
