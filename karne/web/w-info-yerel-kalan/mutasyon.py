#!/usr/bin/env python3
"""W-info-yerel-kalan guard (`tests/w-info-yerel-kalan.test.ts`) mutation run. Each mutation puts the KEYS token account
or the signed record count back on this browser's own state (competition.firstKeysPaid, game.history) or loosens the
server reading (a page with older pages behind it read as "not open", unsigned rows counted); the guard must go RED.
Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit
that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-info-yerel-kalan/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
A = "src/content/info/live/account.ts"
T = "src/content/info/live/terminal.ts"
S = "src/store/sunucu/ilerleme.ts"
TESTS = ["tests/w-info-yerel-kalan.test.ts", "tests/w-info-cutoff-klavye.test.ts", "tests/w-info-sunucu-sayac.test.ts", "tests/w-info-tr.test.ts", "tests/info.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1", "RED", "wallet.keys token account from firstKeysPaid", [
        (A, "c.server.keysAccountOpen == null ? UNKNOWN : c.server.keysAccountOpen ? L('tokenAccount.open') : L('tokenAccount.opensWithReward')",
            "c.game.competition.firstKeysPaid ? L('tokenAccount.open') : L('tokenAccount.opensWithReward')"),
    ]),
    ("M2", "RED", "wallet.rent branch on firstKeysPaid", [
        (A, "if (c.server.keysAccountOpen !== false) {", "if (c.game.competition.firstKeysPaid) {"),
    ]),
    ("M3", "RED", "craft.cutoff unanswered reads keys later", [
        (T, "ctx.server.keysAccountOpen == null ? UNKNOWN : ctx.server.keysAccountOpen ? L('open') : L('cutoff.keysLater')",
            "ctx.server.keysAccountOpen ? L('open') : L('cutoff.keysLater')"),
    ]),
    ("M4", "RED", "older pages behind: read as not open", [
        (S, "return h.nextCursor == null ? false : null", "return false"),
    ]),
    ("M5", "RED", "a record with gold only counts as KEYS", [
        (S, "h.records.some((r) => r.totalKeyUnits > 0)", "h.records.some((r) => r.totalKeyUnits >= 0)"),
    ]),
    ("M6", "RED", "signed records count unsigned rows", [
        (T, "ctx.server.trades.filter((t) => t.signature != null).length", "ctx.server.trades.length"),
    ]),
    ("M7", "RED", "signed records from game.history", [
        (T, "ctx.server.trades ? fmtInt(ctx.server.trades.filter((t) => t.signature != null).length, lang()) : UNKNOWN",
            "fmtInt(ctx.game.history.length, lang())"),
    ]),
    ("M8", "RED", "serverProgress never carries the trades", [
        (S, "trades: useServerTerminal.getState().trades?.data?.items ?? null,", "trades: null as ServerTrade[] | null,"),
    ]),
    ("M9", "RED", "serverProgress never says the account", [
        (S, "keysAccountOpen: keysAccountOpen(s.history?.data ?? null),", "keysAccountOpen: keysAccountOpen(null),"),
    ]),
    ("K1", "GREEN", "control: comment reworded", [
        (A, "// The KEYS token account as the server opens it", "// The KEYS token account exactly as the server opens it"),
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
