#!/usr/bin/env python3
"""W-boards-104 part B guards (`tests/w-keys-hane.test.ts` H2 H3 · `tests/w-odul-kalan.test.ts` C1 ·
`tests/w-info-101.test.ts` C1 · `tests/w-boards-104.test.ts` N1 + web6-tr, w-kaynak-2, canli-dil) mutation run
(Blok 112 B: Server Blok 105 sk-keys-hane 67f42daf — the cutoff record writes KEYS as the Server stores them, the
two-place copy closed; the info mirror from 67f42daf). M4 brings the copy back, writes the record in Turkish, moves the
mirror back, and puts a two-place KEYS line back into an info sheet. A comment must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-keys-hane @ 67f42daf, Server Blok 105).
Usage: python3 karne/web/w-boards-104/mutasyon-b.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-keys-hane"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "67f42daf")}
CU = "src/store/cutoff.ts"
SRC = "src/content/info/source.json"
ENI = "src/i18n/en/info.json"
TESTS = ["tests/w-keys-hane.test.ts", "tests/w-odul-kalan.test.ts", "tests/w-info-101.test.ts", "tests/w-boards-104.test.ts", "tests/web6-tr.test.ts", "tests/w-kaynak-2.test.ts", "tests/canli-dil.test.ts"]

MUTATIONS = [
    ("M4a", "RED", "record KEYS back to two places", [
        (CU, "`+${fmtKeys(totalKey, 'en')}`", "`+${fmtNum(totalKey / KEY_PER_KEYS, 'en', 2)} KEYS`"),
    ]),
    ("M4b", "RED", "record summary written in Turkish", [
        (CU, "`+${fmtKeys(totalKey, 'en')}`", "`+${fmtKeys(totalKey, 'tr')}`"),
    ]),
    ("M4c", "RED", "info mirror source back to 4636f503", [
        (SRC, '"commit": "67f42daf', '"commit": "4636f503'),
    ]),
    ("M4d", "RED", "an info line back to two-place KEYS", [
        (ENI, "21,000,000 key (0.2100 KEYS) takes it", "21,000,000 key (0.21 KEYS) takes it"),
    ]),
    ("C3", "GREEN", "control: a comment in cutoff.ts", [
        (CU, "// Pure: final boards in, the lines and totals that land in the wallet out.\n", "// Pure: final boards in, the lines and totals that land in the wallet out. (control)\n"),
    ]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True).returncode == 0


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        files = sorted({f for f, _, _ in edits})
        texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in files}
        new = dict(texts)
        applied = True
        for f, old, rep in edits:
            if new[f].count(old) != 1:
                applied = False; break
            new[f] = new[f].replace(old, rep)
        if not applied:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); continue
        baks = {}
        try:
            for f in files:
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(new[f], encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
