#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-laser-349 guards (`tests/w-laser-349.test.ts` K/P/V/F/R/C/N/S, plus the empty-ledger pins w-kesme-330, w-rol-322,
w-tr-onay-168, w-trial-221 I2, w-crowd-325 B3 and web7-sanal-dolar) mutation run (Web Blok 349: KARAR 112 D-3, the
Laser Yield card on the wallet page).
M1-M2 the parsers fill in: a non-digit amount, a missing canClaim. M3-M6 the states: OFFLINE draws a number, capped
ignored, the wall dropped, claimed:false ignored. M7-M10 the flow: a paid claim does not read the wallet, 403 not the
link path, a second CLAIM posted, another session sees the last player. M11 the rate line drops the cap. M12 a Server
constant written in the card. M13 a TR word off the iOS canon. M14 an EN line takes the curly apostrophe. M15 an approved
Laser row back in the ledger. M16 the card on the /lfk page too. M17 the wall says its own words, not KARAR 36 one text.
M18 the claim goes without the token. M19 the preview path wrong. M20 a TR row outside the named rows in the ledger. M21-M23 D-2: the
wallet label back to VIRTUAL DOLLARS / SANAL DOLAR, its approved TR row back in the ledger (TR read 57). M24-M26 D-2 EK:
a TR value writes VIRTUAL again (eyebrow, forge recipe), an approved row back. M27-M31 KARAR 114: REFLEX/REFLEKS back,
the named ⓘ mirror exception stale, an approved lfk row back, LASER takes a TR suffix. (TR read 57 emptied the ledger:
the ledger mutations (M15/M20/M23/M26/M30/M35/M36/M44/M47) add to the ledger as it stands.) M32-M38 TR read 57 §B-2: an items.empty / grade.reflex /
nextReflexRoll line says reflex/refleks again, a §B-2 TR row not listed, another row leaks beside them, LASER takes a TR
suffix, the named description (agent glossary) goes stale. M42-M47 TR read 58 §B-3: a HUD drop-roll line says «zar» again,
a §B-3 row not listed, «zar» in another drop-roll line, the named forge dice exception stale, another row leaks.
M48-M50 TR read 59 D-1: the shelf sentence back to the web order, (read 60) its approved row back in the ledger, the
web head lost. M39-M41 TR read 57 §D D-2 (tests/w-cift-anahtar.test.ts): the
dead «VIRTUAL $» first definition of tr/appbar badge.virtual back, a same-value duplicate key in another catalog, the TR
badge value changes.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server, any worktree of the Server repo; the pins are commit ids).
Usage: python3 karne/web/w-laser-349/mutasyon.py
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
API, STORE, CARD = "src/api/tycoon.ts", "src/store/sunucu/tycoon.ts", "src/components/wallet/LaserYieldCard.tsx"
ENA, TRA, L = "src/i18n/en/account.json", "src/i18n/tr/account.json", "src/i18n/tr-onaysiz.json"
TESTS = ["tests/w-laser-349.test.ts", "tests/w-kesme-330.test.ts", "tests/w-rol-322.test.ts", "tests/w-tr-onay-168.test.ts",
         "tests/w-trial-221.test.ts", "tests/w-crowd-325.test.ts", "tests/web7-sanal-dolar.test.ts", "tests/w-cift-anahtar.test.ts"]

import json as _json


def _ledger(add=(), drop=()):
    """(L, current text, new text): rows added to / dropped from the ledger as it stands, so a ledger mutation follows
    whatever the later readings left listed (TR reads 57-59 emptied it; onay 59 D-1 lists one row)."""
    cur = (ROOT / L).read_text(encoding="utf-8")
    d = _json.loads(cur)
    for ns, k in add: d.setdefault(ns, []).append(k)
    for ns, k in drop: d[ns] = [x for x in d.get(ns, []) if x != k]; d = {n: ks for n, ks in d.items() if ks}
    new = (_json.dumps(d, ensure_ascii=False, indent=2) + "\n") if d else "{}\n"
    return (L, cur, new)


