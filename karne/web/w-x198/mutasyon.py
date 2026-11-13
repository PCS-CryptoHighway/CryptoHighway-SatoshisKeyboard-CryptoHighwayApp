#!/usr/bin/env python3
# X198-web mutation run: each mutant puts one Train money colour back on a raw sign (or breaks the printed-value gate); the
# targeted tests must turn RED (C1 is a comment, must stay GREEN). The tree must be clean before and after.
# Usage: python3 karne/web/w-x198/mutasyon.py
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TESTS = ["tests/w-x198-basilan-renk.test.ts", "tests/w-train-p11.test.ts", "tests/w-train-p12.test.ts", "tests/w-train-p05.test.ts", "tests/w-x191-tpsl-kucukler.test.ts"]
T = "src/screens/train/patterns/tp-sl-tur/"
YON = T + "yon.ts"
SH = T + "shared.tsx"
P11 = T + "P11Parts.tsx"
P12 = T + "P12Parts.tsx"
P05 = T + "P05Parts.tsx"
P01 = T + "P01Parts.tsx"
LS = "src/screens/train/ledger/sunum.ts"

M = [
    ("A", "RED", "direction from the raw sign", [(YON, "const r = moneyRole(p1x); return r === 'zarar' ? -1 : r === 'soluk' ? 0 : 1", "return p1x < 0 ? -1 : p1x === 0 ? 0 : 1")]),
    ("B", "RED", "P11 fee back to raw > 0", [(P11, "    fee: played && fee != null ? money(-fee, l) : EMPTY,", "    fee: played && fee != null ? { text: pnlAt(-fee, l), role: fee > 0 ? 'zarar' : 'metin' } : EMPTY,")]),
    ("C", "RED", "P12 fee back to raw > 0", [(P12, "    fee: played && fee != null ? money(-fee, l) : EMPTY,", "    fee: played && fee != null ? { text: pnlAt(-fee, l), role: fee > 0 ? 'zarar' : 'metin' } : EMPTY,")]),
    ("D", "RED", "P12 badge tone raw sign", [(P12, "badgeTone: ({ veri: 'up', zarar: 'loss', soluk: 'amber' } as const)[moneyRole(netP1x)],", "badgeTone: netP1x > 0 ? 'up' : netP1x < 0 ? 'loss' : 'amber',")]),
    ("E", "RED", "P05 exit: zero not soluk", [(P05, "const EXIT_BY_DIR = ['zarar', 'soluk', 'veri'] as const", "const EXIT_BY_DIR = ['zarar', 'veri', 'veri'] as const")]),
    ("F", "RED", "P05 exit fed the raw net", [(P05, "exitRole(mode, round.netP1x == null ? null : moneyDir(round.netP1x))", "exitRole(mode, round.netP1x)")]),
    ("G", "RED", "P05 badge raw net >= 0", [(LS, "return { piece: moneyDir(g.netP1x) >= 0 ?", "return { piece: g.netP1x >= 0 ?")]),
    ("H", "RED", "P01 AVERAGE AT SL always ember", [(P01, "<Row label={t('p01.slOrt')} value={avgPnl(al)} valueClass={avgClass(al)} />", "<Row label={t('p01.slOrt')} value={avgPnl(al)} valueClass={al == null ? 'text-amber-dim' : 'text-ember'} />")]),
    ("I", "RED", "pnlAt signs a cent-zero value", [(SH, "(moneyRole(p1x) === 'soluk' ? fmtUsd(0, l) : fmtSignedUsd(dollarsOf(p1x), l))", "(p1x === 0 ? fmtUsd(0, l) : fmtSignedUsd(dollarsOf(p1x), l))")]),
    ("C1", "GREEN", "control: a comment", [(YON, "export const moneyClass = ", "// control\nexport const moneyClass = ")]),
]


def run():
    r = subprocess.run(["node", "node_modules/.bin/vitest", "run", "--project", "rules", "--maxWorkers=1", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def main():
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if dirty:
        print("tree not clean before the run: " + dirty)
        return 1
    rows, held, bad = [], 0, 0
    ok, line = run()
    rows.append(f"M0   base                                         expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    print(rows[-1], flush=True)
    if not ok:
        return 1
    for name, expect, rule, edits in M:
        new, baks = {}, {}
        for f, old, rep in edits:
            cur = new.get(f) or (ROOT / f).read_text(encoding="utf-8")
            if cur.count(old) != 1:
                new = None
                break
            new[f] = cur.replace(old, rep)
        if new is None:
            bad += 1
            rows.append(f"{name:4} {rule:44} NOT APPLIED")
            print(rows[-1], flush=True)
            continue
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK")
                shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            ok, line = run()
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        res = "GREEN" if ok else "RED"
        held += res == expect
        bad += res != expect
        rows.append(f"{name:4} {rule:44} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  {line}")
        print(rows[-1], flush=True)
    ok, line = run()
    rows.append(f"M0'  restored                                     expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    bad += not ok
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not dirty else 'DIRTY ' + dirty}")
    rows.append(f"HELD {held}/{len(M)} · MISSED {bad}")
    print("\n".join(rows[-3:]))
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
