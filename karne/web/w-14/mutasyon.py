#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-14 guard (`tests/w-train-p14.test.ts` T1-T6) mutation run: P14 «Valuation pace» = iOS SKKalipZamanaYaymaP14 +
SKP14Parcalari / SKP14Kosu / SKP14Karnesi on the Server's own output. Each mutant breaks one rule the twin must keep.
Controls must stay GREEN. Each mutant runs the whole guard file.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree.
Usage: SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS python3 karne/web/w-14/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p14.test.ts"
PA = "src/screens/train/patterns/zamana-yayma/P14Parts.tsx"
P = "src/screens/train/patterns/zamana-yayma/P14.tsx"
KI = "src/screens/train/patterns/zamana-yayma/kip.ts"
IX = "src/screens/train/patterns/zamana-yayma/index.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("M-A", "RED", "lock: a failed preview says waiting, not OFFLINE", None, None, [(PA, "if (!feedLive || previewFailed || ", "if (!feedLive || ")]),
    ("M-B", "RED", "lock: no gauge before no preview", None, None, [(PA, "  if (o == null) return 'bekleniyor'\n  if (o.gosterge == null) return 'gostergeYok'\n", "  if (o?.gosterge == null) return 'gostergeYok'\n  if (o == null) return 'bekleniyor'\n")]),
    ("M-C", "RED", "lock: the pick gate gone", None, None, [(PA, "  if (pick == null) return 'secimYok'\n", "")]),
    ("M-D", "RED", "counter: a closed round still counts down", None, None, [(PA, "  if (roundEndMs != null) return { kind: 'done' }\n", "")]),
    ("M-E", "RED", "counter: the step due at 0 ms counts on", None, None, [(PA, "return left > 0 ? { kind: 'next', leftMs: left } : { kind: 'stepDue' }", "return left >= 0 ? { kind: 'next', leftMs: left } : { kind: 'stepDue' }")]),
    ("M-F", "RED", "offline line: shown while live", None, None, [(PA, "offlineLineMs != null && !live && nowMs >= offlineLineMs", "offlineLineMs != null && nowMs >= offlineLineMs")]),
    ("M-G", "RED", "share: the start ignored (always gentle)", None, None, [(PA, "start === 'gentle' ? g.pay.gentle : start === 'catch' ? g.pay.catch : null", "start === 'gentle' || start === 'catch' ? g.pay.gentle : null")]),
    ("M-H", "RED", "log: the record label from the source string", None, None, [(PA, "  if (s.kayit) parts.push(w.t('p14.defter.kayit'))", "  if (s.kaynak.startsWith('aggTrade')) parts.push(w.t('p14.defter.kayit'))")]),
    ("M-I", "RED", "log: the step share multiplied again", None, None, [(PA, "  else if (s.pay > 0) parts.push(pct(s.pay, l, 0, 1))", "  else if (s.pay > 0) parts.push(pct(s.pay * 10, l, 0, 1))")]),
    ("M-J", "RED", "table: VALUE drawn without the live price", None, None, [(PA, "const live$ = (x: number | null) => (live && x != null ?", "const live$ = (x: number | null) => (x != null ?")]),
    ("M-K", "RED", "scorecard: the flat lead read in the paced direction", None, None, [(PA, "  if (onde === 'flat') return pnlText(dollarsOf(-f), l)", "  if (onde === 'flat') return pnlText(dollarsOf(f), l)")]),
    ("M-L", "RED", "gauge: MIDDLE takes the data colour", None, None, [(PA, "(z === 'cheap' ? 'up' : 'dim')", "(z === 'exp' ? 'dim' : 'up')")]),
    ("M-M", "RED", "the pick defaults to FLAT", None, None, [(P, "useState<P14Pick | null>(null)", "useState<P14Pick | null>('flat')")]),
    ("M-N", "RED", "the setup accepts a buy zone over 100", None, None, [(KI, "!(z >= 0 && z <= 100)", "!(z >= 0)")]),
    ("M-O", "RED", "P14 constants routed to the skeleton again", None, None, [(IX, "return p14 ? <P14 {...props} setup={p14} /> : <PatternSkeleton />", "return p14 ? <PatternSkeleton /> : <PatternSkeleton />")]),
    ("M-P", "RED", "a stale preview (another choice) drawn", None, None, [(P, "const o = p.preview && sameP14Plan(p.preview.plan, p.plan) ? p.preview : null", "const o = p.preview")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the parts", None, None, [(PA, "export const P14_PICKS", "// control\nexport const P14_PICKS")]),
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
