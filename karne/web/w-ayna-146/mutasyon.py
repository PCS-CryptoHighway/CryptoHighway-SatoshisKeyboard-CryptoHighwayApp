#!/usr/bin/env python3
"""W-ayna-146 guards (`tests/w-ayna-146.test.ts` A1–A5 + i18n-parite, w-info-101, w-paket-113, w-tr-klavye-128,
w-boards-104, web6-tr, w-kaynak-2, w-taban-160) mutation run (Web Blok 169: the web mirrors Server Blok 146 6e300d8a —
ors secici.trial TR "edilemez" (SOR-3), ⓘ forge.trial EN "can't" (Not-3), the pin, one role one sentence, SOR-2
exception closed).
M1–M3 the mirror: the ors line, the pin, the ⓘ quote. M4–M7 the web's own Forge lines off the Server ors line (EN
apostrophe). M8 MASTER_TIER TR back to "Keyboard". M9 the helper hint back to Server-136. M10–M11 "reforge edilmez" in
a web Turkish line. Controls (comments) must stay GREEN. Runs against SK_SERVER_DIR/SK_SERVER_REF (default
../Server-146 @ 6e300d8a, where the base is green).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-ayna-146/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-146"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "6e300d8a")}
FEN = "src/i18n/en/forge.json"
FTR = "src/i18n/tr/forge.json"
TESTS = ["tests/w-ayna-146.test.ts", "tests/i18n-parite.test.ts", "tests/w-info-101.test.ts", "tests/w-paket-113.test.ts",
         "tests/w-tr-klavye-128.test.ts", "tests/w-boards-104.test.ts", "tests/web6-tr.test.ts", "tests/w-kaynak-2.test.ts",
         "tests/w-taban-160.test.ts"]

MUTATIONS = [
    ("M1", "RED", "ors TR secici.trial back to edilmez (A2/A4, parity)", [("src/i18n/tr/ors.json", '"secici.trial": "Deneme · reforge edilemez"', '"secici.trial": "Deneme · reforge edilmez"')]),
    ("M2", "RED", "the pin back to Server 136 (A1, pinned mirrors)", [("src/content/info/source.json", '"commit": "6e300d8aa73bfba883acf1d3b1cd50a2e4ebca51"', '"commit": "9a2ed6a2ca1425aaea24c1efd2ec090581b51c8f"')]),
    ("M3", "RED", "ⓘ forge.trial EN quotes with the curly apostrophe (A2)", [("src/i18n/en/info.json", "shows “Trial keyboards can't be reforged.”", "shows “Trial keyboards can’t be reforged.”")]),
    ("M4", "RED", "forge TRIAL EN off ors:engel.trial (A3, F2)", [(FEN, '"strike.refused.TRIAL": "Trial keyboards can\'t be reforged."', '"strike.refused.TRIAL": "Trial keyboards can’t be reforged."')]),
    ("M5", "RED", "forge LEGEND_LOST EN off ors:engel.kayip (A3, F2)", [(FEN, "A lost keyboard can't be reforged.", "A lost keyboard can’t be reforged.")]),
    ("M6", "RED", "picker trial badge EN off ors:secici.trial (A3)", [(FEN, '"picker.keyboard.trial": "Trial · can\'t be reforged"', '"picker.keyboard.trial": "Trial · can’t be reforged"')]),
    ("M7", "RED", "trial-ended badge with another apostrophe (A3)", [(FEN, "Trial ended · can't be reforged", "Trial ended · can’t be reforged")]),
    ("M8", "RED", "MASTER_TIER TR says Keyboard again (A3, K1, F2)", [(FTR, "{{tier}} klavye için önce", "{{tier}} Keyboard için önce")]),
    ("M9", "RED", "the helper hint names Server-136 again (A5)", [("tests/helpers/server.ts", "SK_SERVER_DIR=../Server-146", "SK_SERVER_DIR=../Server-136")]),
    ("M10", "RED", "picker trial badge TR says edilmez (A3/A4)", [(FTR, '"picker.keyboard.trial": "Deneme · reforge edilemez"', '"picker.keyboard.trial": "Deneme · reforge edilmez"')]),
    ("M11", "RED", "inventory trial note TR says edilmez (A4)", [("src/i18n/tr/inventory.json", "Deneme klavyeleri reforge edilemez ve", "Deneme klavyeleri reforge edilmez ve")]),
    ("C1", "GREEN", "control: a comment in the server helper", [("tests/helpers/server.ts", "export const SERVER_PIN", "// control\nexport const SERVER_PIN")]),
    ("C2", "GREEN", "control: a comment in the Forge picker", [("src/screens/forge/ItemPicker.tsx", "  if (k.trialEndsAt != null) return t('picker.keyboard.trial')", "  // control\n  if (k.trialEndsAt != null) return t('picker.keyboard.trial')")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "karne/web/tr-taslak"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
