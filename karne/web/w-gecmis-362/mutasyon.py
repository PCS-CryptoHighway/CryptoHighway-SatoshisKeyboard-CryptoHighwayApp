#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-gecmis-362 guards (`tests/w-gecmis-362.test.ts` G1-G6, `tests/canli-dil.test.ts` KARAR 65, plus the empty-ledger
pins w-trial-221 I2, w-tr-onay-168 O2, w-rol-322 R3, w-crowd-325 B3, w-kesme-330 and w-laser-349 O2 that count the named
rows out) mutation run (Web Blok 362: KARAR 115 S2, every money row of the ledger reads its source's name).
M1 a kind not named (reads "Game activity"). M2 an EN label off its source (Highway Pass). M3 a TR label off the screen
word (Canlı Etkinlik -> Live Events). M4 Daily Op's TR loses the KARAR 65 name. M5 the CH streak reads apart from the SK
streak. M6 the quest row says the old singular «Günlük Görev». M7 an A-1 kind names one source (MINIGAME -> Merge Fall).
M8 a label falls back to "Game activity". M9 (since TR read 65) an approved row is back in the ledger. M10 another row leaks into the empty ledger. M11 a row
marked pending. M12 a TR key missing (EN shown in TR). M13 two kinds share one name (MARKET_FILL = TRADE_SETTLEMENT).
M14 a denial word in a label (ADMIN_ADJUSTMENT). M15 a kind named twice in ACTIVITY_KINDS. M16 a Convergence win
reads as profit («kazancı», KARAR 59 m). M17 a nine-SK label off the iOS byte. M18 a TR read 63 §B row back on the old
iOS byte. M19 a nine-SK kind not named. M20 TRADE_SETTLEMENT back to «Trade kapanışı» (KARAR 103 a).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server, any worktree of the Server repo; the pin is a commit id).
Usage: python3 karne/web/w-gecmis-362/mutasyon.py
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
ENV = {**os.environ, "SK_SERVER_DIR": SERVER}  # iOS: SK_IOS_DIR (default ../IOS), ref SK_IOS_GECMIS_REF (default 293dcad6)
W, ENA, TRA, L, P = "src/screens/Wallet.tsx", "src/i18n/en/account.json", "src/i18n/tr/account.json", "src/i18n/tr-onaysiz.json", "src/i18n/tr-pending.json"
G = "tests/w-gecmis-362.test.ts"
TESTS = [G, "tests/canli-dil.test.ts", "tests/w-hasat-360.test.ts", "tests/w-trial-221.test.ts", "tests/w-tr-onay-168.test.ts",
         "tests/w-rol-322.test.ts", "tests/w-crowd-325.test.ts", "tests/w-kesme-330.test.ts", "tests/w-laser-349.test.ts"]

