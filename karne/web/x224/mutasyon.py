#!/usr/bin/env python3
# X224-web mutation run: each mutant breaks one KARAR 158 rule (the count look, the cells, the chip line, the card); the
# targeted tests must turn RED (C1 is a comment, must stay GREEN). Tree clean before and after. Every vitest call is
# time-limited (300 s): a hung run is reported as TIMEOUT, never as a red. Usage: python3 karne/web/x224/mutasyon.py
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TESTS = ["tests/w-x224-p18-pencere.test.ts", "tests/w-train-p18.test.ts", "tests/w-x195-x196-p18-serit.test.ts", "tests/w-x216-p18-hane.test.ts", "tests/w-x200-p18-sembol.test.ts"]
FMT = "packages/sk-core/src/core/format.ts"
FS = "src/screens/train/patterns/flow/sunum.ts"
FL = "src/screens/train/patterns/Flow.tsx"

M = [
    ("A", "RED", "million step with 1 digit", [(FMT, "return { div, suffix, digits: div === 1e3 ? 1 : 2 }", "return { div, suffix, digits: 1 }")]),
    ("A2", "RED", "thousand step with 2 digits", [(FMT, "return { div, suffix, digits: div === 1e3 ? 1 : 2 }", "return { div, suffix, digits: 2 }")]),
    ("B", "RED", "the 100 edge moved to 1000", [(FMT, "return { div: 1, suffix: '', digits: a >= 100 ? 0 : 2 }", "return { div: 1, suffix: '', digits: a >= 1000 ? 0 : 2 }")]),
    ("C", "RED", "rounded, not floored", [(FMT, "const v = Math.floor((Math.abs(n) / k.div) * p + 1e-9) / p", "const v = Math.round((Math.abs(n) / k.div) * p) / p")]),
    ("D", "RED", "the pair from its first number", [(FMT, "const k = countLook(Math.max(Math.abs(a), Math.abs(b)), lang)", "const k = countLook(Math.abs(a), lang)")]),
    ("D2", "RED", "a non-finite pair not dashed", [(FMT, "  if (!Number.isFinite(a) || !Number.isFinite(b)) return `${NOT_A_NUMBER} / ${NOT_A_NUMBER}`\n", "")]),
    ("E", "RED", "TR thousand without a no-break space", [(FMT, "[1e3, '\\u00a0B']]", "[1e3, ' B']]")]),
    ("F", "RED", "PRICE · UNITS unsigned", [(FS, "fiyat: p.pX == null ? DASH : `${p.pX > 0 ? '+' : ''}${fmtNumber(p.pX, lang, { min: 2, max: 2 })}`", "fiyat: p.pX == null ? DASH : fmtNumber(p.pX, lang, { min: 2, max: 2 })")]),
    ("G", "RED", "DELTA · SHARE one digit", [(FS, "    fark: deltaShare(p.dX, lang),\n    alinanSatilan: fmtCountPair(p.alinan, p.satilan, lang),", "    fark: fmtPercent(ratePercent(p.dX), lang, { min: 0, max: 1 }),\n    alinanSatilan: fmtCountPair(p.alinan, p.satilan, lang),")]),
    ("H", "RED", "no CALL on the open call's coin", [(FS, "if (active && active.sym === sym && active.durum === 'CAGRI') return w.t('p18.cagri.kisa')", "if (active && active.sym === sym && active.durum === 'XX') return w.t('p18.cagri.kisa')")]),
    ("I", "RED", "CALL on every coin", [(FS, "if (active && active.sym === sym && active.durum === 'CAGRI')", "if (active && active.durum === 'CAGRI')")]),
    ("Q", "RED", "a chip without a measure stays blank", [(FS, "  return p ? deltaShare(p.dX, w.lang) : DASH\n", "  return p ? deltaShare(p.dX, w.lang) : ''\n")]),
    ("R", "RED", "an old window's measure shown", [(FS, "export const windowValid = (W: number | null | undefined, nowW: number) => W != null && nowW > 0 && W === nowW", "export const windowValid = (W: number | null | undefined, nowW: number) => W != null")]),
    ("J", "RED", "WINDOW VOL. = bought only", [(FL, "volume: p ? fmtCount(p.hacim, lang) : null,", "volume: p ? fmtCount(p.alinan, lang) : null,")]),
    ("K", "RED", "no PRICE", [(FL, "price: price != null && price > 0 ? dollars(price, lang) : null,", "price: null,")]),
    ("K2", "RED", "RANGE UNIT waits for a tick", [(FL, "unit: atr != null ? gapText(atr, price, lang) : null,", "unit: atr != null && price != null ? gapText(atr, price, lang) : null,")]),
    ("L", "RED", "card rows out of pilot order", [(FL, "      <Row label={w.t('p18.olcu.fiyat')} value={r.fiyat} />\n      <Row label={w.t('p18.olcu.fark')} value={r.fark} />", "      <Row label={w.t('p18.olcu.fark')} value={r.fark} />\n      <Row label={w.t('p18.olcu.fiyat')} value={r.fiyat} />")]),
    ("M", "RED", "the card ignores the current window", [(FL, "<WindowCard p={currentWindow(row(chartSym), nowW)} w={w} />", "<WindowCard p={row(chartSym)!.pencere} w={w} />")]),
    ("N", "RED", "locked card pair back to 2 digits", [(FS, "    alinanSatilan: fmtCountPair(o.alinan, o.satilan, lang),\n    atr:", "    alinanSatilan: `${fmtNumber(o.alinan, lang, { min: 2, max: 2 })} / ${fmtNumber(o.satilan, lang, { min: 2, max: 2 })}`,\n    atr:")]),
    ("O", "RED", "an absent pencere breaks the row", [(FS, "nulls(obj(r)!, ['atr', 'olusan', 'pencere'])", "nulls(obj(r)!, ['atr', 'olusan'])")]),
    ("C1", "GREEN", "control: a comment", [(FL, "// Three cells above the chart", "// control\n// Three cells above the chart")]),
]


def run():
    try:
        r = subprocess.run(["node", "node_modules/.bin/vitest", "run", "--project", "rules", "--maxWorkers=1", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=300)
    except subprocess.TimeoutExpired:
        print("TIMEOUT: a vitest call ran past 300 s - stopping (not a red)", flush=True)
        raise SystemExit(3)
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
