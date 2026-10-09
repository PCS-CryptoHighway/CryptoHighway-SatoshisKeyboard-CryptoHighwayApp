#!/usr/bin/env python3
"""W-ayna-166 guards (`tests/w-ayna-166.test.ts` A/P/G/F + i18n-parite, urun-yuzeyi, w-boards-104, w-kucuk-161,
w-strike-sunucu) mutation run (Web Blok 176: the web mirrors Server 166 b8bba9fa).
M1–M3 the mirror (a J line back to the brand, a plural pair back to a bare key, the pin back to 146). M4–M5 the plural
caller (no count, count from a string). M6 a curly apostrophe back. M7–M10 the First Strike gold (parser drops the
fields, another account's answer read, the ledger ignored, unpaid read as paid). Controls stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-166 @ b8bba9fa). An edit is (file, old, new): old must
match exactly once (else NOT APPLIED). Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run.
Usage: python3 karne/web/w-ayna-166/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-166"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "b8bba9fa")}
INFO, BEN, ORS = "src/i18n/en/info.json", "src/i18n/en/boards.json", "src/i18n/en/ors.json"
SRC = "src/content/info/source.json"
LB, INV = "src/screens/leaderboardLabels.ts", "src/i18n/en/inventory.json"
ST, IL = "src/api/strike.ts", "src/store/sunucu/ilerleme.ts"
TESTS = ["tests/w-ayna-166.test.ts", "tests/i18n-parite.test.ts", "tests/urun-yuzeyi.test.ts", "tests/w-boards-104.test.ts", "tests/w-kucuk-161.test.ts", "tests/w-strike-sunucu.test.ts"]

MUTATIONS = [
    ("M1", "RED", "a J line says Jupiter again (A1, urun-yuzeyi)", [(INFO, "(real prediction markets take 1%; this game takes none)", "(Jupiter takes 1%; this game takes none)")]),
    ("M2", "RED", "boards puan back to a bare key (A1/A2, P1)", [(BEN, '  "puan_one": "{{p1}} pt",\n  "puan_other": "{{p1}} pts",', '  "puan": "{{p1}} pts",')]),
    ("M3", "RED", "source.json pin back to 146 (A1, boards pin)", [(SRC, '"ref": "b8bba9fa"', '"ref": "6e300d8a"')]),
    ("M4", "RED", "the points caller passes no count (P1)", [(LB, "{ p1: fmtInt(n, currentLang()), count: n }", "{ p1: fmtInt(n, currentLang()) }")]),
    ("M5", "RED", "the points caller counts one always (P1)", [(LB, "count: n })", "count: 1 })")]),
    ("M6", "RED", "a curly apostrophe back in the role (G1)", [(INV, "Trial keyboards can't be reforged or traded.", "Trial keyboards can’t be reforged or traded.")]),
    ("M7", "RED", "the gate parser drops the ledger fields (F1)", [(ST, "return { completed, firstStrikeRewarded: rewarded, firstStrikeGold: rewarded ? num(b?.firstStrikeGold) : null }", "return { completed, firstStrikeRewarded: null, firstStrikeGold: null }")]),
    ("M8", "RED", "another account's answer is read (F3)", [(IL, "if (o.firstStrikePaid?.uid === uid) return", "if (o.firstStrikePaid) return")]),
    ("M9", "RED", "the ledger answer is ignored (F2)", [(IL, "  if (o.firstStrikePaid?.uid === uid) return o.firstStrikePaid.rewarded ? 'paid' : 'open'\n", "")]),
    ("M10", "RED", "unpaid read as paid (F2)", [(IL, "o.firstStrikePaid.rewarded ? 'paid' : 'open'", "'paid'")]),
    ("C1", "GREEN", "control: a comment in the labels", [(LB, "export const pointsText", "// control\nexport const pointsText")]),
    ("C2", "GREEN", "control: a comment in the strike api", [(ST, "export const parseOnboardingGate", "// control\nexport const parseOnboardingGate")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def plan(edits):
    """Return {file: new text or None (delete)} or None when an edit does not apply exactly once."""
    out = {}
    for f, old, rep in edits:
        p = ROOT / f
        cur = out[f] if f in out else (p.read_text(encoding="utf-8") if p.exists() else None)
        if old is None:
            if cur is not None: return None
            out[f] = rep
        else:
            if cur is None or cur.count(old) != 1: return None
            out[f] = None if rep is None else cur.replace(old, rep)
    return out


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks, created = {}, []
        try:
            for f, text in new.items():
                p = ROOT / f
                if p.exists():
                    baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                else:
                    created.append(p)
                if text is None: p.unlink()
                else: p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for p in created:
                if p.exists(): p.unlink()
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:62} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "karne/web/tr-taslak", "karne/web/tr-onay-168"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
