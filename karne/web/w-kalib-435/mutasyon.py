#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-kalib-435 guards (`tests/w-kalib-435.test.ts` K1-K6, plus the pinned w-gecmis-362 G5-3/G7-1 and w-kesme-330 that name
the later kind, and the empty-ledger pins w-trial-221 I2, w-tr-onay-168 O2) mutation run (Web Blok 435-W: KARAR 115 + 128,
the wallet activity names the Sefer calibration fee in the iOS 433 bytes, TR read 97).
M1 the kind not named (reads "Game activity"). M2 the EN byte rewritten. M3 the TR byte rewritten. M4 the TR key missing.
M5 the label is the fallback. M6 the label shares GENERIC_REWARD's name. M7 the iOS twin's read is not ONAY. M8 the row
waits in the ledger. M9 the row marked pending. M10 the kind named twice. M11 a denial word in the label. M12 the
pinned 362 guard gives a free pass to a kind it already knew (LATER_KINDS + ADMIN_ADJUSTMENT).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server; the pin is a commit id). iOS: SK_IOS_DIR (default ../IOS), ref SK_IOS_KALIB_REF.
Usage: python3 karne/web/w-kalib-435/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SERVER = os.environ.get("SK_SERVER_DIR", str((ROOT / ".." / "Server").resolve()))
if not (Path(SERVER) / ".git").exists():
    print(f"NOT MEASURED - no Server checkout at SK_SERVER_DIR ({SERVER})"); sys.exit(2)
ENV = {**os.environ, "SK_SERVER_DIR": SERVER}
W, ENA, TRA, L, P = "src/screens/Wallet.tsx", "src/i18n/en/account.json", "src/i18n/tr/account.json", "src/i18n/tr-onaysiz.json", "src/i18n/tr-pending.json"
G, OK = "tests/w-kalib-435.test.ts", "karne/web/w-kalib-435/okuma.json"
TESTS = [G, "tests/w-gecmis-362.test.ts", "tests/w-kesme-330.test.ts", "tests/w-trial-221.test.ts", "tests/w-tr-onay-168.test.ts", "tests/canli-dil.test.ts"]
EN_ROW, TR_ROW = '"activity.kind.SEFER_KALIBRASYON": "Outbound calibration"', '"activity.kind.SEFER_KALIBRASYON": "Gidiş kalibrasyonu"'

MUTATIONS = [
    ("M1", "RED", "the kind not named: the row reads Game activity (K1, K2-1, K3-3, K4-2)", [(W, "  'SEFER_KALIBRASYON',\n", "")]),
    ("M2", "RED", "the EN byte rewritten (K1, K3-1 sha, K3-2)", [(ENA, EN_ROW, '"activity.kind.SEFER_KALIBRASYON": "Sefer calibration"')]),
    ("M3", "RED", "the TR byte rewritten (K1, K3-1 sha, K3-2)", [(TRA, TR_ROW, '"activity.kind.SEFER_KALIBRASYON": "Sefer kalibrasyon bedeli"')]),
    ("M4", "RED", "the TR key missing: EN shown in TR (K1, K3)", [(TRA, "\n  " + TR_ROW + ",", "")]),
    ("M5", "RED", "the label is the fallback (K2-2)", [(ENA, EN_ROW, '"activity.kind.SEFER_KALIBRASYON": "Game activity"')]),
    ("M6", "RED", "the label shares GENERIC_REWARD's name (K2-2)", [(TRA, TR_ROW, '"activity.kind.SEFER_KALIBRASYON": "Ödül"')]),
    ("M7", "RED", "the iOS twin's read is not ONAY (K5)", [(OK, '"hukum": "ONAY"', '"hukum": "DÜZELT"')]),
    ("M8", "RED", "the row waits in the ledger (K5, 221, 168)", [(L, "{}\n", '{\n  "account": [\n    "activity.kind.SEFER_KALIBRASYON"\n  ]\n}\n')]),
    ("M9", "RED", "the row marked pending (K5)", [(P, '"account": [', '"account": [\n    "activity.kind.SEFER_KALIBRASYON",')]),
    ("M10", "RED", "the kind named twice in ACTIVITY_KINDS (K2-1)", [(W, "  'SEFER_KALIBRASYON',\n", "  'SEFER_KALIBRASYON', 'SEFER_KALIBRASYON',\n")]),
    ("M11", "RED", "a denial word in the label (K6)", [(ENA, EN_ROW, '"activity.kind.SEFER_KALIBRASYON": "Outbound calibration not refunded"')]),
    ("M12", "RED", "362 gives a free pass to a kind its pins knew (G5-3, G7-1)", [("tests/w-gecmis-362.test.ts", "['SEFER_KALIBRASYON'] // Server 421", "['SEFER_KALIBRASYON', 'ADMIN_ADJUSTMENT'] // Server 421")]),
    ("C1", "GREEN", "control: a comment in the guard", [(G, "const KIND = ", "// control\nconst KIND = ")]),
    ("C2", "GREEN", "control: a comment in the screen", [(W, "export const ACTIVITY_KINDS = [", "// control\nexport const ACTIVITY_KINDS = [")]),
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
