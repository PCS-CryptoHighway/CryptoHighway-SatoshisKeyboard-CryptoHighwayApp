#!/usr/bin/env python3
# X208-web + X211-web + X212-web + X210-web mutation run: each mutant breaks one rule in src; the targeted tests must turn RED (C1 is a
# comment, must stay GREEN). The tree must be clean before and after. Usage: python3 karne/web/w-x208/mutasyon.py
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x208-x211-x212.test.ts"
T18 = "tests/w-train-p18.test.ts"
T210 = "tests/w-x210-p18-secim.test.ts"
FL = "src/screens/train/patterns/Flow.tsx"
FP = "src/screens/train/patterns/FlowParts.tsx"
SC = "src/screens/train/patterns/flow/secim.ts"
AX = "src/components/charts/axis.ts"
TC = "src/screens/train/chart/TrainChart.tsx"
PC = "src/screens/terminal/PriceChart.tsx"
CS = "src/screens/train/chart/sunum.ts"
FS = "src/screens/train/patterns/flow/sunum.ts"

M = [
    ("A", "RED", "round test reads 5 digits", [(AX, "Number(p.toPrecision(4)) === p", "Number(p.toPrecision(5)) === p")]),
    ("B", "RED", "the centre itself blanked", [(AX, "G.some((c) => p !== c && Math.abs(p - c) < c * r)", "G.some((c) => Math.abs(p - c) < c * r)")]),
    ("C", "RED", "band twice as wide", [(AX, "G.some((c) => p !== c && Math.abs(p - c) < c * r)", "G.some((c) => p !== c && Math.abs(p - c) < c * r * 2)")]),
    ("D", "RED", "ratio rounded down", [(AX, "ratio: Math.ceil(r / k) * k", "ratio: Math.floor(r / k) * k")]),
    ("E", "RED", "centres unsorted", [(AX, "centres: [...centres].sort((a, b) => a - b)", "centres: [...centres]")]),
    ("F", "RED", "label pad measured downward", [(AX, "series.coordinateToPrice(y - LABEL_PAD)", "series.coordinateToPrice(y + LABEL_PAD)")]),
    ("G", "RED", "label pad 12", [(AX, "export const LABEL_PAD = 18", "export const LABEL_PAD = 12")]),
    ("H", "RED", "live rewrite on every tick", [(AX, "  if (written === next) return false\n", "")]),
    ("I", "RED", "live rewrite compares lengths only", [(AX, "return a.length !== b.length || a.some((x, i) => x !== b[i])", "return a.length !== b.length")]),
    ("J", "RED", "Train tick re-measures every tick", [(TC, "if (ratio > 0 && liveRewrite(writtenLiveRef.current, last.close, ratio)) measureAxis()", "measureAxis()")]),
    ("K", "RED", "Terminal tick re-measures every tick", [(PC, "if (ratio > 0 && liveRewrite(writtenLiveRef.current, candle.close, ratio)) measureAxis()", "measureAxis()")]),
    ("L", "RED", "Train live close not a centre", [(TC, "measureHide(main, [...linesRef.current.map((l) => l.options().price), last.close])", "measureHide(main, [...linesRef.current.map((l) => l.options().price)])")]),
    ("M", "RED", "Terminal lines not centres", [(PC, "measureHide(series, [...linesRef.current.map((l) => l.options().price), live])", "measureHide(series, [live])")]),
    ("N", "RED", "Train lines change: no re-measure", [(TC, "    layersRef.current?.set(layers)\n    measureAxis()\n", "    layersRef.current?.set(layers)\n")]),
    ("O", "RED", "formatter not wrapped", [(AX, "recorded(series, hideFormatter(axisPriceFormatter(digits, lang), hide))", "recorded(series, axisPriceFormatter(digits, lang))")]),
    ("P", "RED", "X211 one digit", [(FS, "export const DELTA_DIGITS = 0", "export const DELTA_DIGITS = 1")]),
    ("Q", "RED", "X211 measure row back to 0...1", [(FS, "    fark: deltaShare(o.dX, lang),", "    fark: fmtPercent(ratePercent(o.dX), lang, { min: 0, max: 1 }),")]),
    ("R", "RED", "X211 zero body signed", [(FS, "const sign = /[1-9]/.test(fmtNumber(Math.abs(p), lang, d)) ? (p < 0 ? '-' : '+') : ''", "const sign = p !== 0 ? (p < 0 ? '-' : '+') : ''")]),
    ("S", "RED", "X212 clears with nothing drawn", [(CS, "drawn > 0 && loadedKey !== key", "loadedKey !== key")]),
    ("U", "RED", "X212 keeps the error line", [(TC, "    setLoaded(false)\n    setNote(null)\n    // the old coin's", "    setNote(null)\n    // the old coin's")]),
    ("V", "RED", "X212 not on a key change", [(TC, "    draw(true)\n  }, [key])", "    draw(true)\n  }, [])")]),
    ("W", "RED", "X212 old axis numbers stay", [(TC, "    chartRef.current?.applyOptions({ localization: { priceFormatter: blankAxis } })\n", "")]),
    ("X", "RED", "X212 axis not re-formed", [(TC, "    axisRef.current = null\n    draw(true)\n  }, [key])", "    draw(true)\n  }, [key])")]),
    ("Y1", "RED", "X210 another run's choice read", [(FS, "return k && k.run === runId && symbols.includes(k.sym) ? k.sym : null", "return k && symbols.includes(k.sym) ? k.sym : null")]),
    ("Y2", "RED", "X210 read on a closed run", [(FS, "const k = runOpen && record != null ? splitRecord(record) : null", "const k = record != null ? splitRecord(record) : null")]),
    ("Y3", "RED", "X210 symbol outside SYMS", [(FS, "return k && k.run === runId && symbols.includes(k.sym) ? k.sym : null", "return k && k.run === runId ? k.sym : null")]),
    ("Y4", "RED", "X210 split at the first bar", [(FS, "const i = r.lastIndexOf('|')", "const i = r.indexOf('|')")]),
    ("Y5", "RED", "X210 removes another run's record", [(FS, "return k == null ? true : !runOpen && k.run === runId", "return k == null ? true : !runOpen")]),
    ("Y6", "RED", "X210 unreadable record kept", [(FS, "return k == null ? true : !runOpen && k.run === runId", "return k == null ? false : !runOpen && k.run === runId")]),
    ("Y7", "RED", "X210 removed while the run is open", [(FS, "return k == null ? true : !runOpen && k.run === runId", "return k == null ? true : k.run === runId")]),
    ("Y8", "RED", "X210 screen starts empty", [(FL, "useState<string | null>(() => readChoice(campaign.id, open, setup.symbols))", "useState<string | null>(null)")]),
    ("Y9", "RED", "X210 written on a closed run", [(FL, "if (selected != null && open) writeChoice(campaign.id, selected)", "if (selected != null) writeChoice(campaign.id, selected)")]),
    ("Y10", "RED", "X210 screen never removes it", [(FL, "  useEffect(() => clearChoice(campaign.id, open), [campaign.id, open])\n", "")]),
    ("Y11", "RED", "X210 scorecard never removes it", [(FP, "  useEffect(() => clearChoice(campaign.id, campaign.state === 'ACIK'), [campaign.id, campaign.state])\n", "")]),
    ("Y12", "RED", "X210 record without the run", [(SC, "localStorage.setItem(CHOICE_KEY, choiceRecord(runId, symbol))", "localStorage.setItem(CHOICE_KEY, symbol)")]),
    ("Y13", "RED", "X210 throwing storage crashes", [(SC, "    return localStorage.getItem(CHOICE_KEY)\n  } catch {\n    return null\n  }", "    return localStorage.getItem(CHOICE_KEY)\n  } finally {\n  }")]),
    ("C1", "GREEN", "control: a comment", [(AX, "export const LABEL_PAD = 18", "// control\nexport const LABEL_PAD = 18")]),
]


def run():
    r = subprocess.run(["node", "node_modules/.bin/vitest", "run", "--project", "rules", "--maxWorkers=1", T, T18, T210], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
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
