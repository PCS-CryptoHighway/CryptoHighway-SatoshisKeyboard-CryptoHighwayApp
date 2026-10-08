#!/usr/bin/env python3
"""W-87-ayna guards (`tests/w-87-ayna.test.ts` + api-contract + w-tahta-odul + w-odul-kalan + i18n parity) mutation run.
M1 drops `legend-lost` from a web close-reason list (manipulation, terminal). M2 changes a closed-row word (EN case,
TR dotted İ, the helper's key, the screen's own ternary back, the terminal history word). M3 undoes the throne loss
close (gone, or called a trial's end). M4 loses the board row's `reward` (parser, view, screen back to the local table,
a malformed reward accepted). M5 puts the local cutoff lane label back to LFA.
Controls (a comment in the helper, another EN wording of the web's own legend-lost toast) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-birlesim-8 @ 881e7bd9, Server Blok 95).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-87-ayna/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-birlesim-8"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "881e7bd9")}
MA = "src/api/manip.ts"
TA = "src/api/terminal.ts"
SK = "src/api/sk.ts"
CR = "src/store/crowd.ts"
ST = "src/store/store.ts"
CU = "src/store/cutoff.ts"
HL = "src/screens/manipCloseText.ts"
MS = "src/screens/Manipulation.tsx"
LB = "src/screens/Leaderboards.tsx"
EMAN = "src/i18n/en/manipulation.json"
TMAN = "src/i18n/tr/manipulation.json"
TT = "src/i18n/tr/terminal.json"
TESTS = ["tests/w-87-ayna.test.ts", "tests/api-contract.test.ts", "tests/w-tahta-odul.test.ts", "tests/w-odul-kalan.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "manip parser forgets legend-lost", [
        (MA, "['manual', 'liquidation', 'trial-ended', 'legend-lost'] as const", "['manual', 'liquidation', 'trial-ended'] as const"),
    ]),
    ("M1b", "RED", "terminal trade parser forgets legend-lost", [
        (TA, "'trial-ended', 'legend-lost', 'strike-timer'] as const", "'trial-ended', 'strike-timer'] as const"),
    ]),
    ("M2a", "RED", "EN closed-row word not upper case", [
        (EMAN, '"positions.keyboardLost": "KEYBOARD LOST"', '"positions.keyboardLost": "Keyboard lost"'),
    ]),
    ("M2b", "RED", "TR closed-row word upper-cased without the locale", [
        (TMAN, '"positions.keyboardLost": "KLAVYE KAYBEDİLDİ"', '"positions.keyboardLost": "KLAVYE KAYBEDILDI"'),
    ]),
    ("M2c", "RED", "helper calls legend-lost a trial's end", [
        (HL, "'legend-lost': 'manipulation:positions.keyboardLost'", "'legend-lost': 'manipulation:positions.trialEnded'"),
    ]),
    ("M2d", "RED", "screen back to its own ternary", [
        (MS, "{manipCloseLabel(c.reason)} ·", "{c.reason === 'liquidation' ? t('positions.liquidated') : c.reason === 'trial-ended' ? t('positions.trialEnded') : manipCloseLabel(c.reason)} ·"),
    ]),
    ("M2e", "RED", "TR terminal history word differs from sebep.legendLost", [
        (TT, '"history.reason.legend-lost": "klavye kaybedildi"', '"history.reason.legend-lost": "klavye kaybı"'),
    ]),
    ("M2f", "RED", "TR closed-row trial word drifts from m3", [
        (TMAN, '"positions.trialEnded": "DENEME BİTTİ"', '"positions.trialEnded": "DENEME SONA ERDİ"'),
    ]),
    ("M3a", "RED", "throne loss leaves the manip positions open", [
        (ST, "        if (kb) for (const p of s.manip.positions.filter((x) => x.keyboardId === kb.id)) get().closeManip(p.id, now, 'legend-lost')\n", ""),
    ]),
    ("M3b", "RED", "throne loss closes them as a trial's end", [
        (ST, "get().closeManip(p.id, now, 'legend-lost')", "get().closeManip(p.id, now, 'trial-ended')"),
    ]),
    ("M4a", "RED", "parser drops the row's reward", [
        (SK, "const reward = r?.reward === undefined ? null : parseBoardReward(r.reward)", "const reward = r?.reward === undefined ? null : (parseBoardReward(r.reward) && null)"),
    ]),
    ("M4b", "RED", "a malformed reward accepted as none", [
        (SK, "const reward = r?.reward === undefined ? null : parseBoardReward(r.reward)", "const reward = r?.reward === undefined ? null : (parseBoardReward(r.reward) ?? null)"),
    ]),
    ("M4c", "RED", "the view loses the reward", [
        (CR, "you: r.you, reward: r.reward })", "you: r.you, reward: null })"),
    ]),
    ("M4d", "RED", "Leaderboards back to the local table", [
        (LB, "import { keysPool } from '../store/boardRewards'", "import { keysPool, rankReward } from '../store/boardRewards'"),
        (LB, "(r.reward ? boardRewardText(r.reward) : '')", "boardRewardText(rankReward('play', r.rank))"),
    ]),
    ("M5a", "RED", "local cutoff lane label back to LFA", [
        (CU, "label: 'Play · LFK'", "label: 'Play · LFA'"),
    ]),
    ("C1", "GREEN", "control: a comment in the helper", [
        (HL, "// `no-market` is the web's own", "// (control) `no-market` is the web's own"),
    ]),
    ("C2", "GREEN", "control: another EN wording of the web's own legend-lost toast", [
        (EMAN, "Keyboard lost, position closed · {{instrument}} {{side}}", "Keyboard lost; position closed · {{instrument}} {{side}}"),
    ]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True).returncode == 0


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        files = sorted({f for f, _, _ in edits})
        texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in files}
        new = dict(texts)
        applied = True
        for f, old, rep in edits:
            if new[f].count(old) != 1:
                applied = False; break
            new[f] = new[f].replace(old, rep)
        if not applied:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); continue
        baks = {}
        try:
            for f in files:
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(new[f], encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
