#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X201 guard (`tests/w-x201-koken-buyuk-harf.test.ts` K1-K3 + `tests/w-x197-lisans-etiket.test.ts`) mutation run: the
origin label is drawn in capitals by CSS, in the element's own language, the bytes unchanged. Each mutant breaks one
piece; controls stay GREEN. Same harness as karne/web/x200/mutasyon.py (exact-once edits, tsc first, backups on disk,
clean tree checked at the end). Usage: SK_IOS_DIR=../IOS python3 karne/web/x201/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x201-koken-buyuk-harf.test.ts"
T197 = "tests/w-x197-lisans-etiket.test.ts"
L = "src/screens/Licenses.tsx"
TR = "src/i18n/tr/account.json"
# X197b: the class is a template (a translated label also gets whitespace-nowrap); the capitals class stays first.
SPAN = "<span className={`uppercase text-[10px] tracking-[0.15em] text-amber-dim/70${kind(c.tur).lang ? ' whitespace-nowrap' : ''}`} lang={kind(c.tur).lang}>"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("K-A", "RED", "no capitals (the old web look)", None, None, [(L, SPAN, SPAN.replace("uppercase ", ""))]),
    ("K-B", "RED", "capitals without the word's language (dotless TIPI)", None, None, [(L, SPAN, SPAN.replace(" lang={kind(c.tur).lang}", ""))]),
    ("K-C", "RED", "lower-case surface instead", None, None, [(L, SPAN, SPAN.replace("uppercase ", "lowercase "))]),
    ("K-D", "RED", "capitals by JS on the bytes", None, None, [(L, "{kind(c.tur).label}\n", "{kind(c.tur).label.toUpperCase()}\n")]),
    ("K-E", "RED", "the TR byte rewritten in capitals", None, None, [(TR, '"legal.licensesKind.font": "yazı tipi"', '"legal.licensesKind.font": "YAZI TİPİ"')]),
    ("K-F", "RED", "the translated word loses its lang (X197 guard too)", [T197], None, [(L, "{ label, lang: i18n.language }", "{ label }")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the page", None, None, [(L, "export const KIND_KEYS = ", "// control\nexport const KIND_KEYS = ")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--untracked-files=no", "--", "src", "tests", "karne/web/x201"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
