#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-defter-467 guards (`tests/w-defter-467.test.ts` D1-D6) mutation run (Web Blok 467 · W-3, DERSLER KARAR 135 b:
the web's only ledger is the game server; markStreak mints no gold or cosmetic; the streak chip and the trial-end card
read GET /sk/streak).
G-A the day pays gold again. G-B a milestone cosmetic comes back. G-C the ping carries gold again. G-D the day counts
twice. G-E the bar chip reads the browser counter. G-F the trial-end card reads the browser counter.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-defter-467/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ST, BAR, FX = "src/store/store.ts", "src/components/layout/AppBar.tsx", "src/components/fx/TrialEndCinematic.tsx"
TESTS = ["tests/w-defter-467.test.ts"]
SET = "        set({ streak: { days, lastDay: today } })"

MUTATIONS = [
    ("G-A", "RED", "the counted day pays gold again (D1, D2)", [(SET, "        set({ streak: { days, lastDay: today }, balances: { ...s.balances, gold: s.balances.gold + 10 } })")]),
    ("G-B", "RED", "a day-7 cosmetic comes back (D2)", [(SET, "        set({ streak: { days, lastDay: today }, ...(days === 7 ? { cosmetics: [{ id: 'x', defId: 'caps-pilot-light', season: 1, serial: 1, nft: null, acquiredAt: now, source: 'streak' as const }, ...s.cosmetics] } : {}) })")]),
    ("G-C", "RED", "the ping carries the day again (D2)", [(SET, "        set({ streak: { days, lastDay: today }, streakPing: { days, gold: 0, milestone: null, at: now } })")]),
    ("G-D", "RED", "the same day counts twice (D3)", [("        if (s.streak.lastDay === today) return s.streak.days\n", "")]),
    ("G-E", "RED", "the bar chip reads the browser counter (D5)", [("  const streak = useServerStreak()?.data ?? null", "  useServerStreak()\n  const local = useGame((s) => s.streak)\n  const streak = { currentStreak: local.days }")]),
    ("G-F", "RED", "the trial-end card reads the browser counter (D6)", [("useIlerleme((s) => s.streak?.data?.currentStreak ?? null)", "useGame((s) => s.streak.days as number | null)")]),
    ("C1", "GREEN", "control: a comment in markStreak", [(SET, "        // control\n" + SET)]),
    ("C2", "GREEN", "control: a comment in the bar", [("  const streak = useServerStreak()", "  // control\n  const streak = useServerStreak()")]),
]
FILES = {"G-A": ST, "G-B": ST, "G-C": ST, "G-D": ST, "G-E": BAR, "G-F": FX, "C1": ST, "C2": BAR}
MUTATIONS = [(n, e, r, [(FILES[n], o, w) for o, w in eds]) for n, e, r, eds in MUTATIONS]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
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
