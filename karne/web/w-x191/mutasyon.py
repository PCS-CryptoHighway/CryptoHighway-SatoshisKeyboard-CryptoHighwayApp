#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X191 + X181 + X188 mutation run: each mutant changes one anchor in patterns/tp-sl-tur/; `tests/w-x191-tpsl-kucukler.test.ts`
+ `tests/w-train-p12.test.ts` (X181 «one home») must turn RED. Control C1 (a comment) must stay GREEN. Backups go to disk
first; the tree is restored and `git status` checked at the end. Usage: python3 karne/web/w-x191/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
D = "src/screens/train/patterns/tp-sl-tur/"
T = "tests/w-x191-tpsl-kucukler.test.ts"
T12 = "tests/w-train-p12.test.ts"
M = [
    ("A", "RED", "AFTER YOU LET GO back to a raw sign", [(D + "shared.tsx", "valueClass={multipleClass(after)}", "valueClass={after > 0 ? 'text-data' : after < 0 ? 'text-ember' : 'text-amber'}")]),
    ("B", "RED", "P01 R through the dollar gate", [(D + "P01Parts.tsx", "valueClass={multipleClass(open.R)}", "valueClass={moneyClass(open.R)}")]),
    ("C", "RED", "P01 average back to the old gate", [(D + "P01Parts.tsx", "const avgClass = (x: number | null) => moneyClass(x)", "const avgClass = (x: number | null) => (x == null ? 'text-amber-dim' : pnlClass(x))")]),
    ("D", "RED", "P05 NET average back to a raw sign", [(D + "P05Parts.tsx", "valueClass={moneyClass(n(k, 'netP1x'))}", "valueClass={(n(k, 'netP1x') ?? 0) > 0 ? 'text-data' : 'text-ember'}")]),
    ("E", "RED", "P11 money cell back to a raw sign", [(D + "shared.tsx", "role: moneyRole(p1x) }", "role: p1x > 0 ? 'veri' : p1x < 0 ? 'zarar' : 'soluk' }")]),
    ("F", "RED", "P11 preview side back to a raw sign", [(D + "P11Parts.tsx", "role: moneyRole(net) })", "role: net > 0 ? 'veri' : net < 0 ? 'zarar' : 'soluk' })")]),
    ("G", "RED", "the dollar gate reads P1X digits (0.3 P1X coloured)", [(D + "yon.ts", "role(dollarsOf(p1x))", "role(p1x)")]),
    ("H", "RED", "the multiple gate reads dollars (+0.30R dimmed)", [(D + "yon.ts", "=> role(x)\n", "=> role(dollarsOf(x))\n")]),
    ("I", "RED", "zero takes the gain colour again", [(D + "yon.ts", "soluk: 'text-amber-dim' }", "soluk: 'text-amber' }")]),
    ("J", "RED", "P11 preview failure a bare line again (no AccountGate)", [(D + "P11.tsx", "<FailureLine failure={previewFailure.failure}>{w.failure(previewFailure.failure)}</FailureLine>", "<StatusLine>{w.failure(previewFailure.failure)}</StatusLine>")]),
    ("K", "RED", "P12 imports the shared parts from P11Parts again", [(D + "P12Parts.tsx", "type P11Cell, type P11Words } from './shared'", "type P11Cell, type P11Words } from './P11Parts'")]),
    ("C1", "GREEN", "control: a comment", [(D + "yon.ts", "export const moneyRole =", "// control\nexport const moneyRole =")]),
]

def run():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", "--maxWorkers=1", T, T12], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0 and ("passed" in line or "failed" in line), line


def main():
    rows, held, bad = [], 0, 0
    ok, line = run()
    rows.append(f"M0   base                                         expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok:
        print("\n".join(rows)); return 1
    for name, expect, rule, edits in M:
        new, baks = {}, {}
        for f, old, rep in edits:
            cur = new.get(f) or (ROOT / f).read_text(encoding="utf-8")
            if cur.count(old) != 1:
                new = None; break
            new[f] = cur.replace(old, rep)
        if new is None:
            bad += 1; rows.append(f"{name:4} {rule:44} NOT APPLIED"); print(rows[-1], flush=True); continue
        try:
            for f, text in new.items():
                p = ROOT / f; baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f]); p.write_text(text, encoding="utf-8")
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
