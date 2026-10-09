#!/usr/bin/env python3
"""W-saat-test guard (`tests/w-saat-test.test.ts` C1-C4) mutation run (Web Blok 135).
M1 a new real-clock reader in a test, M2 a new fixed day in a day/window fixture, M3 stale names, M4 the test clock
unwired, M5 the live clock test no longer skips under the shift. Controls must stay GREEN.
Every mutated tree is type-checked first (`tsc --noEmit`). An edit that does not match exactly once is NOT APPLIED.
Usage: python3 karne/web/w-saat-test/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-tr-keyboard"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "8ec9b5c8")}
G = "tests/w-saat-test.test.ts"
TR = "tests/trial.test.ts"
KA = "tests/w-kaynak-2.test.ts"
LIVE = "tests/api-live.test.ts"
TESTS = [G]
KW = "windowStart: new Date(Date.UTC(2026, 9, 8)).toISOString() },"

MUTATIONS = [
    ("M1a", "RED", "a test reads Date.now()", [(TR, "import ", "const nowProbe = Date.now()\nvoid nowProbe\nimport ", )]),
    ("M1b", "RED", "an exception grows (one more new Date())", [(LIVE, "const LOCAL = 'http://localhost:3000'", "const LOCAL = 'http://localhost:3000'\nvoid new Date()")]),
    ("M2a", "RED", "a new fixed day in a windowStart fixture", [(KA, "import { readFileSync } from 'node:fs'", "const extraWindow = { windowStart: Date.UTC(2026, 0, 1) }\nvoid extraWindow\nimport { readFileSync } from 'node:fs'")]),
    ("M2b", "RED", "a new claimDay string fixture", [(TR, "import ", "const extraDay = { claimDay: '2026-01-01' }\nvoid extraDay\nimport ")]),
    ("M3a", "RED", "a stale real-clock name", [(G, "  'tests/w-info-101.test.ts': [1,", "  'tests/trial.test.ts': [1, 'stale probe name, nothing reads the clock there'],\n  'tests/w-info-101.test.ts': [1,")]),
    ("M3b", "RED", "a stale fixed-day name", [(G, "  'tests/m6.test.ts': [1, SHIFT_OK],", "  'tests/m6.test.ts': [1, SHIFT_OK],\n  'tests/trial.test.ts': [1, SHIFT_OK],")]),
    ("M3c", "RED", "an exception without a reason", [(G, "  'tests/m7.test.ts': [1, SHIFT_OK],", "  'tests/m7.test.ts': [1, 'ok'],")]),
    ("M4a", "RED", "the test clock unwired from the root config", [("vitest.config.ts", "setupFiles: ['tests/setup/saat.ts', 'tests/setup/i18n.ts'],", "setupFiles: ['tests/setup/i18n.ts'],")]),
    ("M4b", "RED", "the test clock unwired from sk-core", [("packages/sk-core/vitest.config.ts", "setupFiles: ['../../tests/setup/saat.ts', 'tests/setup/i18n.ts'],", "setupFiles: ['tests/setup/i18n.ts'],")]),
    ("M5", "RED", "the live clock test runs under the shift again", [(LIVE, "it.skipIf(!!process.env.SK_TEST_NOW)('the server clock", "it('the server clock")]),
    ("C1", "GREEN", "control: a fixed date that is not a day/window field", [(TR, "import ", "const stamp = new Date('2026-10-08T00:00:00Z')\nvoid stamp\nimport ")]),
    ("C2", "GREEN", "control: a comment in the guard", [(G, "const SELF = ", "// control\nconst SELF = ")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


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
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
