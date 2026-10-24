#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-trial-440 guard (`tests/w-trial-221.test.ts` K4) mutation run (Web Blok 440-W: K4 read every replay refusal code of
the service whatever quote its message is in; Server KARAR 91, f93d06c5, put REPLAY_USED's message in double quotes and the
single-quote-only pattern lost it, so K4 went red at every Server past 02904ccb with 4 codes still there).
Every mutation runs twice: at the test's own pin (no SK_SERVER_REF) and at SK_SERVER_REF=5453afec (Server origin/sk at
Blok 440). RED = either run red. M1 the single-quote-only pattern back. M2 the EN REPLAY_USED line gone. M3 the TR one gone.
M4 the floor at 5. M5 the pattern reads no code with an underscore (the completeness check). Controls stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server; refs are commit ids).
Usage: python3 karne/web/w-trial-440/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SERVER = os.environ.get("SK_SERVER_DIR", str((ROOT / ".." / "Server").resolve()))
if not (Path(SERVER) / ".git").exists():
    print(f"NOT MEASURED - no Server checkout at SK_SERVER_DIR ({SERVER})"); sys.exit(2)
ENV = {k: v for k, v in {**os.environ, "SK_SERVER_DIR": SERVER}.items() if k != "SK_SERVER_REF"}
ENVS = [("pin", ENV), ("5453afec", {**ENV, "SK_SERVER_REF": "5453afec"})]
G, AE, AT = "tests/w-trial-221.test.ts", "src/i18n/en/appbar.json", "src/i18n/tr/appbar.json"
TESTS = [G]
PAT = r"""/new HttpError\(\d+, (?:'[^']*'|"[^"]*"|`[^`]*`), undefined, '([A-Z_]+)'\)/g"""
KEY = '"guide.replay.code.REPLAY_USED"'

MUTATIONS = [
    ("M1", "RED", "the single-quote-only message pattern back (K4 count)", [(G, PAT, r"""/new HttpError\(\d+, '[^']*', undefined, '([A-Z_]+)'\)/g""")]),
    ("M2", "RED", "the EN REPLAY_USED line gone (K4 per code)", [(AE, KEY, '"guide.replay.code.REPLAY_USED_X"')]),
    ("M3", "RED", "the TR REPLAY_USED line gone (K4 per code)", [(AT, KEY, '"guide.replay.code.REPLAY_USED_X"')]),
    ("M4", "RED", "the floor at 5 codes (K4 floor)", [(G, "expect(codes.length).toBeGreaterThanOrEqual(4)", "expect(codes.length).toBeGreaterThanOrEqual(5)")]),
    ("M5", "RED", "the pattern reads no underscore code (K4 completeness)", [(G, "undefined, '([A-Z_]+)'\\)/g)]", "undefined, '([A-Z]+)'\\)/g)]")]),
    ("C1", "GREEN", "control: a comment in the guard", [(G, "    const codes = all.filter", "    // control\n    const codes = all.filter")]),
]


def tests():
    lines, ok = [], True
    for tag, env in ENVS:
        r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
        ok = ok and r.returncode == 0
        lines.append(tag + ": " + next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?"))
    return ok, " · ".join(lines)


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
