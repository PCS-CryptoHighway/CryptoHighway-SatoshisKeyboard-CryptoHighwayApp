#!/usr/bin/env python3
"""W-tr-klavye-128 guards (`tests/w-tr-klavye-128.test.ts` K1–K6 + w-paket-113 F2, w-info-101 F1, w-boards-104,
web6-tr, w-kaynak-2, i18n-parite, dil-kapisi, w-tr-taslak) mutation run (Web Blok 134, Server 127/128 mirror).
M1 the Server copies (ⓘ, ors, boards) back to 118, M2 the web's own item lines, M3 the Forge picker binding,
M4 the refusals, M5 the exception and the detectors, M6 the mirror commit.
Controls (a Turkish line naming Satoshi's Keyboard, a comment, a {{keyboard}} placeholder) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-tr-keyboard @ 8ec9b5c8, Server Blok 128 ⊇ 127).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED); old=None creates the file, new=None deletes
it. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-tr-klavye-128/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-tr-keyboard"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "8ec9b5c8")}
T = "tests/w-tr-klavye-128.test.ts"
TR = "src/i18n/tr/"
PICK = "src/screens/forge/ItemPicker.tsx"
INV = "src/screens/Inventory.tsx"
TESTS = [T, "tests/w-paket-113.test.ts", "tests/w-info-101.test.ts", "tests/w-boards-104.test.ts", "tests/web6-tr.test.ts",
         "tests/w-kaynak-2.test.ts", "tests/i18n-parite.test.ts", "tests/dil-kapisi.test.ts", "tests/w-tr-taslak.test.ts"]

MUTATIONS = [
    ("M1a", "RED", "ⓘ ch title back to Keyboard'dan (K1/K3)", [(TR + "info.json", '"ch.pro.leverage.title": "Kaldıraç klavyeden"', '"ch.pro.leverage.title": "Kaldıraç Keyboard\'dan"')]),
    ("M1b", "RED", "ors picker header back to KEYBOARD'LAR (K1/K3)", [(TR + "ors.json", '"secici.klavyeler": "KLAVYELER"', '"secici.klavyeler": "KEYBOARD\'LAR"')]),
    ("M1c", "RED", "boards kulvar.play back to CryptoMarket (K3)", [(TR + "boards.json", '"kulvar.play": "Kripto piyasası"', '"kulvar.play": "CryptoMarket"')]),
    ("M1d", "RED", "boards sirada back to SIRADA (K3)", [(TR + "boards.json", '"sirada": "{{p1}} SIRALANDI"', '"sirada": "{{p1}} SIRADA"')]),
    ("M2a", "RED", "account NFT kind back to Keyboard (K1/K5)", [(TR + "account.json", '"nftKind.keyboard": "Klavye"', '"nftKind.keyboard": "Keyboard"')]),
    ("M2b", "RED", "Inventory tab back to KEYBOARD'LAR (K1/K5)", [(TR + "inventory.json", '"tabs.keyboards": "KLAVYELER"', '"tabs.keyboards": "KEYBOARD\'LAR"')]),
    ("M2c", "RED", "a draft row says Keyboard'lar (K1 scans drafts)", [("karne/web/tr-taslak/transparency.json", '"tr": "addresses are generated accounts"', '"tr": "adresler Keyboard\'lardır"')]),
    ("M3a", "RED", "Forge picker header back to a web key (K4)", [(PICK, "{t('ors:secici.klavyeler')}", "{t('picker.keyboards.title')}")]),
    ("M3b", "RED", "Inventory shelf back to the forge key (K4)", [(INV, "{tf('ors:secici.klavyeyok')}", "{tf('picker.keyboards.empty')}")]),
    ("M3c", "RED", "the web forge picker key reborn (K4)", [("src/i18n/en/forge.json", '  "picker.badge.trial":', '  "picker.keyboards.empty": "No keyboards yet.",\n  "picker.badge.trial":'), (TR + "forge.json", '  "picker.badge.trial":', '  "picker.keyboards.empty": "Henüz klavye yok.",\n  "picker.badge.trial":')]),
    ("M4a", "RED", "TRIAL refusal back to Trial Keyboard (K1/K5/F2)", [(TR + "forge.json", '"strike.refused.TRIAL": "Deneme klavyeleri reforge edilemez."', '"strike.refused.TRIAL": "Trial Keyboard reforge edilemez."')]),
    ("M4b", "RED", "LEGEND_LOST second sentence back to Keyboard (F2/K5)", [(TR + "forge.json", "Kaybedilen klavye reforge edilemez.", "Kaybedilen Keyboard reforge edilemez.")]),
    ("M5a", "RED", "the MASTER_TIER exception goes dead (K2)", [(TR + "forge.json", '"{{tier}} Keyboard için önce {{tier}} Master gerekir."', '"{{tier}} klavye için önce {{tier}} Master gerekir."')]),
    ("M5b", "RED", "detector: case-sensitive (KEYBOARD’LAR slips)", [(T, ".matchAll(/keyboard[’']?[\\p{L}]*/giu)]", ".matchAll(/keyboard[’']?[\\p{L}]*/gu)]")]),
    ("M5c", "RED", "detector: suffix dropped (Keyboard'dan → Keyboard)", [(T, ".matchAll(/keyboard[’']?[\\p{L}]*/giu)]", ".matchAll(/keyboard/giu)]")]),
    ("M5d", "RED", "vacuum: the bundle loads empty (K6)", [(T, "readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json'))", "readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.none'))")]),
    ("M6", "RED", "the ⓘ mirror commit back to 118 (K3/w-boards-104)", [("src/content/info/source.json", '"commit": "8ec9b5c8f63505e7b4c715ccc9e8d4563bbcb88c"', '"commit": "a527bcc76b7c5294e7832fd017010196790b9b1f"')]),
    ("C1", "GREEN", "control: a Turkish line naming Satoshi's Keyboard", [(TR + "fx.json", "Klavyeyi ve içindeki Primal Ancient Legendary'yi kaybettin.", "Klavyeyi ve içindeki Primal Ancient Legendary'yi kaybettin; Satoshi's Keyboard gitti.")]),
    ("C2", "GREEN", "control: a comment in ItemPicker", [(PICK, "import type { ReactNode } from 'react'", "// control\nimport type { ReactNode } from 'react'")]),
    ("C3", "GREEN", "control: a {{keyboard}} placeholder line", [(TR + "terminalScreen.json", '"position.openedOn": "{{keyboard}} üzerinde açıldı"', '"position.openedOn": "{{keyboard}} üzerinde açıldı ·"')]),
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
    rows.append(f"M0   {'base':58} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:58} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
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
            nc += 1; rows.append(f"{name:4} {rule:58} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:58} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':58} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "karne/web/tr-taslak"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
