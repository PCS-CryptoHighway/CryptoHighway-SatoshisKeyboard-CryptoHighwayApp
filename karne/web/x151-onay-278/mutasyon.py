#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X151-web Onay 278 application (`tests/w-x151-lisans.test.ts` L7 + the empty-ledger pins) mutation run.
TR read 278 (DENETIM-TR-ONAY-278.md) approved the title and gave the intro's bytes; the writer applied them byte for
byte, the two rows left the ledger and the named exception went away. A mutant runs only its target (`-t` / file).
O-A the TR intro says «telif bildirimi» again. O-B the EN intro says «is listed» again. O-C a row is listed again (L7).
O-D the reading is not in listedOrRead. O-E the record's sha is not the reader's. O-F the named exception returns.
O-G a row is listed again: an empty-ledger pin (w-ayna-376 L1) catches it. O-H the same in w-kesme-330 K3.
Controls (whole file) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree (the last check is
`git status` clean).
Usage: python3 karne/web/x151-onay-278/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x151-lisans.test.ts"
H = "tests/helpers/tr-onay.ts"
L7 = "TR read 278"
LEDGER = ("src/i18n/tr-onaysiz.json", "{}\n", '{\n  "account": [\n    "legal.licensesIntro"\n  ]\n}\n')
TR_NEW = "telif hakkı bildirimi aşağıda"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("O-A", "RED", "the TR intro says «telif bildirimi» again", None, L7, [("src/i18n/tr/account.json", TR_NEW, "telif bildirimi aşağıda")]),
    ("O-B", "RED", "the EN intro says «is listed» again", None, L7, [("src/i18n/en/account.json", "copyright notice are listed below.", "copyright notice is listed below.")]),
    ("O-C", "RED", "a row is listed unapproved again (L7)", None, L7, [LEDGER]),
    ("O-D", "RED", "the reading is not in listedOrRead", None, L7, [(H, "...record481.satirlar, ...record278.satirlar].some(", "...record481.satirlar].some(")]),
    ("O-E", "RED", "the record's TR sha is not the reader's", None, L7, [("karne/web/x151-onay-278/okuma.json", '"sha256": "bb562de7474e"', '"sha256": "a208ea6f57bd"')]),
    ("O-F", "RED", "the named exception returns to the helper", None, L7, [(H, "const record278 = ", "export const BLOK_X151_ROWS: readonly string[] = []\nconst record278 = ")]),
    ("O-G", "RED", "a row listed again: w-ayna-376 L1 (empty ledger)", ["tests/w-ayna-376.test.ts"], None, [LEDGER]),
    ("O-H", "RED", "a row listed again: w-kesme-330 K3", ["tests/w-kesme-330.test.ts"], "no mark-only line", [LEDGER]),
    ("C1", "GREEN", "control: a comment in the guard (whole file)", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the helper (whole file)", None, None, [(H, "const record278 = ", "// control\nconst record278 = ")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "tools", "karne/web/x151-onay-278/okuma.json"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
