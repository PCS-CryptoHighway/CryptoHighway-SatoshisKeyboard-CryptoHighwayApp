#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X197-web Onay 279 (`tests/w-x197-lisans-etiket.test.ts` + the record in listedOrRead + w-kesme-330 K3) mutation run.
The licenses page's origin label `font` shows «yazı tipi» (lang="tr") in TR; npm · css stay; EN shows the data byte.
A mutant runs only its target file. X-A TR back to «font». X-B TR dotless capitals. X-C EN off the data byte.
X-D TR label without lang. X-E KIND_KEYS empty (font stays English). X-F a new kind in the data. X-G EN label gets a
lang. X-H the record is not in listedOrRead. X-I the record's sha is not the approved byte's. X-J the row is listed
in the ledger. X-K w-kesme-330 does not name the added key. X-L a translated label may split. Controls (whole file) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree (the last check is
`git status` clean).
Usage: python3 karne/web/x197-onay-279/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x197-lisans-etiket.test.ts"
H = "tests/helpers/tr-onay.ts"
P = "src/screens/Licenses.tsx"
K = "tests/w-kesme-330.test.ts"
TRF = "src/i18n/tr/account.json"
ENF = "src/i18n/en/account.json"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("X-A", "RED", "TR label back to «font»", None, None, [(TRF, '"legal.licensesKind.font": "yazı tipi"', '"legal.licensesKind.font": "font"')]),
    ("X-B", "RED", "TR label in dotless capitals", None, None, [(TRF, '"legal.licensesKind.font": "yazı tipi"', '"legal.licensesKind.font": "YAZI TIPI"')]),
    ("X-C", "RED", "EN label off the data byte", None, None, [(ENF, '"legal.licensesKind.font": "font"', '"legal.licensesKind.font": "Font"')]),
    ("X-D", "RED", "TR label without lang", None, None, [(P, "return label === tur ? { label } : { label, lang: i18n.language }", "return { label }")]),
    ("X-E", "RED", "KIND_KEYS empty (font stays English)", None, None, [(P, "export const KIND_KEYS = ['font'] as const", "export const KIND_KEYS = [] as readonly string[]")]),
    ("X-F", "RED", "a new kind in the data", None, None, [("src/content/lisanslar/lisanslar.json", '"tur": "css"', '"tur": "style"')]),
    ("X-G", "RED", "EN label gets a lang (EN page changes)", None, None, [(P, "return label === tur ? { label } : { label, lang: i18n.language }", "return { label, lang: i18n.language }")]),
    ("X-H", "RED", "the record is not in listedOrRead", None, None, [(H, "...record278.satirlar, ...record279.satirlar]", "...record278.satirlar]")]),
    ("X-I", "RED", "the record's TR sha is not the approved byte's", None, None, [("karne/web/x197-onay-279/okuma.json", '"sha256": "', '"sha256": "0')]),
    ("X-J", "RED", "the row is listed in the ledger", None, None, [("src/i18n/tr-onaysiz.json", "{}\n", '{\n  "account": [\n    "legal.licensesKind.font"\n  ]\n}\n')]),
    ("X-L", "RED", "a translated label may split (nowrap gone)", None, None, [(P, "${kind(c.tur).lang ? ' whitespace-nowrap' : ''}", "")]),
    ("X-K", "RED", "w-kesme-330 does not name the added key", [K], None, [(K, "const ADDED_X197: readonly string[] = ['legal.licensesKind.font']", "const ADDED_X197: readonly string[] = []")]),
    ("C1", "GREEN", "control: a comment in the test (whole file)", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the page (whole file)", None, None, [(P, "export const KIND_KEYS = ", "// control\nexport const KIND_KEYS = ")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "tools", "karne/web/x197-onay-279/okuma.json"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
