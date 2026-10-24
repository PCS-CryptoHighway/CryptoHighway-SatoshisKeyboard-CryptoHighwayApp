#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-5 slice 3 guards (`tests/w-arcade-screen-467.test.ts` V/M/S, `tests/w-arcade-store-467.test.ts` R/L) mutation run
(Web Blok 467, DERSLER KARAR 135 b: Arcade.tsx draws /sk/arcade only).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-arcade-467/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
AR, VW, ST = "src/screens/Arcade.tsx", "src/screens/arcadeView.ts", "src/store/sunucu/arcade.ts"
TESTS = ["tests/w-arcade-screen-467.test.ts", "tests/w-arcade-store-467.test.ts", "tests/w-tahta-odul.test.ts", "tests/crowd-source.test.ts", "tests/w-paket-113.test.ts"]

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
    ("C1", "GREEN", "control: a comment in the screen", [(AR, "export function Arcade()", "// control\nexport function Arcade()")]),
    ("C2", "GREEN", "control: a comment in the view helpers", [(VW, "export function runningRound", "// control\nexport function runningRound")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env={**os.environ, "SK_SERVER_DIR": str(ROOT.parent / "Server")}, capture_output=True, text=True, stdin=subprocess.DEVNULL)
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
