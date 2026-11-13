#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X193 + X194 mutation run: each mutant changes one anchor in src/store/sunucu/train.ts (or Flow wiring when present);
`tests/w-x193-x194-ses-yinele.test.ts` must turn RED. Control C1 (a comment) must stay GREEN. Backups go to disk
first; the tree is restored and `git status` checked at the end. Usage: python3 karne/web/w-x193/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
S = "src/store/sunucu/train.ts"
T = "tests/w-x193-x194-ses-yinele.test.ts"
OPEN_ERR = "      if (f === 'INVALID_DECISION') playTrain('error')\n      return f\n    },\n    [refresh],\n  )\n\n  const decide"

M = [
    ("A", "RED", "the self-opened card is never silent", [(S, "=> pattern === 'akis' && decision.islem === 'kart'", "=> false")]),
    ("B", "RED", "the press sound plays on the self-opened card", [(S, "if (!silent) playTrain('action')", "playTrain('action')")]),
    ("C", "RED", "the accept sound plays on the self-opened card", [(S, "if (!silent) playTrain('open')", "playTrain('open')")]),
    ("D", "RED", "the error sound is silenced too", [(S, OPEN_ERR, OPEN_ERR.replace("if (f === 'INVALID_DECISION')", "if (f === 'INVALID_DECISION' && !silent)"))]),
    ("E", "RED", "429 is not retried", [(S, "f === 'offline' || f === 'limited' ||", "f === 'offline' ||")]),
    ("F", "RED", "ESZAMANLI is not retried", [(S, " || (f === 'INVALID_DECISION' && refusal === 'ESZAMANLI')", "")]),
    ("G", "RED", "every refused decision is retried (flood)", [(S, "(f === 'INVALID_DECISION' && refusal === 'ESZAMANLI')", "f === 'INVALID_DECISION'")]),
    ("H", "RED", "a lost request is not retried", [(S, "  f === 'offline' || f === 'limited'", "  f === 'limited'")]),
    ("I", "RED", "the card retries only a lost request again (Flow wiring dropped)", [("src/screens/train/patterns/Flow.tsx", "cardBackoff(transient(f, player.refusalNow?.() ?? null), n)", "cardBackoff(transient(f), n)")]),
    ("J", "RED", "the refusal is read from the render copy (never set now)", [(S, "      refusalRef.current = refusalOf(r)\n      setRefusal(refusalRef.current)", "      setRefusal(refusalOf(r))")]),
    ("C1", "GREEN", "control: a comment", [(S, "export const retryable =", "// control\nexport const retryable =")]),
]


def run():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", "--maxWorkers=1", T], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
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
