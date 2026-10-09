#!/usr/bin/env python3
"""W-saat-yilsonu guards (`tests/w-saat-yilsonu.test.ts` Y1–Y4 + w-info-sunucu-sayac, w-info-cutoff-klavye,
w-saat-test) mutation run (Web Blok 149: the live-row tests pin their world to NOW).
M1–M3 w-info-sunucu-sayac's pins (the measured red seed back, the seed pin gone, the window pin gone), M4–M6
w-info-cutoff-klavye's pins (the window pin gone, the window 77 days on, the seed pin gone), M7 a new scanning test
without pins, M8–M9 the product rows the pinned tests still catch (a browser counter on council.seats, the cutoff
countdown from this browser's history). Controls (comments) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-136 @ 9a2ed6a2).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED); old=None creates the file, new=None deletes
it. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-saat-yilsonu/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-136"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "9a2ed6a2")}
SAYAC = "tests/w-info-sunucu-sayac.test.ts"
KLAVYE = "tests/w-info-cutoff-klavye.test.ts"
FORGE = "src/content/info/live/forge.ts"
TERM = "src/content/info/live/terminal.ts"
TESTS = ["tests/w-saat-yilsonu.test.ts", SAYAC, KLAVYE, "tests/w-saat-test.test.ts"]
SAYAC_SEED = "    worldSeed: 'w-info-sunucu-sayac',\n"
SAYAC_WIN = "    competition: { ...useGame.getState().competition, windowStart: Date.UTC(2026, 9, 8) },\n"
KLAVYE_SEED = "    worldSeed: 'w-info-cutoff-klavye',\n"
KLAVYE_WIN = "competition: { ...useGame.getState().competition, windowStart: Date.UTC(2026, 9, 8), firstKeysPaid: true },"

MUTATIONS = [
    ("M1", "RED", "sayac: the measured red seed (seat 21 = 100) pinned", [(SAYAC, SAYAC_SEED, "    worldSeed: '39727687048bbdf1',\n")]),
    ("M2", "RED", "sayac: worldSeed pin gone (random per run again)", [(SAYAC, SAYAC_SEED, "")]),
    ("M3", "RED", "sayac: windowStart pin gone (the run's clock again)", [(SAYAC, SAYAC_WIN, "")]),
    ("M4", "RED", "klavye: windowStart pin gone (the run's clock again)", [(KLAVYE, KLAVYE_WIN, "competition: { ...useGame.getState().competition, firstKeysPaid: true },")]),
    ("M5", "RED", "klavye: the window 77 days on (2026-12-24)", [(KLAVYE, KLAVYE_WIN, "competition: { ...useGame.getState().competition, windowStart: Date.UTC(2026, 11, 24), firstKeysPaid: true },")]),
    ("M6", "RED", "klavye: worldSeed pin gone", [(KLAVYE, KLAVYE_SEED, "")]),
    ("M7", "RED", "a new test scans live rows without pins (Y3)", [("tests/zz-mut-yilsonu.test.ts", None, "import { it } from 'vitest'\n// const ctx = () => ({ game: useGame.getState(), now: NOW })\n// for (const [, v] of rows(id)) expect(v).not.toMatch(/77/)\nit('x', () => {})\n")]),
    ("M8", "RED", "product: council.seats shows the browser's streak", [(FORGE, "server.streak ? fmtDaysT(server.streak.currentStreak) : UNKNOWN]", "fmtDaysT(server.streak?.currentStreak ?? game.streak.days)]")]),
    ("M9", "RED", "product: craft.cutoff's last cutoff from this browser", [(TERM, "    [L('lastCutoff'), ctx.server.cutoffs ? (ctx.server.cutoffs[0] ?", "    [L('lastCutoff'), ctx.game.cutoffs[0] ? ctx.game.cutoffs[0].summary : ctx.server.cutoffs ? (ctx.server.cutoffs[0] ?")]),
    ("C1", "GREEN", "control: a comment in w-info-sunucu-sayac", [(SAYAC, SAYAC_SEED, "    // control\n" + SAYAC_SEED)]),
    ("C2", "GREEN", "control: a comment in w-info-cutoff-klavye", [(KLAVYE, KLAVYE_SEED, "    // control\n" + KLAVYE_SEED)]),
]
def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def plan(edits):
    """Return {file: new text or None (delete)} or None when an edit does not apply exactly once."""
    out = {}
    for f, old, rep in edits:
        p = ROOT / f
        cur = out[f] if f in out else (p.read_text(encoding="utf-8") if p.exists() else None)
        if old is None:
            if cur is not None: return None
            out[f] = rep
        else:
            if cur is None or cur.count(old) != 1: return None
            out[f] = None if rep is None else cur.replace(old, rep)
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
        baks, created = {}, []
        try:
            for f, text in new.items():
                p = ROOT / f
                if p.exists():
                    baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                else:
                    created.append(p)
                if text is None: p.unlink()
                else: p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for p in created:
                if p.exists(): p.unlink()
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "vite.config.ts"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
