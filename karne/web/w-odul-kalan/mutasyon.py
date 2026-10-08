#!/usr/bin/env python3
"""W-odul-kalan guards (`tests/w-tahta-odul.test.ts` O4, `tests/w-odul-kalan.test.ts` + parity) mutation run.
Part 1 mutations take the gold out of a Fun reward or a cutoff sum, or let a rank pay other than the Server. Part 2 puts
sk-core's English cosmetic words back on the Turkish page, or a second kind word, or a catalog that is not the Server's.
Part 3 makes the presenter's local cutoff record or its rules drift from the Server's kesim.rules.
The guards must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-odul-kalan/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BR = "src/store/boardRewards.ts"
BT = "src/screens/boardRewardText.ts"
LB = "src/screens/Leaderboards.tsx"
AR = "src/screens/Arcade.tsx"
PR = "src/screens/Profile.tsx"
INFO = "src/content/info/live/account.ts"
CT = "src/screens/cosmeticText.ts"
INV = "src/screens/Inventory.tsx"
PK = "src/screens/Packs.tsx"
TCOM = "src/i18n/tr/common.json"
COS = "packages/sk-core/src/rules/cosmetics.ts"
CU = "src/store/cutoff.ts"
CMP = "packages/sk-core/src/rules/competition.ts"
RW = "packages/sk-core/src/rules/rewards.ts"
LG = "packages/sk-core/src/rules/legend.ts"
TESTS = ["tests/w-tahta-odul.test.ts", "tests/w-odul-kalan.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("G1", "RED", "Fun rank pays no gold (the old H2O-only column)", [
        (BR, "gold: cents(laneReward(rank, r.goldPool)) }", "gold: 0 }"),
    ]),
    ("G2", "RED", "Fun gold read off the H2O pool", [
        (BR, "gold: cents(laneReward(rank, r.goldPool)) }", "gold: cents(laneReward(rank, r.h2oPool)) }"),
    ]),
    ("G3", "RED", "Fun amounts not rounded to cents like the Server", [
        (BR, "const cents = (n: number) => Math.round(n * 100) / 100", "const cents = (n: number) => Math.round(n * 10) / 10"),
    ]),
    ("G4", "RED", "drawn line drops the gold", [
        (BT, "return t('common:reward.h2oGold', { h2o: fmtAmount(r.h2o, currentLang(), 2), gold: fmtAmount(r.gold, currentLang(), 2) })",
             "return `${fmtAmount(r.h2o, currentLang(), 1)} H2O`"),
    ]),
    ("G5", "RED", "Arcade stacked lines drop the gold", [
        (BT, ", t('common:reward.gold', { n: fmtAmount(r.gold, currentLang(), 2) })]", "]"),
    ]),
    ("G6", "RED", "Leaderboards formats H2O alone again", [
        (LB, "  return id ? boardRewardText(rankReward(id, rank)) : ''", "  return id ? `${rankReward(id, rank).h2o} H2O` : ''"),
    ]),
    ("G7", "RED", "Profile sums no gold", [
        (PR, "  const goldEarned = cutoffs.reduce((n, c) => n + c.goldPaid, 0)", "  const goldEarned = 0"),
    ]),
    ("G8", "RED", "wallet info skips a gold-paying record", [
        (INFO, "r.totalKeyUnits > 0 || r.h2o > 0 || r.goldPaid > 0)", "r.totalKeyUnits > 0 || r.h2o > 0)"),
    ]),
    ("I1", "RED", "kind word from sk-core's English KIND_LABEL", [
        (CT, "import { COSMETIC_BY_ID, type CosmeticKind } from '@ch/sk-core/rules/cosmetics'", "import { COSMETIC_BY_ID, KIND_LABEL, type CosmeticKind } from '@ch/sk-core/rules/cosmetics'"),
        (CT, "t(`common:cosmetic.kind.${kind}`)", "KIND_LABEL[kind]"),
    ]),
    ("I2", "RED", "cosmetic line from sk-core's English blurb", [
        (CT, "(COSMETIC_BY_ID[id] ? t(`common:cosmetic.blurb.${id}`) : undefined)", "COSMETIC_BY_ID[id]?.blurb"),
    ]),
    ("I3", "RED", "Packs draws KIND_LABEL directly again", [
        (PK, "import { cosmeticBlurb, cosmeticKindLabel } from './cosmeticText'", "import { cosmeticBlurb } from './cosmeticText'\nimport { KIND_LABEL } from '@ch/sk-core/rules/cosmetics'"),
        (PK, "{cosmeticKindLabel(cosmetic.kind)}", "{KIND_LABEL[cosmetic.kind]}"),
    ]),
    ("I4", "RED", "a second Turkish word for the badge kind", [
        (TCOM, '"cosmetic.kind.badge": "Rozet",', '"cosmetic.kind.badge": "Nişan",'),
    ]),
    ("I5", "RED", "a TR cosmetic line left in English", [
        (TCOM, '"cosmetic.blurb.frame-merkle": "Her dal sana çıkar.",', '"cosmetic.blurb.frame-merkle": "Every branch leads back to you.",'),
    ]),
    ("I6", "RED", "web catalog says Forge again (Server: Anvil Iron)", [
        (COS, "name: 'Anvil Iron'", "name: 'Forge Iron'"),
    ]),
    ("I7", "RED", "web catalog line drifts from the Server's", [
        (COS, "blurb: 'Hammered at the anvil.'", "blurb: 'Hammered at the forge.'"),
    ]),
    ("I8", "RED", "Inventory card line cut again", [
        (INV, '<span className="block w-full text-[10px] leading-tight text-amber-dim">', '<span className="block w-full truncate text-[10px] text-amber-dim">'),
    ]),
    ("C1", "RED", "local cutoff labels LFK (Server: LFA)", [
        (CU, "label: 'Play · LFA'", "label: 'Play · LFK'"),
    ]),
    ("C2", "RED", "local cutoff H2O total not rounded", [
        (CU, "  const h2o = Math.round(lines.reduce((n, l) => n + l.h2o, 0) * 100) / 100", "  const h2o = lines.reduce((n, l) => n + l.h2o, 0)"),
    ]),
    ("C3", "RED", "local cutoff rent charged when the first KEYS was paid", [
        (CU, "const rentKey = !a.firstKeysPaid && grossKey > 0", "const rentKey = grossKey > 0"),
    ]),
    ("C4", "RED", "local cutoff shield off the gross, not after rent", [
        (CU, "protectionFor(afterRent)", "protectionFor(grossKey)"),
    ]),
    ("C5", "RED", "local cutoff digest input drifts", [
        (CU, "sha256Hex(`${a.id}:${totalKey}:${h2o}:${gold}`)", "sha256Hex(`${a.id}:${totalKey}:${gold}:${h2o}`)"),
    ]),
    ("C6", "RED", "local cutoff drops the weekly account lane", [
        (CU, "    lane('weeklyAccount', 'Weekly · account %', a.weekly.account)\n", ""),
    ]),
    ("C7", "RED", "the week closes on Sunday", [
        (CMP, "new Date(cutoffAt).getUTCDay() === 1", "new Date(cutoffAt).getUTCDay() === 0"),
    ]),
    ("C8", "RED", "token account rent drifts", [
        (RW, "export const TOKEN_ACCOUNT_RENT_SOL = 0.00203928", "export const TOKEN_ACCOUNT_RENT_SOL = 0.002"),
    ]),
    ("C9", "RED", "keeper shield drifts", [
        (LG, "export const PROTECTION_KEY = 100_000_000", "export const PROTECTION_KEY = 90_000_000"),
    ]),
    ("K1", "GREEN", "control: comment wording in boardRewardText", [
        (BT, "// A board rank's reward as one line", "// A board rank's reward, as one line"),
    ]),
    ("K2", "GREEN", "control: Leaderboards cell width", [
        (LB, '<span className="hidden w-44 shrink-0 whitespace-nowrap text-right text-amber sm:inline">{r.reward}</span>', '<span className="hidden w-48 shrink-0 whitespace-nowrap text-right text-amber sm:inline">{r.reward}</span>'),
    ]),
]

def tests():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", *TESTS], cwd=ROOT, capture_output=True, text=True)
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
