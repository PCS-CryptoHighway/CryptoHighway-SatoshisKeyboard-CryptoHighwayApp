#!/usr/bin/env python3
"""W-keys-hane guards (`tests/w-keys-hane.test.ts` H1–H3 + core + w-odul-kalan + w-info-cutoff-klavye + w-sunucu-deger
+ w-k6-sayi) mutation run (Blok 103, KARAR 52 i: one KEYS look, four fixed decimals, iOS SKKeysBicim rounding).
M1 breaks the formatter (two decimals, float rounding, signed zero, EN separators in TR, a digits argument back).
M2 lets a KEYS amount bypass it (Leaderboards team reward, lane reward text, Transparency catalog argument, emission
column, KEYS minted, next payout). M3 puts the Server's two-decimal `summary` back on a screen, or drops the record copy.
Controls (a comment in the formatter, a trailing comment on one of its lines) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-birlesim-8 @ 881e7bd9, Server Blok 95).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-keys-hane/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-birlesim-8"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "881e7bd9")}
FMT = "packages/sk-core/src/core/format.ts"
LB = "src/screens/Leaderboards.tsx"
BR = "src/screens/boardRewardText.ts"
TP = "src/screens/Transparency.tsx"
CC = "src/components/fx/CutoffCinematic.tsx"
PR = "src/screens/Profile.tsx"
IT = "src/content/info/live/terminal.ts"
CU = "src/store/cutoff.ts"
TESTS = ["tests/w-keys-hane.test.ts", "packages/sk-core/tests/core.test.ts", "tests/w-odul-kalan.test.ts", "tests/w-info-cutoff-klavye.test.ts", "tests/w-sunucu-deger.test.ts", "tests/w-k6-sayi.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "KEYS back to two decimals", [
        (FMT, "const KEYS_DIGITS = 4", "const KEYS_DIGITS = 2"),
    ]),
    ("M1b", "RED", "float rounding instead of integer units", [
        (FMT, "const tenThousandths = Math.floor((m + KEYS_STEP / 2) / KEYS_STEP)", "const tenThousandths = Number((m / KEY_PER_KEYS).toFixed(KEYS_DIGITS).replace('.', ''))"),
    ]),
    ("M1c", "RED", "a negative rounding to zero keeps its sign", [
        (FMT, "const sign = key < 0 && tenThousandths !== 0 ? '-' : ''", "const sign = key < 0 ? '-' : ''"),
    ]),
    ("M1d", "RED", "TR written with EN separators", [
        (FMT, "const sign = key < 0 && tenThousandths !== 0 ? '-' : ''\n  const { group: g, decimal } = SEPARATORS[lang]", "const sign = key < 0 && tenThousandths !== 0 ? '-' : ''\n  const { group: g, decimal } = SEPARATORS.en"),
    ]),
    ("M1e", "RED", "the digits argument comes back", [
        (FMT, "export function fmtKeys(key: number, lang: MoneyLang): string {\n  return Number.isFinite(key) ? `${fmtKeysNumber(key, lang)} KEYS` : NOT_A_NUMBER", "export function fmtKeys(key: number, lang: MoneyLang, digits = 4): string {\n  return Number.isFinite(key) ? `${fmtNum(key / KEY_PER_KEYS, lang, digits)} KEYS` : NOT_A_NUMBER"),
    ]),
    ("M2a", "RED", "Leaderboards team reward writes its own KEYS", [
        (LB, "fmtKeys(Math.round(laneReward(tm.rank, TEAM_POOL) * KEY_PER_KEYS), currentLang())", "`${fmtInt(laneReward(tm.rank, TEAM_POOL), currentLang())} KEYS`"),
    ]),
    ("M2b", "RED", "lane reward text glues ' KEYS' to a number", [
        (BR, "if (r.key > 0) return fmtKeys(r.key, currentLang())", "if (r.key > 0) return fmtAmount(r.key / 1e8, currentLang(), 2) + ' KEYS'"),
    ]),
    ("M2c", "RED", "Transparency catalog KEYS argument back to fmtInt", [
        (TP, "t('today.of', { target: fmtKeysNumber(Math.round(target) * KEY_PER_KEYS, currentLang()) })", "t('today.of', { target: fmtInt(Math.round(target), currentLang()) })"),
    ]),
    ("M2d", "RED", "emission KEYS column back to fmtInt", [
        (TP, "{fmtKeysNumber(Number(v) * KEY_PER_KEYS, currentLang())}</td>", "{fmtInt(Number(v), currentLang())}</td>"),
    ]),
    ("M2e", "RED", "KEYS minted back to eight decimals", [
        (TP, "fmtKeysNumber(Math.round(d.keysMinted * KEY_PER_KEYS), currentLang())", "fmtAmount(d.keysMinted, currentLang(), 8)"),
    ]),
    ("M2f", "RED", "next payout back to a bare integer", [
        (TP, "t('figure.keysTreasurySub', { n: fmtKeys(DAILY * KEY_PER_KEYS, currentLang()) })", "t('figure.keysTreasurySub', { n: fmtInt(DAILY, currentLang()) })"),
    ]),
    ("M3a", "RED", "the cutoff ceremony draws the Server summary", [
        (CC, "{rewardSummary({ totalKey: record.totalKeyUnits, h2o: record.h2o, gold: record.goldPaid })}</p>", "{record.summary}</p>"),
    ]),
    ("M3b", "RED", "Profile draws the Server summary", [
        (PR, "{rewardSummary({ totalKey: c.totalKeyUnits, h2o: c.h2o, gold: c.goldPaid })}</span>", "{c.summary}</span>"),
    ]),
    ("M3c", "RED", "the info row draws the Server summary", [
        (IT, "(ctx.server.cutoffs[0] ? rewardSummary({ totalKey: ctx.server.cutoffs[0].totalKeyUnits, h2o: ctx.server.cutoffs[0].h2o, gold: ctx.server.cutoffs[0].goldPaid }) : L('noneYet'))", "(ctx.server.cutoffs[0]?.summary ?? L('noneYet'))"),
    ]),
    ("M3d", "RED", "local record summary leaves the Server's text", [
        (CU, "`+${serverSummaryKeys(totalKey)}`", "`+${fmtNum(totalKey / KEY_PER_KEYS, 'en', 4)} KEYS`"),
    ]),
    ("C1", "GREEN", "control: a comment in the formatter", [
        (FMT, "const KEYS_DIGITS = 4\n", "const KEYS_DIGITS = 4 // (control)\n"),
    ]),
    ("C2", "GREEN", "control: the same rounding written another way", [
        (FMT, "const m = Math.abs(Math.round(key))", "const m = Math.round(Math.abs(key))"),
    ]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True)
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
