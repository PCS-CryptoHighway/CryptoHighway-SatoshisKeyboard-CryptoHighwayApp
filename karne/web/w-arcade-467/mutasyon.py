#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-5 slice 3 guards (`tests/w-arcade-screen-467.test.ts` V/M/S, `tests/w-arcade-store-467.test.ts` R/L) mutation run
(Web Blok 467, DERSLER KARAR 135 b: Arcade.tsx draws /sk/arcade only).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Blok 472 adds: the trial step «Arcade result» from the server (`tests/w-arcade-472.test.ts`), the closed desk's M0 rows
(`tests/w-arcade-masa-472.test.ts`, w-arcade-467 C3) and legal.test's Server arguments (`tests/legal.test.ts`).
Usage: SK_SERVER_DIR=../Server-sk-448n SK_SERVER_REF=72e1835b python3 karne/web/w-arcade-467/mutasyon.py
       (SK_SERVER_DIR defaults to ../Server; SK_SERVER_REF is passed on when set)
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
AR, VW, ST = "src/screens/Arcade.tsx", "src/screens/arcadeView.ts", "src/store/sunucu/arcade.ts"
LT, SG = "src/content/info/live/terminal.ts", "src/screens/onboarding/ArcadeStage.tsx"
FL, API, JP = "src/screens/onboarding/arcadeFlow.ts", "src/api/arcade.ts", "src/screens/onboarding/jump.ts"
PG, LG = "src/store/progress.ts", "tests/legal.test.ts"
TESTS = ["tests/w-arcade-screen-467.test.ts", "tests/w-arcade-store-467.test.ts", "tests/w-tahta-odul.test.ts", "tests/crowd-source.test.ts", "tests/w-paket-113.test.ts", "tests/w-arcade-info-467.test.ts", "tests/w-arcade-onboarding-467f.test.ts",
         "tests/w-arcade-472.test.ts", "tests/w-arcade-masa-472.test.ts", "tests/w-arcade-467.test.ts", "tests/legal.test.ts"]

