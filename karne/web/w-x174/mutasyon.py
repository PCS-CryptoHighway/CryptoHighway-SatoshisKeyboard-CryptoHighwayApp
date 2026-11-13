#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X174-web guard (`tests/w-x174-yon-rolu.test.ts` Y1-Y5) mutation run: Train's money direction gate = iOS
skParaYonRengi (plus veri, minus zarar, prints 0.00 soluk) and P02's SL / TP rows = iOS seviyeRolu.
V-A zero takes the gain colour again. V-B the raw sign (0.004 coloured). V-C plus and minus swapped.
V-D TP takes the gain colour. V-E SL / TP swapped. V-F the P02 preview TP goes back to the money direction.
V-G the open-trade SL row goes back to a literal of another role.
Controls must stay GREEN. Each mutant runs the whole guard file.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree.
Usage: SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS python3 karne/web/w-x174/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x174-yon-rolu.test.ts"
PA = "src/screens/train/parts.tsx"
SC = "src/screens/train/patterns/SignalCampaign.tsx"
GATE = "? 'text-amber-dim' : p1x > 0 ? 'text-data' : 'text-ember')"
LV = "export const LEVEL_CLASS = { giris: 'text-data', tp: 'text-gold', sl: 'text-ember' } as const"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("V-A", "RED", "zero takes the gain colour again", None, None, [(PA, GATE, GATE.replace("'text-amber-dim'", "'text-amber'"))]),
    ("V-B", "RED", "the raw sign (0.004 coloured)", None, None, [(PA, "(!/[1-9]/.test(fmtNumber(Math.abs(p1x), 'en', { min: 2, max: 2 })) ? ", "(p1x === 0 && fmtNumber(0, 'en') !== '' ? ")]),
    ("V-C", "RED", "plus and minus swapped", None, None, [(PA, GATE, GATE.replace("'text-data' : 'text-ember'", "'text-ember' : 'text-data'"))]),
    ("V-D", "RED", "TP takes the gain colour", None, None, [(PA, LV, LV.replace("tp: 'text-gold'", "tp: 'text-amber'"))]),
    ("V-E", "RED", "SL / TP swapped", None, None, [(PA, LV, LV.replace("tp: 'text-gold', sl: 'text-ember'", "tp: 'text-ember', sl: 'text-gold'"))]),
    ("V-F", "RED", "the P02 preview TP is the money direction again", None, None, [(SC, "${pnlOf(chosen.targetNetP1x)}`} valueClass={LEVEL_CLASS.tp}", "${pnlOf(chosen.targetNetP1x)}`} valueClass={chosen.targetNetP1x < 0 ? LEVEL_CLASS.sl : LEVEL_CLASS.tp}")]),
    ("V-G", "RED", "the open-trade SL row a literal of another role", None, None, [(SC, "value={fmtPrice(g.giris.sl, l)} valueClass={LEVEL_CLASS.sl}", "value={fmtPrice(g.giris.sl, l)} valueClass=\"text-amber\"")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in parts", None, None, [(PA, LV, "// control\n" + LV)]),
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
