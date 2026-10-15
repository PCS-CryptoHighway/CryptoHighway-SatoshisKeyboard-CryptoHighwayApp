#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-crowd-325 guards (`tests/w-crowd-325.test.ts` K/S/J/B, `tests/crowd-strike-325.test.ts` C, plus info, web6-tr,
w-rol-322, w-trial-221 I2, w-tr-onay-168 O2) mutation run (Web Blok 325: onay 29 E-2 + KARAR 104 b).
M1 the online count chooses the line again. M2 the card ignores the pending field. M3 any pending field counts.
M4-M6 the presenter jump: does not set / sets in a build / never clears. M7-M14 the role words and the ledger:
TR "alış teklifi" back (override, mirror, transparency), the override self-approved or a draft, rows unlisted.
M15-M17 info-tr-al.ts: onaysiz hidden, either ledger check gone. M18 the EN override drifts from the Server's.
M19 the role guard's breadth: another web TR line says "alış teklifi". M20 a row loses its name (BLOK_325_ROWS).
M21 another row slips into the ledger: the named exception must not swallow it. M22 a TR line of Blok 325 takes ’.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server-180, any worktree of the Server repo; the pins are commit ids).
Usage: python3 karne/web/w-crowd-325/mutasyon.py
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
STAGE, JUMP = "src/screens/onboarding/StrikeStage.tsx", "src/screens/onboarding/jump.ts"
OV, TRI, TRT = "src/content/info/web-overrides.json", "src/i18n/tr/info.json", "src/i18n/tr/transparency.json"
L, SCRIPT, HELP = "src/i18n/tr-onaysiz.json", "scripts/info-tr-al.ts", "tests/helpers/tr-onay.ts"
TESTS = ["tests/w-crowd-325.test.ts", "tests/crowd-strike-325.test.ts", "tests/info.test.ts", "tests/web6-tr.test.ts",
         "tests/w-rol-322.test.ts", "tests/w-trial-221.test.ts", "tests/w-tr-onay-168.test.ts",
         "tests/w-kesme-330.test.ts"]
HOW1_NEW = "Teklif, defterde senin fiyatında bir alış emridir"
HOW1_OLD = "Alış teklifi defterde senin fiyatında bir alış emridir"
LINE = "fieldPending === outcome.strikeId ? t('strike:result.ranking', { h: STRIKE_WINDOW_HOURS }) : t('strike:result.noField', { h: STRIKE_WINDOW_HOURS })"

MUTATIONS = [
    ("M1", "RED", "the online count chooses the line again (C1, S1)", [
        (STAGE, "import { useOnboarding } from './onboarding'\n", "import { useOnboarding } from './onboarding'\nimport { crowdCount } from '../../store/crowd'\n"),
        (STAGE, LINE, "crowdCount() == null ? t('strike:result.noField', { h: STRIKE_WINDOW_HOURS }) : t('strike:result.ranking', { h: STRIKE_WINDOW_HOURS })")]),
    ("M2", "RED", "the card ignores the pending field (C3, S1)", [(STAGE, "fieldPending === outcome.strikeId ? t(", "fieldPending === `${outcome.strikeId}#` ? t(")]),
    ("M3", "RED", "a field pending for any strike counts (C4, S1)", [(STAGE, "fieldPending === outcome.strikeId ? t(", "fieldPending != null ? t(")]),
    ("M4", "RED", "the jump's generator branch sets nothing pending (J1)", [(JUMP, "fieldPending: SIM_CROWD ? result.strikeId : null", "fieldPending: null")]),
    ("M5", "RED", "a build's jump waits for a field (C5)", [(JUMP, "fieldPending: SIM_CROWD ? result.strikeId : null", "fieldPending: result.strikeId")]),
    ("M6", "RED", "the pending field is never cleared (J1)", [(JUMP, "...(s.fieldPending === result.strikeId ? { fieldPending: null } : {})", "...({})")]),
    ("M7", "RED", "override TR how.1 fused again (B2, --check)", [(OV, HOW1_NEW, HOW1_OLD)]),
    ("M8", "RED", "mirror TR how.1 fused again by hand (B1, --check)", [(TRI, HOW1_NEW, HOW1_OLD)]),
    ("M9", "RED", "transparency TR says alış teklifini again (B1)", [(TRT, "şirketin alış emrini", "şirketin alış teklifini")]),
    ("M10", "RED", "the override self-approves (B2, B4)", [(OV, '"durum": "onaysiz"', '"durum": "onayli"')]),
    ("M11", "RED", "the override is a hidden draft (B2, B4)", [(OV, '"durum": "onaysiz"', '"durum": "taslak"')]),
    ("M12", "RED", "how.1 unlisted (B3, B4)", [(L, '    "ch.item.offers.how.1",\n', '')]),
    ("M13", "RED", "today.queue unlisted (B3)", [(L, ',\n  "transparency": [\n    "today.queue"\n  ]', '')]),
    ("M14", "RED", "an unchanged line listed (B3, B4)", [(L, '    "ch.item.offers.how.1",\n', '    "ch.item.offers.how.0",\n    "ch.item.offers.how.1",\n')]),
    ("M15", "RED", "info-tr-al hides onaysiz Turkish (B4, info)", [(SCRIPT, "const shown = ov.tr?.durum === 'onayli' || ov.tr?.durum === 'onaysiz'", "const shown = ov.tr?.durum === 'onayli'")]),
    ("M16", "RED", "info-tr-al skips the unlisted check (B4)", [(SCRIPT, "for (const k of [...unread].sort()) if (!listed.has(k)) problems.push(", "for (const k of [...unread].sort()) if (!listed.has(k) && k === '') problems.push(")]),
    ("M17", "RED", "info-tr-al skips the stale-row check (B4)", [(SCRIPT, "for (const k of [...listed].sort()) if (!unread.has(k)) problems.push(", "for (const k of [...listed].sort()) if (!unread.has(k) && k === '') problems.push(")]),
    ("M18", "RED", "the EN override drifts from the Server (B2, --check)", [(OV, "Design, not in the game yet: offers sent to you on a listing.", "Design, not in the game yet: bids sent to you on a listing.")]),
    ("M19", "RED", "another web TR line fuses the roles (B1 breadth)", [("src/i18n/tr/terminalScreen.json", "yeni fiyat teklifine bak", "yeni alış teklifine bak")]),
    ("M20", "RED", "a Blok 325 row loses its name (B3, 221 I2, 168 O2, 322 R3, 330 K3)", [(HELP, "'info:ch.item.offers.what', 'transparency:today.queue']", "'info:ch.item.offers.what']")]),
    ("M21", "RED", "another row slips into the ledger (221 I2, 168 O2, 322 R3, 330 K3, B3)", [(L, '  "transparency": [\n', '  "wallet": [\n    "offer.connect"\n  ],\n  "transparency": [\n')]),
    ("M22", "RED", "a Blok 325 TR line takes the curly apostrophe (330 K1, B1)", [(TRT, "Oyuncuların 1,00'dan", "Oyuncuların 1,00’dan")]),
    ("C1", "GREEN", "control: a comment in the guard", [("tests/w-crowd-325.test.ts", "const FUSED = ", "// control\nconst FUSED = ")]),
    ("C2", "GREEN", "control: a comment in the jump", [(JUMP, "      void callSim('strikeField', {", "      // control\n      void callSim('strikeField', {")]),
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
