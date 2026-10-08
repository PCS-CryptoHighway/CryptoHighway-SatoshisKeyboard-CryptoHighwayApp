#!/usr/bin/env python3
"""W-streak-gunler guard (`tests/w-streak-gunler.test.ts`) mutation run. Each mutation puts back one piece of the
browser's own derivation of LAST 28 DAYS / THE FIRST WEEK / the full step list, or loosens the contract; the guard must
go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): a mutation that does not
compile is reported NO COMPILE and fails the run (a red from a broken build proves nothing). An edit that does not
match exactly once is NOT APPLIED and fails the run. Backups go to disk first (`*.MUTYEDEK`).
Usage: python3 karne/web/w-streak-gunler/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
API = "src/api/ilerleme.ts"
VIEW = "src/screens/streakView.ts"
SCREEN = "src/screens/Streak.tsx"
STEPS = "src/components/guide/FirstSteps.tsx"
TR = "src/i18n/tr/growth.json"
TESTS = ["tests/w-streak-gunler.test.ts", "tests/ilerleme-sunucu.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "28 boxes lit from currentStreak, not days", [
        (VIEW, "const cells = streak.days.map((d) => ({ ...d, today: d.day === streak.claimDay }))",
         "const cells = streak.days.map((d, i) => ({ ...d, kept: i >= streak.days!.length - streak.currentStreak, today: d.day === streak.claimDay }))"),
    ]),
    ("M2", "RED", "screen derives a lastKept day from the clock", [
        (SCREEN, "  const calendar = calendarCells(streak)\n",
         "  const lastKept = streak && days > 0 ? utcMidnight(now) - (kept ? 0 : DAY_MS) : null\n  const calendar = calendarCells(lastKept == null ? streak : streak)\n"),
    ]),
    ("M3", "RED", "first week titles from sk-core FIRST_WEEK", [
        (VIEW, "import type { ServerGuide", "import { FIRST_WEEK } from '@ch/sk-core/rules/growth'\nimport type { ServerGuide"),
        (VIEW, "return { state: 'rows', rows: guide.week }",
         "return { state: 'rows', rows: guide.week.map((w, i) => ({ ...w, title: FIRST_WEEK[i]?.title ?? w.title })) }"),
    ]),
    ("M4", "RED", "first week unknown (null) shown as not done", [
        (VIEW, "return { state: 'rows', rows: guide.week }", "return { state: 'rows', rows: guide.week.map((w) => ({ ...w, done: w.done ?? false })) }"),
    ]),
    ("M5", "RED", "parser: unmeasured day (null) read as not kept", [
        (API, "const kept = d?.kept === null ? null : bool(d?.kept)", "const kept = d?.kept === null ? false : bool(d?.kept)"),
    ]),
    ("M6", "RED", "parser: missing days made up as an empty list", [
        (API, "const days = b?.days === undefined ? null : list(b.days, parseDay)", "const days = b?.days === undefined ? [] : list(b.days, parseDay)"),
        (API, "if (b?.days !== undefined && (days == null", "if (b?.days !== undefined && b?.days !== null && (days == null"),
    ]),
    ("M7", "RED", "28 -> 27 days", [
        (API, "export const STREAK_DAYS = 28", "export const STREAK_DAYS = 27"),
    ]),
    ("M8", "RED", "parser: full list length not checked against total", [
        (API, "if (b?.all !== undefined && (all == null || all.length !== total)) return null", "if (b?.all !== undefined && all == null) return null"),
    ]),
    ("M9", "RED", "Streak screen draws the window, not all[]", [
        (SCREEN, "<FirstSteps full />", "<FirstSteps />"),
    ]),
    ("M10", "RED", "FirstSteps ignores all[] in full mode", [
        (STEPS, "const all = full ? (guide?.data?.all ?? null) : null", "const all = full ? null : null"),
    ]),
    ("M11", "RED", "parser: a 28-day list not ending today accepted", [
        (API, " || days[STREAK_DAYS - 1]!.day !== claimDay))", "))"),
    ]),
    ("K1", "GREEN", "control: unknown box drawn dotted", [
        (SCREEN, "'border-dashed text-amber-faint'", "'border-dotted text-amber-faint'"),
    ]),
    ("K2", "GREEN", "control: TR unknown line reworded", [
        (TR, "oyun sunucusu o gün henüz gün kaydı tutmuyordu", "oyun sunucusu o tarihte henüz gün kaydı tutmuyordu"),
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
