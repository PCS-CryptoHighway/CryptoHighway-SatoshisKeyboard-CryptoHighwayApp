#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-kesme-330 guards (`tests/w-kesme-330.test.ts` K1–K4 + urun-yuzeyi, w-rol-322 R4a/R5a, w-paket-113 F2 debt check) mutation run (Web Blok 330,
KARAR 91: the web's own catalogs say the straight apostrophe, EN and TR).
M1–M3 a curly ’ back in TR: the brand (legend), forge «Master’ın», terminalScreen LEGEND_LOST. M4–M5 a curly ’ back in
EN (agent glossary, the forge keep line with its surface keep). M6–M7 a word changed beyond the apostrophe, EN and TR, in
a key that carried the mark. M8 a key that never carried it changes (K3 "nothing else moved"). M9 the surface table
writes ’ again in a replacement. M10 a non-legal key is named in the legal exception (K2). M11 a curly ’ in TR info.json
(K1 covers the mirror too). M12 a mark-only TR line is listed unapproved (K3: it is not a new line).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server-180; w-rol-322 R4c reads it).
Usage: python3 karne/web/w-kesme-330/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SERVER = os.environ.get("SK_SERVER_DIR", str((ROOT / ".." / "Server-180").resolve()))
if not (Path(SERVER) / ".git").exists():
    print(f"NOT MEASURED - no Server checkout at SK_SERVER_DIR ({SERVER})"); sys.exit(2)
ENV = {**os.environ, "SK_SERVER_DIR": SERVER}
G = "tests/w-kesme-330.test.ts"
TL, TF, TS = "src/i18n/tr/legend.json", "src/i18n/tr/forge.json", "src/i18n/tr/terminalScreen.json"
EA, EF, TC = "src/i18n/en/agent.json", "src/i18n/en/forge.json", "src/i18n/tr/common.json"
SM, TI, L = "src/i18n/surface-map.json", "src/i18n/tr/info.json", "src/i18n/tr-onaysiz.json"
TESTS = [G, "tests/urun-yuzeyi.test.ts", "tests/w-rol-322.test.ts", "tests/w-paket-113.test.ts"]

MUTATIONS = [
    ("M1", "RED", "TR legend title says Satoshi’s again (K1, K3)", [(TL, '"title": "Satoshi\'s Keyboard"', '"title": "Satoshi’s Keyboard"')]),
    ("M2", "RED", "TR forge says Master’ın again (K1, K3)", [(TF, "Master'ın seviyesi", "Master’ın seviyesi")]),
    ("M3", "RED", "TR LEGEND_LOST says Satoshi’s again (K1, K3)", [(TS, "Bu Satoshi's Keyboard bir sonraki", "Bu Satoshi’s Keyboard bir sonraki")]),
    ("M4", "RED", "EN agent glossary takes ’ back (K1, K3)", [(EA, "I'm the AI inside this keyboard", "I’m the AI inside this keyboard")]),
    ("M5", "RED", "EN forge cap line + its surface keep take ’ back (K1, K3, K4)", [(EF, "Jupiter Perps' cap", "Jupiter Perps’ cap"), (SM, "\"Jupiter Perps' cap\"", "\"Jupiter Perps’ cap\"")]),
    ("M6", "RED", "EN word changed beyond the apostrophe (K3)", [(EA, "I'm the AI inside this keyboard", "I am the AI inside this keyboard")]),
    ("M7", "RED", "TR word changed beyond the apostrophe (K3)", [(TF, "Önce Master'ı reforge et", "Önce Master'ı yeniden reforge et")]),
    ("M8", "RED", "a key that never carried ’ changes (K3 nothing else moved)", [(TC, '"notNow": "Şimdi değil"', '"notNow": "Şimdi değil."')]),
    ("M9", "RED", "the surface table writes ’ in a replacement (K4)", [(SM, "\"the {perpsVenue}'s custody\"", "\"the {perpsVenue}’s custody\"")]),
    ("M10", "RED", "a non-legal key is named in the legal exception (K2)", [(G, "const LEGAL: readonly string[] = []", "const LEGAL: readonly string[] = ['tr:legend:title']")]),
    ("M11", "RED", "TR info.json takes a curly ’ (K1, R4a)", [(TI, "Satoshi's Keyboard Standard +0'ı, kuşanılmış", "Satoshi’s Keyboard Standard +0'ı, kuşanılmış")]),
    ("M12", "RED", "a mark-only TR line is listed unapproved (K3)", [(L, '{}', '{\n  "legend": [\n    "title"\n  ]\n}')]),
    ("C1", "GREEN", "control: a comment in the guard", [(G, "const BASE = ", "// control\nconst BASE = ")]),
    ("C2", "GREEN", "control: a curly ’ in a test comment, not a catalog", [(G, "const BASE = ", "// Satoshi’s Keyboard (comment)\nconst BASE = ")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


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
    rows.append(f"M0   {'base':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    print(rows[-1], flush=True)
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
