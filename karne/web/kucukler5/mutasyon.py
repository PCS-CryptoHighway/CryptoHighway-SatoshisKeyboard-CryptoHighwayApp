#!/usr/bin/env python3
# Web küçükler 5 mutation run (X144 · X234 · X165 · X36): each mutant breaks one new claim; the targeted tests must turn
# RED (C1 is a comment, must stay GREEN). Tree clean before and after. Every vitest call is time-limited (300 s): a hung
# run is reported as TIMEOUT, never as a red. Usage: SK_IOS_DIR=../IOS python3 karne/web/kucukler5/mutasyon.py
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TESTS = ["tests/w-x144-son-islem-grafik.test.ts", "tests/w-x234-uclu-sigma.test.ts", "tests/w-x165-pnl-yas.test.ts", "tests/w-ek-391.test.ts"]
CS = "src/store/chartSeen.ts"
TC = "src/screens/train/chart/TrainChart.tsx"
PC = "src/screens/terminal/PriceChart.tsx"
TM = "src/screens/Terminal.tsx"
P12 = "src/screens/train/patterns/tp-sl-tur/P12.tsx"
FV = "src/components/layout/FitValue.tsx"
FL = "src/screens/train/patterns/Flow.tsx"
IP = "src/screens/train/patterns/ImpulseParts.tsx"
BP = "src/screens/train/patterns/BreakoutParts.tsx"
PA = "src/screens/terminal/pnlAge.ts"
PP = "src/screens/terminal/PositionPanel.tsx"
EK = "tools/ek391/ek_391_guard.py"

