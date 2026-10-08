#!/usr/bin/env python3
"""W-info-cutoff-klavye guard (`tests/w-info-cutoff-klavye.test.ts`) mutation run. Each mutation puts one info live row
back on this browser's own records or keyboards (game.cutoffs, game.keyboards) or loosens one server reading (wrong
field, wrong record, an unanswered source read as a value); the guard must go RED. Controls must stay GREEN. Every
mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match exactly once
is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-info-cutoff-klavye/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
G = "src/content/info/live/growth.ts"
A = "src/content/info/live/account.ts"
T = "src/content/info/live/terminal.ts"
S = "src/store/sunucu/ilerleme.ts"
TR = "src/i18n/tr/liveAccount.json"
TESTS = ["tests/w-info-cutoff-klavye.test.ts", "tests/w-info-sunucu-sayac.test.ts", "tests/w-info-tr.test.ts", "tests/info.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "bar.h2o won at cutoffs from game.cutoffs", [
        (A, "c.server.cutoffs ? `${fmtAmount(c.server.cutoffs.reduce((n, r) => n + r.h2o, 0), lang(), 2)} H2O` : UNKNOWN",
            "`${fmtAmount(c.game.cutoffs.reduce((n, r) => n + r.h2o, 0), lang(), 2)} H2O`"),
    ]),
    ("M2", "RED", "wallet.keys without answer falls back to game.cutoffs", [
        (A, "c.server.cutoffs ? fmtKeys(c.server.cutoffs.reduce((n, r) => n + r.totalKeyUnits, 0), lang(), 2) : UNKNOWN",
            "c.server.cutoffs ? fmtKeys(c.server.cutoffs.reduce((n, r) => n + r.totalKeyUnits, 0), lang(), 2) : fmtKeys(c.game.cutoffs.reduce((n, r) => n + r.totalKey, 0), lang(), 2)"),
    ]),
    ("M3", "RED", "wallet.rent rent paid sums the total, not the rent", [
        (A, "n + r.rentKeyUnits, 0), lang(), 4)", "n + r.totalKeyUnits, 0), lang(), 4)"),
    ]),
    ("M4", "RED", "wallet.activity counts records that paid nothing", [
        (A, "c.server.cutoffs?.filter((r) => r.totalKeyUnits > 0 || r.h2o > 0) ?? null", "c.server.cutoffs ?? null"),
    ]),
    ("M5", "RED", "craft.cutoff unanswered reads none yet", [
        (T, "ctx.server.cutoffs ? (ctx.server.cutoffs[0]?.summary ?? L('noneYet')) : UNKNOWN", "ctx.server.cutoffs?.[0]?.summary ?? L('noneYet')"),
    ]),
    ("M6", "RED", "boards.play gold shows the H2O", [
        (T, "gold: fmtAmount(last.goldPaid, lang())", "gold: fmtAmount(last.h2o, lang())"),
    ]),
    ("M7", "RED", "boards.records last cutoff = the older record", [
        (T, "const records = ctx.server.cutoffs\n    const last = records?.[0]\n    return [\n      [L('records.signed')",
            "const records = ctx.server.cutoffs\n    const last = records?.[1]\n    return [\n      [L('records.signed')"),
    ]),
    ("M8", "RED", "strike.trial unanswered reads starts with strike", [
        (A, "if (!guide) return [[L('status'), UNKNOWN]]\n    const t = guide.trial\n    if (!t) return [[L('status'), L('trial.startsWithStrike')]]\n    const k",
            "if (!guide) return [[L('status'), L('trial.startsWithStrike')]]\n    const t = guide.trial\n    if (!t) return [[L('status'), L('trial.startsWithStrike')]]\n    const k"),
    ]),
    ("M9", "RED", "strike.trial takes any trial keyboard, not the Paragon", [
        (A, "t.keyboards.find((x) => x.tier === 'paragon' && x.trialEndsAt != null && Date.parse(x.trialEndsAt) > c.now)", "t.keyboards.at(-1)"),
    ]),
    ("M10", "RED", "trial.unlock names the tier, not the server's name", [
        (G, "[L('keyboard'), trial.name],", "[L('keyboard'), trial.tier],"),
    ]),
    ("M11", "RED", "trial.end keyboards counted from game.keyboards", [
        (G, "'trial.end': ({ server, now }) => {", "'trial.end': ({ server, now, game }) => {"),
        (G, "[L('trial.keyboards'), int(trials.size)],", "[L('trial.keyboards'), int(game.keyboards.filter((k) => k.trialEndsAt != null).length)],"),
    ]),
    ("M12", "RED", "trial.end counts every open position", [
        (G, "int(server.positions.filter((p) => p.keyboard?.id != null && trials.has(p.keyboard.id)).length)", "int(server.positions.length)"),
    ]),
    ("M13", "RED", "trial.end own keyboards include the trial one", [
        (G, "int(server.keyboards.filter((k) => k.trialEndsAt == null).length)", "int(server.keyboards.length)"),
    ]),
    ("M14", "RED", "trial.end unanswered positions read 0", [
        (G, "trials.has(p.keyboard.id)).length) : UNKNOWN]", "trials.has(p.keyboard.id)).length) : int(0)]"),
    ]),
    ("M15", "RED", "serverProgress never carries the cutoff records", [
        (S, "cutoffs: s.history?.data?.records ?? null,", "cutoffs: null as CutoffRecord[] | null,"),
    ]),
    ("M16", "RED", "serverProgress never carries the open positions", [
        (S, "positions: useServerTerminal.getState().positions?.data ?? null,", "positions: null as ServerPosition[] | null,"),
    ]),
    ("M17", "RED", "serverProgress never carries the shelf's keyboards", [
        (S, "keyboards: useEconomy.getState().items?.data?.keyboards ?? null,", "keyboards: null as SkKeyboard[] | null,"),
    ]),
    ("K1", "GREEN", "control: comment reworded", [
        (A, "// The Paragon on loan: the server's trial keyboard", "// The Paragon on loan: the game server's trial keyboard"),
    ]),
    ("K2", "GREEN", "control: TR last reward line reworded", [
        (TR, '"activity.lastRewardAgo": "{{ago}} önce"', '"activity.lastRewardAgo": "{{ago}} kadar önce"'),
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