MUTATIONS = [
    ("M-A", "RED", "the running round is one round off (V1)", [(VW, "Math.ceil((calledLockAt - now) / roundMs)", "Math.floor((calledLockAt - now) / roundMs)")]),
    ("M-B", "RED", "the strip reads newest first (V2)", [(VW, "[...answer.data.results].reverse()", "[...answer.data.results]")]),
    ("M-C", "RED", "a VOID round reads as a loss (V3)", [(VW, "if (e.status === 'VOID') return { kind: 'settled', outcome: 'refund', profit: 0, jackpot: false }", "if (e.status === 'VOID') return { kind: 'settled', outcome: 'loss', profit: -e.stake, jackpot: false }")]),
    ("M-D", "RED", "a jackpot plays as a plain win (V4)", [(VW, "effect: s.jackpot ? 'jackpot' : 'win'", "effect: 'win'")]),
    ("M-E", "RED", "the keys open without a live price (V5)", [(VW, "return !!round && round.live && !round.myEntryId", "return !!round && !round.myEntryId")]),
    ("M-F", "RED", "the keys open after the lock (V5)", [(VW, "&& !busy && now < Date.parse(round.lockAt)", "&& !busy")]),
    ("M-G", "RED", "the entry posts the pool, not the shown round (S4)", [(AR, "enterArcade({ roundId: round.id, side, stake })", "enterArcade({ poolId: pool.id, side, stake })")]),
    ("M-H", "RED", "the local reward column comes back (S1, O3)", [(AR, "import { currentLang } from '../i18n/lang'", "import { currentLang } from '../i18n/lang'\nimport { rankReward } from '../store/boardRewards'"),
                                                                 (AR, "<span className={r.profit >= 0 ? 'text-data' : 'text-ember'}>{fmtSignedUsd(r.profit, currentLang())}</span>", "<span className={r.profit >= 0 ? 'text-data' : 'text-ember'}>{fmtSignedUsd(r.profit, currentLang())}{rankReward('arcade', r.rank).gold}</span>")]),
    ("M-I", "RED", "the win streak is counted in the browser (S7)", [(AR, "const winStreak = entries?.data?.winsInARow ?? 0", "const winStreak = mine.filter((e) => e.outcome === 'win').length")]),
    ("M-J", "RED", "ROUND_LOCKED says the code again (R1)", [(ST, "    case 'ROUND_LOCKED':\n      return { key: 'arcadeScreen:toast.roundLocked' }\n", "")]),
    ("M-K", "RED", "an unlisted web pool is not closed (L1)", [(ST, "return list.data.pools.find((p) => p.id === poolId) ?? 'closed'", "return list.data.pools.find((p) => p.id === poolId) ?? null")]),
    ("M-L", "RED", "the board draws no server players count (S6)", [(AR, "t('board.footer', { n: fmtInt(day.players, currentLang()) })", "t('board.footer', { n: fmtInt(day.rows.length, currentLang()) })")]),
    # Blok 467e (slice 4): the Arcade info sheets, the VOID line, the onboarding sheets.
    ("M-M", "RED", "today's profit read from the browser ledger again (I1, I4)", [(LT, "line ?? fmtSignedUsd(me?.profit ?? 0, lang())", "line ?? fmtSignedUsd(ctx.game.arcade.reduce((n, e) => n + (e.settlement?.profit ?? 0), 0), lang())")]),
    ("M-N", "RED", "board rounds count the board's rows (I1)", [(LT, "line ?? fmtInt(me?.rounds ?? 0, lang())", "line ?? fmtInt(board?.data?.rows.length ?? 0, lang())")]),
    ("M-O", "RED", "no answer says OFFLINE (I3)", [(LT, "if (!answer) return String(t('account:server.asking'))", "if (!answer) return String(t('account:server.offline'))")]),
    ("M-P", "RED", "signed out says OFFLINE (I3)", [(LT, "if (f.code === 'ACCOUNT_REQUIRED' || f.reason === 'signed-out') return String(t('account:server.accountRequired'))", "if (f.code === 'ACCOUNT_REQUIRED') return String(t('account:server.accountRequired'))\n  if (f.reason === 'signed-out') return String(t('account:server.offline'))")]),
    ("M-Q", "RED", "my round skips the locked entry (I2)", [(LT, "const e = entries.find((x) => x.status === 'OPEN' || x.status === 'LOCKED')", "const e = entries.find((x) => x.status === 'OPEN')")]),
    ("M-R", "RED", "running ahead is flipped (I2)", [(LT, "price > lock ? 'UP' : 'DOWN'", "price > lock ? 'DOWN' : 'UP'")]),
    ("M-S", "RED", "last pool ignores the result row (I2)", [(LT, "    if (row) return { e, pools: row.pools, multiple: null }", "    if (row && row.entries < 0) return { e, pools: row.pools, multiple: null }")]),
    ("M-T", "RED", "history streak counted in the browser (I2)", [(LT, "[L('history.streak'), fmtInt(winsInARow, lang())]", "[L('history.streak'), fmtInt(entries.filter((e) => e.outcome === 'win').length, lang())]")]),
    ("M-U", "RED", "a VOID result says nothing again (V4)", [(VW, "  if (s.status === 'VOID') return { effect: null, tone: 'good', title: msg('arcade:void.metin'), body: undefined, profit: 0 }\n", "")]),
    ("M-V", "RED", "the onboarding pool sheet loses its own rows (I6)", [(SG, '<Info id="arcade.pool" live={poolSheet} />', '<Info id="arcade.pool" />')]),
    # Blok 467f: the onboarding beat on /sk/onboarding/arcade.
    ("M-W", "RED", "the beat posts the pool, not the round on the card (F2)", [(FL, "postOnboardingArcadeEntry({ roundId: round.id, side, stake })", "postOnboardingArcadeEntry({ roundId: round.poolId, side, stake })")]),
    ("M-X", "RED", "no session says OFFLINE (G1)", [(FL, "arcadeRound: { data: null, failure: { reason: 'signed-out' } }", "arcadeRound: { data: null, failure: { reason: 'offline' } }")]),
    ("M-Y", "RED", "the beat asks /sk/arcade, not the onboarding route (F1, S2)", [(API, "apiGet('/sk/onboarding/arcade/round', parseArcadeRound", "apiGet('/sk/arcade/round', parseArcadeRound")]),
    ("M-Z", "RED", "a 409 loses the server's code (F3)", [(FL, "    if (r.reason === 'refused' && r.status === 409 && r.code) return { kind: 'refused', code: r.code }\n", "")]),
    ("M-AA", "RED", "the next round keeps the old entry (F6)", [(FL, "o().patch({ arcadeRound: null, arcadeEntry: null, arcadeStatus: null })", "o().patch({ arcadeRound: null, arcadeStatus: null })")]),
    ("M-AB", "RED", "the presenter's locked beat has no server status (P1)", [(JP, "arcadeEntry: entry, arcadeStatus: locked", "arcadeEntry: entry, arcadeStatus: null")]),
    ("M-AC", "RED", "the stage's round sheet loses its own rows (I6)", [(SG, '{t(\'strike:arcade.call.title\', { market: round.market })} <Info id="arcade.round" live={roundSheet} />', '{t(\'strike:arcade.call.title\', { market: round.market })} <Info id="arcade.round" />')]),
    # Blok 472: the trial step from the server, the closed desk, legal.test's Server.
    ("M-AD", "RED", "a VOID entry does not finish the step (472)", [(PG, "e.status === 'SETTLED' || e.status === 'VOID'", "e.status === 'SETTLED'")]),
    ("M-AE", "RED", "a locked entry finishes the step (472)", [(PG, "e.status === 'SETTLED' || e.status === 'VOID'", "e.status !== 'OPEN'")]),
    ("M-AF", "RED", "a followed entry is not read (472)", [(PG, "  if (Object.values(a.followed).some((f) => isFinal(f.data))) return true\n", "")]),
    ("M-AG", "RED", "the beat's entry counts before its result (472)", [(PG, "return isFinal(useOnboarding.getState().arcadeStatus)", "return useOnboarding.getState().arcadeStatus != null")]),
    ("M-AH", "RED", "the local ledger is read again (472)", [(PG, "arcadeSettled: arcadeSettled(),", "arcadeSettled: arcadeSettled() || s.arcade.some((e) => e.settlement != null),")]),
    ("M-AI", "RED", "the closed desk's keys open (472)", [(AR, "chosen={false} disabled />", "chosen={false} disabled={false} />")]),
    ("M-AJ", "RED", "the closed desk's stakes open (472)", [(AR, '<button key={s} type="button" disabled className=', '<button key={s} type="button" className=')]),
    ("M-AK", "RED", "the closed desk makes up a countdown (472)", [(AR, ': <b className="text-lg text-amber-dim">—</b>}', ': <b className="text-lg text-amber-dim">{fmtDuration(60_000)}</b>}')]),
    ("M-AL", "RED", "the closed desk drops the running row (472)", [(AR, "{t('desk.runningCloses', { time: '—' })} ", "")]),
    ("M-AM", "RED", "the closed desk makes up a ×N (472)", [(AR, "multiple={null}", "multiple={2}")]),
    ("M-AN", "RED", "the closed desk's entry gold is not the server's (472)", [(VW, "entryGold: DEMO.arcade.entryGold }", "entryGold: 2 }")]),
    ("M-AO", "RED", "legal.test drops the run's Server ref (472)", [(LG, "  if (env.SK_SERVER_REF) args.push(env.SK_SERVER_REF)\n", "")]),
    ("C4", "GREEN", "control: a comment in progress", [(PG, "export function pathCheck", "// control\nexport function pathCheck")]),
    ("C3", "GREEN", "control: a comment in the beat's flow", [(FL, "export function stopArcadeFlow", "// control\nexport function stopArcadeFlow")]),
    ("C1", "GREEN", "control: a comment in the screen", [(AR, "export function Arcade()", "// control\nexport function Arcade()")]),
    ("C2", "GREEN", "control: a comment in the view helpers", [(VW, "export function runningRound", "// control\nexport function runningRound")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env={**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", str(ROOT.parent / "Server"))}, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def plan(edits):
    """Return {file: new text} or None when an edit does not apply exactly once."""
    out = {}
    for f, old, rep in edits:
        p = ROOT / f
        cur = out[f] if f in out else (p.read_text(encoding="utf-8") if p.exists() else None)
        if cur is None or cur.count(old) != 1: return None
        out[f] = cur.replace(old, rep)
    return out


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:62} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
