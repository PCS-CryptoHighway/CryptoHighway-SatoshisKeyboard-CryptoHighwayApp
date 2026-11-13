#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X166 guard (`tests/w-x166-train-grafik-578.test.ts` A-D) mutation run: the web Train chart's history merge and
«last seen» rule pinned to iOS 578. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS python3 karne/web/w-x166/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x166-train-grafik-578.test.ts"
S = "src/screens/train/chart/sunum.ts"
C = "src/screens/train/chart/TrainChart.tsx"
SEEN_NEW = "  const shownSeen = recordSeen(seenRef.current.key === key ? seenRef.current.seen : null, tickOf(quote))\n"
SEEN_OLD = "  const last = candlesRef.current[candlesRef.current.length - 1]\n  const shownSeen = quote ?? (last ? { price: last.close, ts: Math.min(last.closeTime * 1000, now) } : null)\n"
RELOAD = "        candlesRef.current = [...candlesRef.current, r.candle].slice(-candleCount)\n        reloadRef.current += 1\n        setReloadTick(reloadRef.current)\n"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("X-A", "RED", "same key replaces again (the old flood)", None, None, [(C, "else if (r.candles.length) candlesRef.current = mergeHistory(candlesRef.current, r.candles, candleCount)", "else if (r.candles.length) candlesRef.current = r.candles")]),
    ("X-B", "RED", "merged close from the answer", None, None, [(S, "close: y.close,", "close: last.close,")]),
    ("X-C", "RED", "merged volume the local one", None, None, [(S, "volume: Math.max(last.volume, y.volume)", "volume: y.volume")]),
    ("X-D", "RED", "merged high the answer's", None, None, [(S, "high: Math.max(last.high, y.high)", "high: last.high")]),
    ("X-E", "RED", "no window n", None, None, [(S, "return merged.length > n ? merged.slice(merged.length - n) : merged", "return merged")]),
    ("X-F", "RED", "extra takes the same open too", None, None, [(S, "local.filter((c) => c.time > last.time)", "local.filter((c) => c.time >= last.time)")]),
    ("X-G", "RED", "last seen may take the answer's last candle", None, None, [(S, "for (let i = reply.length - 2; i >= 0; i--)", "for (let i = reply.length - 1; i >= 0; i--)")]),
    ("X-H", "RED", "a candle closing exactly now is not closed", None, None, [(S, "reply[i]!.closeTime * 1000 <= nowMs", "reply[i]!.closeTime * 1000 < nowMs")]),
    ("X-I", "RED", "equal moment → the candle", None, None, [(S, "return tick.ts >= candle.ts ? tick : candle", "return tick.ts > candle.ts ? tick : candle")]),
    ("X-J", "RED", "the record is two-way", None, None, [(S, "  if (prev && next.ts < prev.ts) return prev\n", "")]),
    ("X-K", "RED", "last seen from the merged chart candles", None, None, [(C, "r.candles, Date.now())) }", "candlesRef.current, Date.now())) }")]),
    ("X-L", "RED", "the old Math.min(closeTime, now) line", None, None, [(C, SEEN_NEW, SEEN_OLD)]),
    ("X-M", "RED", "a new spot candle no longer re-reads", None, None, [(C, "      else {\n" + RELOAD + "      }\n      draw(false)\n    }\n    const stop", "      else {\n        candlesRef.current = [...candlesRef.current, r.candle].slice(-candleCount)\n      }\n      draw(false)\n    }\n    const stop")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(S, "export type Seen = ", "// control\nexport type Seen = ")]),
]


def tests(pattern=None, files=None):
    cmd = ["npx", "vitest", "run", "--project", "rules", *(files or [T])] + (["-t", pattern] if pattern else [])
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    out = r.stdout + r.stderr
    line = next((l.strip() for l in out.splitlines() if l.strip().startswith("Tests")), "Tests ?")
    # A -t pattern that matched nothing would be a silent pass: at least one test must have run.
    ran = "passed" in line or "failed" in line
    return r.returncode == 0 and ran, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def plan(edits):
    """Return {file: new text} or None when an edit does not apply exactly once."""
    out = {}
    for f, old, rep in edits:
        p = ROOT / f
        cur = out[f] if f in out else (p.read_text(encoding="utf-8") if p.exists() else None)
        if cur is None or cur.count(old) != 1: return None
        out[f] = cur.replace(old, rep)
    return out


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, files, pattern, edits in MUTATIONS:
        if pattern or files:
            ok0, line0 = tests(pattern, files)
            if not ok0:
                missed += 1; rows.append(f"{name:4} {rule:52} target '{pattern}' not green on base: {line0}"); print(rows[-1], flush=True); continue
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests(pattern, files) if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  {(files or [T])[0]} -t {pattern or '(whole file)'}  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