MUTATIONS = [
    ("M1", "RED", "a non-digit amount reads (P1)", [(API, "if (!isP1x(pendingAmount) || !isNumber(offlineHours)", "if (!isString(pendingAmount) || !isNumber(offlineHours)")]),
    ("M2", "RED", "a missing canClaim reads as true (P1)", [(API, "if (!isBool(canClaim) || !isP1x(ratePerHour)", "if ((canClaim != null && !isBool(canClaim)) || !isP1x(ratePerHour)"),
                                                     (API, "calculatedAt, canClaim, ratePerHour, maxHours }\n})", "calculatedAt, canClaim: (canClaim ?? true) as boolean, ratePerHour, maxHours }\n})")]),
    ("M3", "RED", "OFFLINE draws a number (V2, R3)", [(STORE, "if (preview.data === null) return { asking: false, offline: true, ...empty }", "if (preview.data === null) return { asking: false, offline: true, ...empty, pendingP1x: '0' }")]),
    ("M4", "RED", "capped is ignored (V3, R5)", [(STORE, "p.capped ? { kind: 'capped', hours: p.maxHours } : ", "")]),
    ("M5", "RED", "the wall is dropped: CLAIM drawn for canClaim:false (V3, R6)", [(STORE, "const button = !p.canClaim ? 'wall' : waiting", "const button = waiting")]),
    ("M6", "RED", "claimed:false is ignored (V3)", [(STORE, "last && !last.claimed ? { kind: 'none' } : ", "")]),
    ("M7", "RED", "a paid claim does not read the wallet (F2)", [(STORE, "...(r.data.claimed ? [refresh('wallet')] : [])", "...([] as Promise<void>[])")]),
    ("M8", "RED", "403 ACCOUNT_LINK_REQUIRED is not the link path (F4)", [(STORE, "if (needsAccountLink(r)) return { kind: 'link' }", "if (needsAccountLink(r) && r.ok) return { kind: 'link' }")]),
    ("M9", "RED", "a second CLAIM is posted (F5)", [(STORE, "if (useLaser.getState().busy) return { kind: 'busy' }", "if (useLaser.getState().busy && !uid) return { kind: 'busy' }")]),
    ("M10", "RED", "another session sees the last player (F6)", [(STORE, "subscribeSession(() => useLaser.setState({ preview: undefined, last: null, busy: false }, true))", "subscribeSession(() => undefined)")]),
    ("M11", "RED", "the rate line drops the cap (R1, R2)", [(CARD, "{` · ${hours(v.maxHours, 0)}`}", "{''}")]),
    ("M12", "RED", "a Server constant written in the card (N1)", [(CARD, "hours(v.maxHours, 0)", "hours(12, 0)")]),
    ("M13", "RED", "a TR word off the iOS canon (C1, C6, R2)", [(TRA, '"lfa.laser.claim": "LASER VERİMİNİ TOPLA"', '"lfa.laser.claim": "LASER VERİMİNİ AL"')]),
    ("M14", "RED", "an EN line takes the curly apostrophe (C1, C2, 330 K1)", [(ENA, '"lfa.laser.status.none": "Nothing waiting. The laser fills while you are gone."', '"lfa.laser.status.none": "Nothing waiting. The laser fills while you\u2019re gone."')]),
    ("M15", "RED", "an approved Laser row is back in the ledger (C3, 330, 322 R3, 168 O2, 221 I2, 325 B3, O2)", [_ledger(add=[("account", "lfa.laser.claim")])]),
    ("M16", "RED", "the card on the /lfk page too (S1)", [("src/screens/Lfa.tsx", "import { currentLang } from '../i18n/lang'\n", "import { currentLang } from '../i18n/lang'\nimport { LaserYieldCard } from '../components/wallet/LaserYieldCard'\nvoid LaserYieldCard\n")]),
    ("M17", "RED", "the wall says its own words (C5, R6)", [(CARD, "{t('terminal:hata.hesapBagla')}", "{t('server.accountRequired')}")]),
    ("M18", "RED", "the claim goes without the token (F2)", [(API, "apiRequest('/v3/tycoon/overload', parseTycoonClaim, { auth: true, method: 'POST' })", "apiRequest('/v3/tycoon/overload', parseTycoonClaim, { method: 'POST' })")]),
    ("M19", "RED", "the preview path is wrong (F1, F2)", [(API, "apiGet('/v3/tycoon/overload/preview'", "apiGet('/v3/tycoon/preview'")]),
    ("M20", "RED", "another row leaks into the ledger (O2, 330, 322 R3, 168 O2, 221 I2, 325 B3)", [_ledger(add=[("liveForge", "recipe.gold")])]),
    ("M21", "RED", "D-2: the EN wallet label says VIRTUAL DOLLARS again (D1, D3, 330 K3)", [(ENA, '"game.usd": "VIRTUAL $"', '"game.usd": "VIRTUAL DOLLARS"')]),
    ("M22", "RED", "D-2: the TR wallet label says SANAL DOLAR again (D1, D3, 330 K3)", [(TRA, '"game.usd": "SANAL $"', '"game.usd": "SANAL DOLAR"')]),
    ("M23", "RED", "D-2: the approved TR label is back in the ledger (D2, O2)", [_ledger(add=[("account", "game.usd")])]),
    ("M24", "RED", "D-2 EK: the TR wallet eyebrow writes the EN term again (D5, 330 K3)", [(TRA, '"wallet.eyebrow": "CÜZDAN · SANAL $"', '"wallet.eyebrow": "CÜZDAN · VIRTUAL $"')]),
    ("M25", "RED", "D-2 EK: the TR forge recipe line writes the EN term again (D5, 330 K3)", [("src/i18n/tr/liveForge.json", '"recipe.usd": "Sanal $"', '"recipe.usd": "Virtual $"')]),
    ("M26", "RED", "D-2 EK: the approved forge recipe row is back in the ledger (D2, O2)", [_ledger(add=[("liveForge", "recipe.usd")])]),
    ("M27", "RED", "KARAR 114: the TR tab says REFLEKS again (L1, L2, 330 K3)", [("src/i18n/tr/lfk.json", '"tab.reflex": "LASER"', '"tab.reflex": "REFLEKS"')]),
    ("M28", "RED", "KARAR 114: the EN banner says REFLEX RUNS again (L1, L2)", [("src/i18n/en/lfk.json", '"focus.banner.reflexOnly": "{{item}} WORKS IN LASER RUNS"', '"focus.banner.reflexOnly": "{{item}} WORKS IN REFLEX RUNS"')]),
    ("M29", "RED", "KARAR 114: the named mirror exception goes stale (Server 352 mirrored, list not emptied) (L2)", [("src/i18n/en/info.json", '"lfa.reflex.title": "Reflex run"', '"lfa.reflex.title": "LASER run"')]),
    ("M30", "RED", "KARAR 114: an approved lfk row is back in the ledger (L3, O2)", [_ledger(add=[("lfk", "runs.reflex")])]),
    ("M31", "RED", "KARAR 114: TR gives LASER a suffix (L1)", [("src/i18n/tr/lfk.json", '"runs.reflex": "LASER · kombo {{combo}}"', '"runs.reflex": "LASER\'ın kombosu {{combo}}"')]),
    ("M32", "RED", "§B-2: the TR shelf line says «ilk refleks atışın» again (B1, B2, 330 K3)", [("src/i18n/tr/lfk.json", "ilk LASER atışın kesin eşyadır.", "ilk refleks atışın kesin eşyadır.")]),
    ("M33", "RED", "§B-2: the EN grade line says reflex run again (B1, B2, 330 K3)", [("src/i18n/en/livePlay.json", '"grade.reflex": "{{grade}} · LASER run"', '"grade.reflex": "{{grade}} · reflex run"')]),
    ("M34", "RED", "§B-2: the TR drop line says «sonraki refleks zarı» again (B1, B2, 330 K3)", [("src/i18n/tr/livePlay.json", '"drops.nextReflexRoll": "sonraki LASER atışı"', '"drops.nextReflexRoll": "sonraki refleks zarı"')]),
    ("M34b", "RED", "read 58 §B-2: the TR drop line says «zar» again (B1)", [("src/i18n/tr/livePlay.json", '"drops.nextReflexRoll": "sonraki LASER atışı"', '"drops.nextReflexRoll": "sonraki LASER zarı"')]),
    ("M35", "RED", "read 59: the approved nextReflexRoll row is back in the ledger (B3, O2)", [_ledger(add=[("livePlay", "drops.nextReflexRoll")])]),
    ("M36", "RED", "read 58: an approved grade.reflex row is back in the ledger (B3, O2, 330, 322 R3, 168 O2, 221 I2, 325 B3)", [_ledger(add=[("livePlay", "grade.reflex")])]),
    ("M37", "RED", "§B-2: TR gives LASER a suffix (B1)", [("src/i18n/tr/livePlay.json", '"grade.reflex": "{{grade}} · LASER koşusu"', '"grade.reflex": "{{grade}} · LASER\'ın koşusu"')]),
    ("M38", "RED", "§B-2: the named description exception goes stale (B2)", [("src/i18n/en/agent.json", "for your reflexes", "for your hands")]),
    ("M39", "RED", "D-2: the dead first definition of badge.virtual is back (A1, A2, 330 K3)", [("src/i18n/tr/appbar.json", '  "nav.aria": "Ana",\n', '  "nav.aria": "Ana",\n  "badge.virtual": "VIRTUAL $",\n')]),
    ("M40", "RED", "D-2: a same-value duplicate key in another catalog (A1)", [("src/i18n/en/lfk.json", '  "tab.reflex": "LASER",\n', '  "tab.reflex": "LASER",\n  "tab.reflex": "LASER",\n')]),
    ("M41", "RED", "D-2: the TR badge value changes (A2)", [("src/i18n/tr/appbar.json", '"badge.virtual": "CANLI VERİ · SANAL $"', '"badge.virtual": "CANLI VERİ · VIRTUAL $"')]),
    ("M42", "RED", "read 58 §B-3: the TR HUD label says «DÜŞÜŞ ZARI» again (Z1, Z2, 330 K3)", [("src/i18n/tr/lfk.json", '"reflex.nextRoll": "SIRADAKİ DÜŞÜŞ ATIŞI"', '"reflex.nextRoll": "SIRADAKİ DÜŞÜŞ ZARI"')]),
    ("M43", "RED", "read 58 §B-3: the TR HUD done line says «zarın» again (Z1, Z2, 330 K3)", [("src/i18n/tr/lfk.json", '"reflex.rollsDone": "4 atışın hepsi yapıldı"', '"reflex.rollsDone": "4 zarın hepsi atıldı"')]),
    ("M44", "RED", "read 59: an approved HUD row is back in the ledger (Z3, O2)", [_ledger(add=[("lfk", "reflex.nextRoll")])]),
    ("M45", "RED", "read 58 §B-3: «zar» in another drop-roll line (Z2)", [("src/i18n/tr/lfk.json", '"base.sigil.describe": "Sonraki düşüş atışının', '"base.sigil.describe": "Sonraki düşüş zarının')]),
    ("M46", "RED", "read 58 §B-3: the named forge dice exception goes stale (Z2)", [("src/i18n/tr/forge.json", '"fairness.title": "DOĞRULANABİLİR ZAR"', '"fairness.title": "DOĞRULANABİLİR ATIŞ"')]),
    ("M47", "RED", "another lfk row leaks into the ledger (O2, 330, 322 R3, 168 O2, 221 I2, 325 B3)", [_ledger(add=[("lfk", "reflex.nextRollValue")])]),
    ("M48", "RED", "read 59 D-1: the TR shelf sentence goes back to the web word order (B1, D1i)", [("src/i18n/tr/lfk.json", "kombosu ilk kez 10, 20, 30 ve 40'a ulaştığında", "kombosu 10, 20, 30 ve 40'a ilk ulaştığında")]),
    ("M49", "RED", "read 60: the approved items.empty row is back in the ledger (D1i-3, O2, 330, 322 R3, 168 O2, 221 I2, 325 B3)", [_ledger(add=[("lfk", "items.empty")])]),
    ("M50", "RED", "read 59 D-1: the web head is lost (B1, D1i)", [("src/i18n/tr/lfk.json", '"items.empty": "Henüz eşya yok. Kombo kur:', '"items.empty": "Kombo kur:')]),
    ("C1", "GREEN", "control: a comment in the guard", [("tests/w-laser-349.test.ts", "const PREVIEW_PATH = ", "// control\nconst PREVIEW_PATH = ")]),
    ("C2", "GREEN", "control: a comment in the card", [(CARD, "  const open = v.button === 'open' && !busy", "  // control\n  const open = v.button === 'open' && !busy")]),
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
