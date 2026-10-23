#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-soz-436 guards (`tests/w-soz-436.test.ts` H1-H4, `tests/ekonomi-contract.test.ts` KAYIP_BEYANI at Server 436, the
mirror pins w-ayna-146 / w-boards-104 / w-kaynak-2, w-kesme-330 K3 and the empty-ledger pins w-tr-onay-168 O2) mutation run
(Web Blok 436-W: KARAR 131, the cost is spent, the material is used up; Server 436 bytes, TR read 100).
M1 the EN fail note back to the one-verb byte. M2 the TR fail note back to «bedeller». M3 the TR fail note one verb.
M4 an EN ⓘ line edited by hand («consumed»). M5 a TR ⓘ line says «tükenir». M6 source.json back to 3db04970.
M7 the Server twin's read is not ONAY. M8 the fail note waits in the ledger. M9 the contract test reads the old EN byte.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server-soz-436; pins are commit ids). w-ayna-166/180 A1 are left out: they stay red by
design until Server 436 is in origin/sk (serverNote).
Usage: python3 karne/web/w-soz-436/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SERVER = os.environ.get("SK_SERVER_DIR", str((ROOT / ".." / "Server-soz-436").resolve()))
if not (Path(SERVER) / ".git").exists():
    print(f"NOT MEASURED - no Server checkout at SK_SERVER_DIR ({SERVER})"); sys.exit(2)
ENV = {k: v for k, v in {**os.environ, "SK_SERVER_DIR": SERVER}.items() if k != "SK_SERVER_REF"}
FE, FT, IE, IT, L, SRC = "src/i18n/en/forge.json", "src/i18n/tr/forge.json", "src/i18n/en/info.json", "src/i18n/tr/info.json", "src/i18n/tr-onaysiz.json", "src/content/info/source.json"
G, OK, EC = "tests/w-soz-436.test.ts", "karne/web/w-soz-436/okuma.json", "tests/ekonomi-contract.test.ts"
TESTS = [G, EC, "tests/w-ayna-146.test.ts", "tests/w-boards-104.test.ts", "tests/w-kaynak-2.test.ts", "tests/w-kesme-330.test.ts", "tests/w-tr-onay-168.test.ts", "tests/canli-dil.test.ts"]
EN_FAIL = '"recipe.failNote": "On failure the item never burns. Materials are used up, costs are spent."'
TR_FAIL = '"recipe.failNote": "Başarısızlıkta eşya asla yanmaz. Malzemeler tüketilir, maliyetler harcanır."'
EN_INFO = '"forge.recipe.how.1": "On failure the item never burns. Only the materials are used up and the costs spent."'
TR_INFO = '"ch.pro.edge.how.3": "Başarısız denemede klavye seviyesini korur; harcanan gold ve sanal $ ile tüketilen malzeme gider."'

MUTATIONS = [
    ("M1", "RED", "the EN fail note back to the one-verb byte (H1, H3)", [(FE, EN_FAIL, '"recipe.failNote": "On failure the item never burns. Materials and costs are spent."')]),
    ("M2", "RED", "the TR fail note back to «bedeller» (H1, H3)", [(FT, TR_FAIL, '"recipe.failNote": "Başarısızlıkta eşya asla yanmaz. Malzemeler ve bedeller harcanır."')]),
    ("M3", "RED", "the TR fail note one verb (H1, H3)", [(FT, TR_FAIL, '"recipe.failNote": "Başarısızlıkta eşya asla yanmaz. Malzemeler ve maliyetler harcanır."')]),
    ("M4", "RED", "an EN ⓘ line edited by hand: consumed (H2, H3, mirror)", [(IE, EN_INFO, '"forge.recipe.how.1": "On failure the item never burns. Only the materials are consumed and the costs spent."')]),
    ("M5", "RED", "a TR ⓘ line says «tükenir» (H2, H3, mirror)", [(IT, TR_INFO, '"ch.pro.edge.how.3": "Başarısız denemede klavye seviyesini korur; harcanan gold ve sanal $ ile malzeme tükenir."')]),
    ("M6", "RED", "source.json back to 3db04970 (H2-2, mirror pins)", [(SRC, '"ref": "1fc47b3d"', '"ref": "3db04970"'), (SRC, '"commit": "1fc47b3d2f55ebabc0e30be63387436c97d2e244"', '"commit": "3db049703dad34aa6b689f6560dbac7e46813b30"')]),
    ("M7", "RED", "the Server twin's read is not ONAY (H4)", [(OK, '"id": "forge:recipe.failNote",\n      "hukum": "ONAY"', '"id": "forge:recipe.failNote",\n      "hukum": "DÜZELT"')]),
    ("M8", "RED", "the fail note waits in the ledger (H4, 168)", [(L, "{}\n", '{\n  "forge": [\n    "recipe.failNote"\n  ]\n}\n')]),
    ("M9", "RED", "the contract test expects the old EN byte at 436", [(EC, "toContain(\"en: 'On failure the item never burns. Materials are used up, costs are spent.',\")", "toContain(\"en: 'On failure the item never burns. Materials and costs are spent.',\")")]),
    ("C1", "GREEN", "control: a comment in the guard", [(G, "const FAIL = ", "// control\nconst FAIL = ")]),
    ("C2", "GREEN", "control: a comment in the contract test", [(EC, "export const SOZ_436_SHA", "// control\nexport const SOZ_436_SHA")]),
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
