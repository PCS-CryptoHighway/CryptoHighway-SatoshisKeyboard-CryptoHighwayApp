#!/usr/bin/env python3
"""W-tr-lfk-odul guards (`tests/w-tr-lfk-odul.test.ts`, `tests/w-tahta-odul.test.ts` + neighbours) mutation run.
Part 1 mutations put an English line back on the Turkish LFK page (a pending key, sk-core's English item text, a
server item's English label, the rarity table) or a Turkish word that is not the iOS / Server one. Part 2 mutations
make the web's board rewards drift from the Server's (a pool, a lane, the curve, a screen's own pool).
The guards must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-tr-lfk-odul/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TX = "src/screens/lfa/lfaText.ts"
SL = "src/screens/lfa/ServerLfk.tsx"
PK = "src/screens/Packs.tsx"
TLFK = "src/i18n/tr/lfk.json"
TM4 = "src/i18n/tr/m4.json"
TCOM = "src/i18n/tr/common.json"
PEN = "src/i18n/tr-pending.json"
BR = "src/store/boardRewards.ts"
LB = "src/screens/Leaderboards.tsx"
AR = "src/screens/Arcade.tsx"
RW = "packages/sk-core/src/rules/rewards.ts"
DP = "packages/sk-core/src/config/demo-params.ts"
TESTS = ["tests/w-tr-lfk-odul.test.ts", "tests/w-tahta-odul.test.ts", "tests/w-tr-ayna.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "TR m4 source.local back to the English line", [
        (TM4, '"source.local": "Bu sayfada henüz oyun hesabı yok: bu koşu yalnız bu tarayıcıda sayılır ve hiçbir tabloya ulaşmaz.",',
              '"source.local": "No game account on this page yet: this run counts in this browser only and reaches no board.",'),
    ]),
    ("M2", "RED", "focus.stakeLabel pending again (falls back to English)", [
        (TLFK, '  "focus.stakeLabel": "Bakiyenden yatırılan",\n', ''),
        (PEN, '  "lfk": [],', '  "lfk": [\n    "focus.stakeLabel"\n  ],'),
    ]),
    ("M3", "RED", "passive label from sk-core's English table", [
        (TX, "(isBase(baseId) ? t(`lfk:base.${baseId}.passive`) : fallback)", "(isBase(baseId) ? LFA_BASE_BY_ID[baseId as keyof typeof LFA_BASE_BY_ID].passive.label : fallback)"),
    ]),
    ("M4", "RED", "affix label from sk-core's English table", [
        (TX, "(isAffix(affix) ? t(`lfk:affix.${affix}`) : fallback)", "(isAffix(affix) ? LFA_AFFIXES[affix as keyof typeof LFA_AFFIXES].label : fallback)"),
    ]),
    ("M5", "RED", "power sentence from sk-core's English table", [
        (TX, "(isBase(baseId) ? t(`lfk:base.${baseId}.describe`) : '')", "(isBase(baseId) ? LFA_BASE_BY_ID[baseId as keyof typeof LFA_BASE_BY_ID].active.describe : '')"),
    ]),
    ("M6", "RED", "rarity from sk-core's English RARITY_LABEL", [
        (TX, "import type { Rarity } from '@ch/sk-core/rules/cosmetics'", "import { RARITY_LABEL, type Rarity } from '@ch/sk-core/rules/cosmetics'"),
        (TX, "t(`common:rarity.${r}`)", "RARITY_LABEL[r]"),
    ]),
    ("M7", "RED", "server item passive keeps the server's English label", [
        (TX, "statLine(s.unit, s.value, passiveLabel(baseId, s.label))", "statLine(s.unit, s.value, s.label || passiveLabel(baseId, s.label))"),
    ]),
    ("M8", "RED", "server item secondary keeps the server's English label", [
        (TX, "statLine(s.unit, s.value, affixLabel(affix, s.label))", "statLine(s.unit, s.value, s.label || affixLabel(affix, s.label))"),
    ]),
    ("M9", "RED", "unknown server base: catalog key instead of the server label", [
        (TX, "(isBase(baseId) ? t(`lfk:base.${baseId}.passive`) : fallback)", "(isBase(baseId) || fallback ? t(`lfk:base.${baseId}.passive`) : fallback)"),
    ]),
    ("M10", "RED", "ServerLfk detail reads the English power sentence", [
        (SL, "{knownBase(selected.baseId) ? `: ${activeDescribe(selected.baseId)}` : ''}", "{knownBase(selected.baseId) ? `: ${LFA_BASE_BY_ID[selected.baseId].active.describe}` : ''}"),
    ]),
    ("M11", "RED", "Packs reveal back to RARITY_LABEL", [
        (PK, "import { COSMETIC_BY_ID, KIND_LABEL } from '@ch/sk-core/rules/cosmetics'", "import { COSMETIC_BY_ID, KIND_LABEL, RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'"),
        (PK, "{upper(rarityLabel(rarity))}", "{upper(RARITY_LABEL[rarity])}"),
    ]),
    ("M12", "RED", "power sentence TR not the iOS bytes", [
        (TLFK, '"base.sigil.describe": "Sonraki düşüş atışının şansı iki katıdır."', '"base.sigil.describe": "Sonraki düşüş atışında şans iki kat olur."'),
    ]),
    ("M13", "RED", "rarity TR the iOS LFK word, not the Server's", [
        (TCOM, '"rarity.epic": "Destansı"', '"rarity.epic": "Epik"'),
    ]),
    ("M14", "RED", "stake label the older iOS word (bankrol, KARAR 59 k)", [
        (TLFK, '"focus.stakeLabel": "Bakiyenden yatırılan"', '"focus.stakeLabel": "Bakiyenden bankrol"'),
    ]),
    ("M15", "RED", "arena H2O pool drifts from the Server's", [
        (BR, "arena: { tip: 'h2o-gold', h2oPool: R.arenaH2OPool,", "arena: { tip: 'h2o-gold', h2oPool: R.arenaGoldPool,"),
    ]),
    ("M16", "RED", "weekly account lane paid from the monthly pool", [
        (BR, "  weeklyAccount: { tip: 'keys', pool: R.weeklyPool },", "  weeklyAccount: { tip: 'keys', pool: R.monthlyPool },"),
    ]),
    ("M17", "RED", "Leaderboards KEYS column back to its own 625", [
        (LB, "  const r = laneReward(rank, pool.pool)", "  const r = laneReward(rank, period === 'daily' ? 625 : pool.pool)"),
    ]),
    ("M18", "RED", "Arcade board back to its own DEMO pool", [
        (AR, "const ARCADE_H2O_POOL = h2oPool('arcade')", "const ARCADE_H2O_POOL = DEMO.rewards.arcadeH2OPool"),
    ]),
    ("M19", "RED", "team rows back to the default pool", [
        (LB, "{laneReward(tm.rank, TEAM_POOL) > 0 ?", "{laneReward(tm.rank) > 0 ?"),
    ]),
    ("M20", "RED", "web curve rounds (Server's does not)", [
        (RW, "  return pool / (harmonic(paid) * rank)", "  return Math.round((pool / (harmonic(paid) * rank)) * 100) / 100"),
    ]),
    ("M21", "RED", "web weekly pool drifts", [
        (DP, "weeklyPool: 1_250,", "weeklyPool: 1_200,"),
    ]),
    ("M22", "RED", "web LANE_POOL_KEYS drifts", [
        (RW, "export const LANE_POOL_KEYS = 625", "export const LANE_POOL_KEYS = 600"),
    ]),
    ("C1", "GREEN", "control: lane order in the table", [
        (BR, "  tradeAvg: { tip: 'keys', pool: LANE_POOL_KEYS },\n  account: { tip: 'keys', pool: LANE_POOL_KEYS },\n",
             "  account: { tip: 'keys', pool: LANE_POOL_KEYS },\n  tradeAvg: { tip: 'keys', pool: LANE_POOL_KEYS },\n"),
    ]),
    ("C2", "GREEN", "control: comment wording in lfaText", [
        (TX, "// \"+6% drop chance\" / \"+80 ms combo window\".", "// e.g. \"+6% drop chance\" / \"+80 ms combo window\"."),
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