MUTATIONS = [
    ("M1", "RED", "VIP_STIPEND not named: the row reads Game activity (G1, G2-1)", [(W, "  'VIP_STIPEND', ", "  ")]),
    ("M2", "RED", "an EN label off its source: Season reward (G1-1)", [(ENA, '"activity.kind.SEASON_REWARD": "Highway Pass reward"', '"activity.kind.SEASON_REWARD": "Season reward"')]),
    ("M3", "RED", "a TR label off the screen word: Live Events (G1-2)", [(TRA, '"activity.kind.EVENT_REWARD": "Canlı Etkinlikler ödülü"', '"activity.kind.EVENT_REWARD": "Live Events ödülü"')]),
    ("M4", "RED", "Daily Op TR loses the KARAR 65 name (G1-2, G3-1, canli-dil)", [(TRA, '"activity.kind.DAILY_CHALLENGE_REWARD": "Günlük Operasyon ödülü"', '"activity.kind.DAILY_CHALLENGE_REWARD": "Günlük Meydan Okuma ödülü"')]),
    ("M5", "RED", "the CH streak reads apart from the SK streak (G1-1, G2-3, G3-2)", [(ENA, '"activity.kind.STREAK_DAILY_REWARD": "Daily Streak reward"', '"activity.kind.STREAK_DAILY_REWARD": "Streak reward"')]),
    ("M6", "RED", "the quest row says the old singular «Günlük Görev» (G1-2, G3-3, canli-dil)", [(TRA, '"activity.kind.QUEST_REWARD": "Günlük Görevler ödülü"', '"activity.kind.QUEST_REWARD": "Günlük Görev ödülü"')]),
    ("M7", "RED", "an A-1 kind names one source: Merge Fall (G1-1, G5-2)", [(ENA, '"activity.kind.MINIGAME_REWARD": "Game reward"', '"activity.kind.MINIGAME_REWARD": "Merge Fall reward"')]),
    ("M8", "RED", "a label falls back to Game activity (G1-1, G2-2)", [(ENA, '"activity.kind.ORDER_REWARD": "Convergence win"', '"activity.kind.ORDER_REWARD": "Game activity"')]),
    ("M9", "RED", "read 65: an approved row is back in the ledger (G4-1, 221, 168, 322, 325, 330, 349)", [(L, "{}\n", '{\n  "account": [\n    "activity.kind.IAP_GRANT"\n  ]\n}\n')]),
    ("M10", "RED", "another row leaks into the empty ledger (221, 168, 322, 325, 330, 349)", [(L, "{}\n", '{\n  "account": [\n    "activity.kind.SK_GIFT_SEND"\n  ]\n}\n')]),
    ("M11", "RED", "a row marked pending (G4-1)", [(P, '{\n  "account": [\n', '{\n  "account": [\n    "activity.kind.AD_REWARD",\n')]),
    ("M12", "RED", "a TR key missing: EN shown in TR (G1-2)", [(TRA, '  "activity.kind.DAILY_RETURN_REWARD": "Günlük Dönüş ödülü",\n', "")]),
    ("M13", "RED", "two kinds share one name (G2-3)", [(ENA, '"activity.kind.TRADE_SETTLEMENT": "Trade settlement"', '"activity.kind.TRADE_SETTLEMENT": "Market fill"')]),
    ("M14", "RED", "a denial word in a label (G6-1)", [(TRA, '"activity.kind.ADMIN_ADJUSTMENT": "Bakiye düzeltmesi"', '"activity.kind.ADMIN_ADJUSTMENT": "Sahte bakiye düzeltmesi"')]),
    ("M15", "RED", "a kind named twice in ACTIVITY_KINDS (G2-1)", [(W, "'ADMIN_ADJUSTMENT',\n] as const", "'ADMIN_ADJUSTMENT', 'IAP_GRANT',\n] as const")]),
    ("M16", "RED", "a Convergence win reads as profit, «kazancı» (G1-2, G3-4)", [(TRA, '"activity.kind.ORDER_REWARD": "Convergence galibiyeti"', '"activity.kind.ORDER_REWARD": "Convergence kazancı"')]),
    ("M17", "RED", "a nine-SK label off the iOS byte: Vault buy (G1-1, G7-2)", [(ENA, '"activity.kind.SK_COIN_KASA_BUY": "Live price desk buy"', '"activity.kind.SK_COIN_KASA_BUY": "Vault buy"')]),
    ("M18", "RED", "a §B row back on the old iOS byte: Royale kozmetiği (G1-2, G7-2)", [(TRA, '"activity.kind.SK_M4_COSMETIC": "Kozmetik ödülü"', '"activity.kind.SK_M4_COSMETIC": "Royale kozmetiği"')]),
    ("M19", "RED", "a nine-SK kind not named: reads Game activity (G1, G2-1, G5-3, G7-1)", [(W, "'SK_TRAIN_REWARD', ", "")]),
    ("M20", "RED", "TRADE_SETTLEMENT TR back to «Trade kapanışı» (G1-2, G7-2)", [(TRA, '"activity.kind.TRADE_SETTLEMENT": "İşlem kapanışı"', '"activity.kind.TRADE_SETTLEMENT": "Trade kapanışı"')]),
    ("C1", "GREEN", "control: a comment in the guard", [(G, "const S361 = ", "// control\nconst S361 = ")]),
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
