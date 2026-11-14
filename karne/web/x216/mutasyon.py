#!/usr/bin/env python3
# X216-web mutation run: each mutant takes «This window» off iOS's fixed 2 digits / sign rule; the targeted tests must turn RED
# (C1 is a comment, must stay GREEN). Tree clean before and after. Every vitest call is time-limited (300 s): a hung run is
# reported as TIMEOUT, never as a red. Usage: python3 karne/web/x216/mutasyon.py
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TESTS = ["tests/w-x216-p18-hane.test.ts", "tests/w-train-p18.test.ts", "tests/w-x200-p18-sembol.test.ts"]
FS = "src/screens/train/patterns/flow/sunum.ts"
FL = "src/screens/train/patterns/Flow.tsx"

M = [
    ("A", "RED", "one digit", [(FS, "export const FORMING_DIGITS = 2", "export const FORMING_DIGITS = 1")]),
    ("B", "RED", "0...2 again (trailing zero dropped)", [(FS, "const d = { min: FORMING_DIGITS, max: FORMING_DIGITS }", "const d = { min: 0, max: FORMING_DIGITS }")]),
    ("C", "RED", "a zero body signed minus", [(FS, "v < 0 && /[1-9]/.test(body) ? '-'", "v < 0 ? '-'")]),
    ("D", "RED", "plus from the body, not the raw value", [(FS, "return (v > 0 ? '+'", "return (v > 0 && /[1-9]/.test(body) ? '+'")]),
    ("E", "RED", "the row bypasses formingText", [(FL, "value={formingText(row(chartSym)!.olusan, w.lang)}", "value={String(row(chartSym)!.olusan?.birikimli ?? '')}")]),
    ("C1", "GREEN", "control: a comment", [(FS, "export const FORMING_DIGITS = 2", "// control\nexport const FORMING_DIGITS = 2")]),
]


def run():
    try:
        r = subprocess.run(["node", "node_modules/.bin/vitest", "run", "--project", "rules", "--maxWorkers=1", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=300)
    except subprocess.TimeoutExpired:
        print("TIMEOUT: a vitest call ran past 300 s - stopping (not a red)", flush=True)
        raise SystemExit(3)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def main():
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if dirty:
        print("tree not clean before the run: " + dirty)
        return 1
    rows, held, bad = [], 0, 0
    ok, line = run()
    rows.append(f"M0   base                                         expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    print(rows[-1], flush=True)
    if not ok:
        return 1
    for name, expect, rule, edits in M:
        new, baks = {}, {}
        for f, old, rep in edits:
            cur = new.get(f) or (ROOT / f).read_text(encoding="utf-8")
            if cur.count(old) != 1:
                new = None
                break
            new[f] = cur.replace(old, rep)
        if new is None:
            bad += 1
            rows.append(f"{name:4} {rule:44} NOT APPLIED")
            print(rows[-1], flush=True)
            continue
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK")
                shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            ok, line = run()
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        res = "GREEN" if ok else "RED"
        held += res == expect
        bad += res != expect
        rows.append(f"{name:4} {rule:44} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  {line}")
        print(rows[-1], flush=True)
    ok, line = run()
    rows.append(f"M0'  restored                                     expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    bad += not ok
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not dirty else 'DIRTY ' + dirty}")
    rows.append(f"HELD {held}/{len(M)} · MISSED {bad}")
    print("\n".join(rows[-3:]))
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
