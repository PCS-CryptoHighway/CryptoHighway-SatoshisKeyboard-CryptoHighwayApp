#!/usr/bin/env python3
"""W-info-sunucu-sayac guard (`tests/w-info-sunucu-sayac.test.ts`) mutation run. Each mutation puts one info live row
back on this browser's own counter (game.streak, local milestone list, local trial clock) or loosens the server reading;
the guard must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-info-sunucu-sayac/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
G = "src/content/info/live/growth.ts"
A = "src/content/info/live/account.ts"
F = "src/content/info/live/forge.ts"
H = "src/components/info/InfoSheetHost.tsx"
TR = "src/i18n/tr/liveGrowth.json"
TESTS = ["tests/w-info-sunucu-sayac.test.ts", "tests/w-info-tr.test.ts", "tests/info.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "streak.page Day N from game.streak", [
        (G, "'streak.page': ({ server, now }) => {", "'streak.page': ({ server, now, game }) => {"),
        (G, "[L('streak.streak'), fmtDaysT(s.currentStreak)],\n      [L('streak.keptToday'), s.todayCounted ? L('yes') : L('notYet')],",
            "[L('streak.streak'), fmtDaysT(game.streak.days)],\n      [L('streak.keptToday'), s.todayCounted ? L('yes') : L('notYet')],"),
    ]),
    ("M2", "RED", "no answer falls back to the local streak", [
        (G, "'streak.page': ({ server, now }) => {", "'streak.page': ({ server, now, game }) => {"),
        (G, "if (!s) return [[L('streak.streak'), UNKNOWN]]", "if (!s) return [[L('streak.streak'), fmtDaysT(game.streak.days)]]"),
    ]),
    ("M3", "RED", "milestones: every listed one counted reached", [
        (G, "const reached = s.milestones.filter((m) => m.reachedAt != null)", "const reached = s.milestones.filter((m) => m.day > 0)"),
    ]),
    ("M4", "RED", "today's gold called paid before the claim", [
        (G, ": s.claimedToday ? 'streak.todayPaid' : 'streak.todayClaim'", ": 'streak.todayPaid'"),
    ]),
    ("M5", "RED", "quests ready counts claimed rows", [
        (G, "const ready = open.filter((q) => q.completed)", "const ready = quests.filter((q) => q.completed)"),
    ]),
    ("M6", "RED", "quests still to earn sums claimed rows", [
        (G, "goldInt(open.reduce((n, q) => n + q.rewardGold, 0))", "goldInt(quests.reduce((n, q) => n + q.rewardGold, 0))"),
    ]),
    ("M7", "RED", "week: uncounted row counted done", [
        (G, "ofMax(week.filter((d) => d.done === true).length, week.length)", "ofMax(week.filter((d) => d.done !== false).length, week.length)"),
    ]),
    ("M8", "RED", "trial.path without answer reads local trial", [
        (G, "'trial.path': ({ server, now }) => {", "'trial.path': ({ server, now, game }) => {"),
        (G, "if (!guide) return [[L('trial.stepsDone'), UNKNOWN]]", "if (!guide) return [[L('trial.stepsDone'), game.trialStartedAt == null ? L('trial.startsWithStrike') : UNKNOWN]]"),
    ]),
    ("M9", "RED", "bar.streak Day N from c.game.streak", [
        (A, "[L('streak.streak'), fmtDaysT(s.currentStreak)],", "[L('streak.streak'), fmtDaysT(c.game.streak.days)],"),
    ]),
    ("M10", "RED", "council streak line from game.streak", [
        (F, "server.streak ? fmtDaysT(server.streak.currentStreak) : UNKNOWN", "fmtDaysT(game.streak.days)"),
    ]),
    ("M11", "RED", "sheet host does not pass the server store", [
        (H, "server: serverProgress() }", "server: { streak: null, guide: null, quests: null } }"),
        (H, "import { serverProgress } from '../../store/sunucu/ilerleme'\n", ""),
    ]),
    ("K1", "GREEN", "control: comment reworded", [
        (G, "// The SK quests as the server lists them", "// The SK quests exactly as the server lists them"),
    ]),
    ("K2", "GREEN", "control: TR claim line reworded", [
        (TR, "{{n}} gold alınmayı bekliyor", "{{n}} gold talep edilmeyi bekliyor"),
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
