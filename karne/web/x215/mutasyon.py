#!/usr/bin/env python3
# X215-web mutation run: each mutant takes the origin label back toward the web's own small-caps look (or breaks the X197b /
# X201 template); the targeted tests must turn RED (C1 is a comment, must stay GREEN). Tree clean before and after.
# Usage: python3 karne/web/x215/mutasyon.py
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TESTS = ["tests/w-x215-koken-etiket.test.ts", "tests/w-x201-koken-buyuk-harf.test.ts", "tests/w-x197-lisans-etiket.test.ts"]
L = "src/screens/Licenses.tsx"
S = "uppercase text-[12px] tracking-[0.04em] text-amber-dim${kind(c.tur).lang ? ' whitespace-nowrap' : ''}"

M = [
    ("A", "RED", "10 px again", [(L, S, S.replace("text-[12px]", "text-[10px]"))]),
    ("B", "RED", ".15em again", [(L, S, S.replace("tracking-[0.04em]", "tracking-[0.15em]"))]),
    ("C", "RED", "70 % dim again", [(L, S, S.replace("text-amber-dim$", "text-amber-dim/70$"))]),
    ("D", "RED", "no capitals (X201)", [(L, S, S.replace("uppercase ", ""))]),
    ("E", "RED", "a translated label splits (X197b)", [(L, S, S.replace(" whitespace-nowrap", ""))]),
    ("C1", "GREEN", "control: a comment", [(L, "// X215: the label looks as iOS", "// control\n// X215: the label looks as iOS")]),
]


def run():
    r = subprocess.run(["node", "node_modules/.bin/vitest", "run", "--project", "rules", "--maxWorkers=1", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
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
