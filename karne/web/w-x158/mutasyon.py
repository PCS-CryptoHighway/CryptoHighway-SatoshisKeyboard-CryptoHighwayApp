#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X158 guard (`tests/w-x158-tr-onay.test.ts` P1-P2, E1-E5, R1-R2) mutation run: `scripts/tr-onay.ts --write` must
never remove or rewrite an approved TR line. Each mutant runs the whole guard file.
X-A the old rebuild: existing lines are not carried into the new catalog. X-B the source line wins over an existing
line. X-C the write ignores the refusal. X-D the guard sees nothing. X-E an orphan line is not a drop. X-F an emptied
namespace loses its [] pending entry (the old `delete`). X-G the default Server ref is the missing origin/sk-i18n.
X-H reading records are not loaded (the report cannot name the reading).
Controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree (the last check is
`git status` clean).
Usage: python3 karne/web/w-x158/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x158-tr-onay.test.ts"
PL, TO = "scripts/lib/tr-onay-plan.ts", "scripts/tr-onay.ts"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("X-A", "RED", "the old rebuild: existing lines are not carried over", None, None, [(PL, "    tr[key] = value\n  }\n", "  }\n")]),
    ("X-B", "RED", "the source line wins over an existing line", None, None, [(PL, "    if (have !== undefined) {\n", "    if (have !== undefined && r.tr !== undefined) {\n      tr[r.key] = r.tr\n      continue\n    }\n    if (have !== undefined) {\n")]),
    ("X-C", "RED", "the write ignores the refusal", None, None, [(TO, "  if (p.drops.length || p.changes.length) {", "  if (false) {")]),
    ("X-D", "RED", "the guard sees nothing", None, None, [(PL, "    .filter(([key, value]) => next[key] !== value)", "    .filter(() => false)")]),
    ("X-E", "RED", "an orphan line is not a drop", None, None, [(PL, "    if (!enKeys.has(key)) {", "    if (false) {")]),
    ("X-F", "RED", "an emptied namespace loses its [] entry (old delete)", None, None, [(TO, "if (p.pending.length || NS in pending) pendingOut[NS] = p.pending\n", "if (p.pending.length) pendingOut[NS] = p.pending\nelse delete pendingOut[NS]\n")]),
    ("X-G", "RED", "the default Server ref is the missing origin/sk-i18n", None, None, [(TO, "SK_SERVER_I18N_REF ?? 'origin/sk'", "SK_SERVER_I18N_REF ?? 'origin/sk-i18n'")]),
    ("X-H", "RED", "reading records are not loaded", None, None, [(TO, ".filter((d) => existsSync(join(KARNE, d, 'okuma.json')))", ".filter(() => false)")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the plan", None, None, [(PL, "export function guard(", "// control\nexport function guard(")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "tools", "scripts"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
