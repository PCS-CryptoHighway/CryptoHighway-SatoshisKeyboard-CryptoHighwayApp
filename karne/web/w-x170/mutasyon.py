#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X170 guard (`tests/w-train-p07-karne.test.ts` K1-K4) mutation run: the P07 round book, trace and scorecard pinned to the
iOS fixture (Server S-P07 on real Binance books) and the pilot's own screen text. Controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Run it on a committed tree, nothing else editing src/ or tests/ meanwhile.
Usage: SK_IOS_DIR=../IOS python3 karne/web/w-x170/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p07-karne.test.ts"
K = "src/screens/train/patterns/liquidity/karne.ts"
SC = "src/screens/train/scorecard/Scorecard.tsx"

MUTATIONS = [
    ("K-A", "RED", "cards in the server's order", None, None, [(K, "const order = same ? shown : serverOrder", "const order = serverOrder")]),
    ("K-B", "RED", "a spread under the floor printed as is", None, None, [(K, "${sp < floor ? `<${unsignedPct(floor, 3, l)}` : unsignedPct(sp, 3, l)}", "${unsignedPct(sp, 3, l)}")]),
    ("K-C", "RED", "score roles swapped", None, None, [(K, "(p ?? 0) >= 85 ? 'veri' : (p ?? 0) >= 50 ? 'vurgu' : 'zarar'", "(p ?? 0) >= 85 ? 'vurgu' : (p ?? 0) >= 50 ? 'veri' : 'zarar'")]),
    ("K-D", "RED", "guess digits below 0.01 = 2", None, None, [(K, "fmtPct(-g, l, g < 0.01 ? 3 :", "fmtPct(-g, l, g < 0.01 ? 2 :")]),
    ("K-E", "RED", "book out loses its >= sign", None, None, [(K, "return (out ? '≥' : '') + fmtPct(", "return fmtPct(")]),
    ("K-F", "RED", "OFF BY never inverts", None, None, [(K, "const k = more ? kat : 1 / kat", "const k = kat")]),
    ("K-G", "RED", "OFF BY keeps a digit at 10 and above", None, None, [(K, "const d = k >= 10 ? 0 : 1", "const d = 1")]),
    ("K-H", "RED", "$100 and above keeps cents", None, None, [(K, "return Math.abs(usd) >= 100 ? price(usd, 0, l) : fmtUsd(usd, l)", "return fmtUsd(usd, l)")]),
    ("K-I", "RED", "break-even price digits from 1 = 3", None, None, [(K, "f >= 1000 ? 2 : f >= 1 ? 4 :", "f >= 1000 ? 2 : f >= 1 ? 3 :")]),
    ("K-J", "RED", "BOOK OUT word dropped", None, None, [(K, "text: out ? `${lvText} · ${w.t('p07.karne.defterBitti')}` : lvText", "text: lvText")]),
    ("K-K", "RED", "the trace scale is off log", None, None, [(K, "- lo) / (hi - lo)))", "- lo) / (hi - lo + 1)))")]),
    ("K-L", "RED", "the CAMPAIGN row is gone", None, None, [(K, "  if (input.campaignScores.length) overview.push(", "  if (false) overview.push(")]),
    ("K-M", "RED", "TOTAL SCORE reads the karne %", None, None, [(K, "const total = num(o?.puanToplam)", "const total = num(o?.puan)")]),
    ("K-N", "RED", "the scorecard draws no P07 book", None, None, [(SC, "            {round.pattern === 'likidite' && <P07RoundBook round={round} campaign={campaign} lesson={lesson} />}\n", "")]),
    ("K-O", "RED", "the TR PTS byte drifts from iOS", None, None, [("src/i18n/tr/trainScreen.json", '"p07.karne.puan_other": "{{count}} PUAN"', '"p07.karne.puan_other": "{{count}} PUANI"')]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(K, "export type KarneRole = ", "// control\nexport type KarneRole = ")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