M = [
    # X144
    ("A1", "RED", "chart point not one-way", [(CS, "  if (prev && seen.ts < prev.ts) return\n", "")]),
    ("A2", "RED", "equal moment keeps the old", [(CS, "  return b.ts >= a.ts ? b : a", "  return b.ts > a.ts ? b : a")]),
    ("A3", "RED", "forming candle as a source", [(CS, "for (let i = candles.length - 2; i >= 0; i--) {", "for (let i = candles.length - 1; i >= 0; i--) {")]),
    ("A4", "RED", "an unclosed minute as a source", [(CS, "    if (closeMs <= nowMs) return { price: candles[i]!.close, ts: closeMs }", "    return { price: candles[i]!.close, ts: closeMs }")]),
    ("A5", "RED", "a zero price written", [(CS, "s.price > 0 &&", "s.price >= 0 &&")]),
    ("A6", "RED", "TrainChart: no LAST TRADE line", [(TC, "  else if (quiet && hasCandles) line =", "  else if (false && quiet && hasCandles) line =")]),
    ("A7", "RED", "TrainChart: quiet fades like OFFLINE", [(TC, "const colors = candleColors(offline, palette.chart.up", "const colors = candleColors(offline || quiet, palette.chart.up")]),
    ("A8", "RED", "TrainChart: point not shared", [(TC, "        writeChartSeen(symbol, seenRef.current.seen)\n", "")]),
    ("A9", "RED", "terminal history writes nothing", [(PC, "        writeChartSeen(symbol, closedMinuteSeen(candles, Date.now()))\n", "")]),
    ("A10", "RED", "header ignores the chart point", [(TM, "const live = quiet ? newerSeen(point, tick) : tick", "const live = tick")]),
    ("A11", "RED", "header not dimmed when quiet", [(TM, "${quiet ? 'text-amber-dim' : down ? 'text-ember' : 'text-data'}", "${down ? 'text-ember' : 'text-data'}")]),
    ("A12", "RED", "corner ignores the chart point", [(PC, "  const quote = newerSeen(point, tick)", "  const quote = tick")]),
    ("A13", "RED", "P12 quiet coin back to OFFLINE", [(P12, "(feed === 'live' || feed === 'lastTrade')", "feed === 'live'")]),
    # X234
    ("B1", "RED", "fit without a floor", [(FV, "  return Math.max(min, Math.floor((available / natural) * 1000) / 1000)", "  return Math.floor((available / natural) * 1000) / 1000")]),
    ("B2", "RED", "floor not iOS's 0.76", [(FV, "export const FIT_MIN = 0.76", "export const FIT_MIN = 0.7")]),
    ("B3", "RED", "fit rounds up (overflows)", [(FV, "Math.floor((available / natural) * 1000) / 1000", "Math.ceil((available / natural) * 100) / 100")]),
    ("B4", "RED", "P18 cells back to 6 px", [(FL, 'className="flex items-start gap-3" data-p18-cells', 'className="flex items-start gap-1.5" data-p18-cells')]),
    ("B5", "RED", "P16 triple cut again", [(IP, "<FitValue className={`text-lg font-bold tabular-nums ${value == null ? 'text-amber-dim' : cls}`}>{value ?? DASH}</FitValue>", "<span className={`truncate text-lg font-bold tabular-nums ${value == null ? 'text-amber-dim' : cls}`}>{value ?? DASH}</span>")]),
    ("B6", "RED", "P03 price triple back to 6 px", [(BP, 'className="flex items-start gap-3" data-p03-triple', 'className="flex items-start gap-1.5" data-p03-triple')]),
    ("B7", "RED", "fit watches its own box", [(FV, "    ro.observe(host)", "    ro.observe(el)")]),
    # X165
    ("C1x", "RED", "the 5 s edge already faded", [(PA, "  if (!(ageMs > PNL_FRESH_MS)) return { kind: 'fresh' }", "  if (!(ageMs >= PNL_FRESH_MS)) return { kind: 'fresh' }")]),
    ("C2", "RED", "age seconds rounded", [(PA, "seconds: Math.floor(ageMs / 1000)", "seconds: Math.round(ageMs / 1000)")]),
    ("C3", "RED", "faded not OFFLINE's 0.6", [(PA, "export const PNL_FADED_OPACITY = 0.6", "export const PNL_FADED_OPACITY = 0.5")]),
    ("C4", "RED", "no moment treated as fresh", [(PA, "  if (asOfMs == null || !Number.isFinite(asOfMs) || !Number.isFinite(nowMs)) return { kind: 'none' }", "  if (asOfMs == null) return { kind: 'none' }")]),
    ("C5", "RED", "server card without the age", [(PP, "t('position.openedOn', { keyboard: dto.keyboard.name }) : t('position.keyboard')}</div>\n        </div>\n        <div className=\"text-right\">\n          <PnlValue m={m} asOf={live?.ts} />", "t('position.openedOn', { keyboard: dto.keyboard.name }) : t('position.keyboard')}</div>\n        </div>\n        <div className=\"text-right\">\n          <PnlValue m={m} asOf={undefined} />")]),
    ("C6", "RED", "age on the server-offset clock", [(PP, "const age = m ? pnlAge(asOf, Date.now()) :", "const age = m ? pnlAge(asOf, clock.now()) :")]),
    ("C7", "RED", "no age line", [(PP, "{t('terminal:sonGorulenKisa', { p1: age.seconds })}", "{String(age.seconds)}")]),
    # X36
    ("D1", "RED", "Y9 not run on TR values", [(EK, "        for e in y9_eslesme(v):\n            bulgu.append(f\"Y9 cins", "        for e in []:\n            bulgu.append(f\"Y9 cins")]),
    ("D2", "RED", "Y9 without the genitive -un", [(EK, "suz|süz|sız|siz|lu|lü|lı|li|un|ün|", "suz|süz|sız|siz|lu|lü|lı|li|ün|")]),
    ("D3", "RED", "Pumping not OZEL", [(EK, "Launch Store Pumping PUMPING\n", "Launch Store\n")]),
    ("D4", "RED", "Y9 catches ticker (other-word exit gone)", [(EK, "return [m.group(0) for m in Y9_KALIP.finditer(v) if m.group(0) not in CINS | OZEL and m.group(0).lower() not in {c.lower() for c in CINS | OZEL}]", "return [m.group(0) for m in Y9_KALIP.finditer(v)]")]),
    ("D5", "RED", "bonus no longer TR's own", [(EK, 'Y9_TR_SOZU = kume("bonus")', 'Y9_TR_SOZU = kume("")')]),
    ("C0", "GREEN", "control: a comment", [(PA, "export const PNL_FRESH_MS = 5_000", "// control\nexport const PNL_FRESH_MS = 5_000")]),
]


def run():
    env = dict(os.environ)
    env.setdefault("SK_IOS_DIR", "../IOS")
    env.setdefault("SK_SERVER_DIR", "../Server")
    try:
        r = subprocess.run(["node", "node_modules/vitest/vitest.mjs", "run", "--project", "rules", "--maxWorkers=1", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=300, env=env)
    except subprocess.TimeoutExpired:
        print("TIMEOUT: a vitest call ran past 300 s - stopping (not a red)", flush=True)
        raise SystemExit(3)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def main():
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "tools"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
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
    dirty = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "tools"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not dirty else 'DIRTY ' + dirty}")
    rows.append(f"HELD {held}/{len(M)} · MISSED {bad}")
    print("\n".join(rows[-3:]))
    (ROOT / "karne/web/kucukler5/mutasyon-sonuc.txt").write_text("\n".join(rows) + "\n", encoding="utf-8")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
