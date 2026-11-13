#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X169-web guard (`tests/w-x169-canli-tik-pencere.test.ts` C1-C4) mutation run: a run chart (startMs) takes the live
tick only inside [startMs, startMs + n x interval); the last-n chart and today's run are unchanged.
W-A the gate always open (the bug). W-B the gate closes the last-n chart too. W-C the window end inclusive.
W-D the window measured in ms against seconds. W-E no lower bound. W-F the spot path skips the gate.
W-G the perp path skips the gate. W-H an unmeasurable window is open.
Controls must stay GREEN. Each mutant runs the whole guard file.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree.
Usage: SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS python3 karne/web/w-x169/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x169-canli-tik-pencere.test.ts"
SU = "src/screens/train/chart/sunum.ts"
TC = "src/screens/train/chart/TrainChart.tsx"
RET = "  return nowSec >= from && nowSec < from + n * intervalSec\n"
NUL = "  if (startMs == null) return true\n"
BAD = "  if (!Number.isFinite(nowSec) || !Number.isFinite(startMs) || !(intervalSec > 0) || !(n > 0)) return false\n"
SPOT = "      if (!liveTickOpen(nowSec, startMs, candleCount, intervalSec)) return\n"
PERP = "    if (!liveTickOpen(nowSec, startMs, candleCount, intervalSec)) return\n    const last"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("W-A", "RED", "the gate always open (the bug)", None, None, [(SU, RET, "  return from > -1\n")]),
    ("W-B", "RED", "the gate closes the last-n chart too", None, None, [(SU, NUL, "  if (startMs == null) return false\n")]),
    ("W-C", "RED", "the window end inclusive", None, None, [(SU, RET, RET.replace("nowSec < from", "nowSec <= from"))]),
    ("W-D", "RED", "the window in ms against seconds", None, None, [(SU, "  const from = startMs / 1000\n", "  const from = startMs\n")]),
    ("W-E", "RED", "no lower bound", None, None, [(SU, RET, "  return nowSec < from + n * intervalSec\n")]),
    ("W-F", "RED", "the spot path skips the gate", None, None, [(TC, SPOT, "")]),
    ("W-G", "RED", "the perp path skips the gate", None, None, [(TC, PERP, "    const last")]),
    ("W-H", "RED", "an unmeasurable window is open", None, None, [(SU, BAD, BAD.replace("return false", "return true"))]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the gate", None, None, [(SU, NUL, "  // control\n" + NUL)]),
]


def tests(pattern=None, files=None):
    cmd = ["npx", "vitest", "run", "--project", "rules", *(files or [T])] + (["-t", pattern] if pattern else [])
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    out = r.stdout + r.stderr
    line = next((l.strip() for l in out.splitlines() if l.strip().startswith("Tests")), "Tests ?")
    # A -t pattern that matched nothing would be a silent pass: at least one test must have run.
    ran = "passed" in line or "failed" in line
    return r.returncode == 0 and ran, line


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
    rows.append(f"M0   {'base (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, files, pattern, edits in MUTATIONS:
        if pattern or files:
            ok0, line0 = tests(pattern, files)
            if not ok0:
                missed += 1; rows.append(f"{name:4} {rule:52} target '{pattern}' not green on base: {line0}"); print(rows[-1], flush=True); continue
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests(pattern, files) if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  {(files or [T])[0]} -t {pattern or '(whole file)'}  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
