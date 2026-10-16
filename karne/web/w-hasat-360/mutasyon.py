#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-hasat-360 guards (`tests/w-hasat-360.test.ts` H1-H3, plus the empty-ledger pins w-trial-221 I2, w-tr-onay-168 O2,
w-rol-322 R3, w-crowd-325 B3, w-kesme-330 and w-laser-349 O2 that count the named row out) mutation run (Web Blok 360:
KARAR 112 + 113 b, the LFA_HARVEST wallet activity row says the card's name).
M1 the kind not named (reads "Game activity"). M2 the EN label off the card's word. M3 the TR label off the card's word.
M4 (since TR read 61) the approved row is back in the ledger. M5 another row leaks into the ledger beside the named
ones. M6 the fallback lost: an unknown
kind reads its raw key. M7 the row marked pending. M8 the TR key missing (EN shown in TR).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server, any worktree of the Server repo; the pin is a commit id).
Usage: python3 karne/web/w-hasat-360/mutasyon.py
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
TESTS = ["tests/w-hasat-360.test.ts", "tests/w-trial-221.test.ts", "tests/w-tr-onay-168.test.ts", "tests/w-rol-322.test.ts",
         "tests/w-crowd-325.test.ts", "tests/w-kesme-330.test.ts", "tests/w-laser-349.test.ts"]
ROW = '    "activity.kind.LFA_HARVEST"'
LAST = '    "activity.kind.SK_COIN_KASA_SELL"\n'  # Web Blok 362's last ledger row

MUTATIONS = [
    ("M1", "RED", "LFA_HARVEST not named: the row reads Game activity (H1-1, H1-3, H3)", [(W, "'LFA_HARVEST', 'DAILY_CHALLENGE_REWARD'", "'DAILY_CHALLENGE_REWARD'")]),
    ("M2", "RED", "the EN label off the card's word (H1-1, H2-1)", [(ENA, '"activity.kind.LFA_HARVEST": "Laser Yield"', '"activity.kind.LFA_HARVEST": "Laser Harvest"')]),
    ("M3", "RED", "the TR label off the card's word (H1-1, H2-1)", [(TRA, '"activity.kind.LFA_HARVEST": "Laser Verimi"', '"activity.kind.LFA_HARVEST": "Lazer Hasadı"')]),
    ("M4", "RED", "read 61: the approved row is back in the ledger (H2-2, 221, 168, 322, 325, 330, 349)", [(L, '{\n  "account": [\n', '{\n  "account": [\n' + ROW + ',\n')]),
    ("M5", "RED", "another row leaks beside the named ones (221, 168, 322, 325, 330, 349)", [(L, LAST, LAST.rstrip("\n") + ',\n    "activity.kind.SK_GIFT_SEND"\n')]),
    ("M6", "RED", "the fallback lost: an unknown kind reads its raw key (H1-2)", [(W, "{known ? t(`activity.kind.${a.kind}`) : t('activity.kind.other')}", "{t(`activity.kind.${a.kind}`)}")]),
    ("M7", "RED", "the row marked pending (H2-2)", [(P, '{\n  "account": [\n', '{\n  "account": [\n    "activity.kind.LFA_HARVEST",\n')]),
    ("M8", "RED", "the TR key missing: EN shown in TR (H1-1, H2-1)", [(TRA, '  "activity.kind.LFA_HARVEST": "Laser Verimi",\n', "")]),
    ("C1", "GREEN", "control: a comment in the guard", [("tests/w-hasat-360.test.ts", "const S359 = ", "// control\nconst S359 = ")]),
    ("C2", "GREEN", "control: a comment in the wallet", [(W, "function ActivityRow(", "// control\nfunction ActivityRow(")]),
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
