#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-6 guard (`tests/w-train-p07.test.ts` L1-L5) mutation run: the P07 recognition round pinned to iOS SKP07Saf / probe /
fixture / words. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS python3 karne/web/w-6/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p07.test.ts"
S = "src/screens/train/patterns/liquidity/sunum.ts"
V = "src/screens/train/patterns/Liquidity.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("L-A", "RED", "a tie takes the last step", None, None, [(S, "if (Math.abs(s.x - ratio) < Math.abs(best.x - ratio)) best = s", "if (Math.abs(s.x - ratio) <= Math.abs(best.x - ratio)) best = s")]),
    ("L-B", "RED", "no 4 px headroom", None, None, [(S, "height - clamp01(y) * Math.max(0, height - 4)", "height - clamp01(y) * Math.max(0, height)")]),
    ("L-C", "RED", "out of range is not clamped", None, None, [(S, "const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0)", "const clamp01 = (v: number) => (Number.isFinite(v) ? v : 0)")]),
    ("L-D", "RED", "the middle step rounds down", None, None, [(S, "const mid = Math.floor(ladder.length / 2)", "const mid = Math.floor((ladder.length - 1) / 2)")]),
    ("L-E", "RED", "a missing guess is said before OFFLINE", None, None, [(S, "  if (order.length === 0 || order.some((s) => !withBook.has(s))) return 'offline'\n  if (order.some((s) => !(s in guesses) || !ladder.includes(guesses[s]!))) return 'missingGuess'\n", "  if (order.some((s) => !(s in guesses) || !ladder.includes(guesses[s]!))) return 'missingGuess'\n  if (order.length === 0 || order.some((s) => !withBook.has(s))) return 'offline'\n")]),
    ("L-F", "RED", "the lock body goes out short", None, None, [(S, "    if (t == null || !ladder.includes(t)) return null\n", "    if (t == null || !ladder.includes(t)) continue\n")]),
    ("L-G", "RED", "the counter rounds to nearest", None, None, [(S, "n: Math.ceil(leftMs / 1_000)", "n: Math.round(leftMs / 1_000)")]),
    ("L-H", "RED", "the threshold width is narrow", None, None, [(S, "if (!(width < threshold) || count <= 2)", "if (!(width <= threshold) || count <= 2)")]),
    ("L-I", "RED", "EN axis keeps the leading 0", None, None, [(S, "const short = full.startsWith('0.') ? full.slice(1) : full", "const short = full")]),
    ("L-J", "RED", "a pair twice in sira is read", None, None, [(S, "if (!g || new Set(g.sira).size !== g.sira.length || ", "if (!g || ")]),
    ("L-K", "RED", "guess digits: 0.01 takes 3", None, None, [(S, "g < 0.01 ? 3 : g < 0.1 ? 2", "g <= 0.01 ? 3 : g < 0.1 ? 2")]),
    ("L-L", "RED", "columns in the preview's order", None, None, [(V, "        {g.sira.map((s) => (\n", "        {(preview?.pariteler.map((p) => p.sembol) ?? g.sira).map((s) => (\n")]),
    ("L-M", "RED", "lock body under another key", None, None, [(V, "player.decide(round.id, { tahminler: body })", "player.decide(round.id, { guesses: body })")]),
    ("L-N", "RED", "the round opens with a symbol", None, None, [(V, "player.openRound('likidite', {})", "player.openRound('likidite', { sembol: 'BTCUSDT' })")]),
    ("L-O", "RED", "after the lock the local guesses are shown", None, None, [(V, "const shown = guessStage ? guesses : (g.tahminler ?? {})", "const shown = guesses")]),
    ("L-P", "RED", "the OFFLINE reason line is gone", None, None, [(V, "          {wait === 'offline' && <p className=\"text-xs text-gold\" data-p07-reason>{t('p07.cevrimdisi')}</p>}\n", "")]),
    ("L-Q", "RED", "a missing guess still says LOCK & SELL", None, None, [(V, "{wait === 'missingGuess' ? t('trainScreen:p07.tahminGir', { count: g.sira.length }) : t('p07.kilitle')}", "{t('p07.kilitle')}")]),
    ("L-R", "RED", "the TR plural byte drifts from iOS", None, None, [("src/i18n/tr/trainScreen.json", '"p07.tahminGir_other": "{{count}} TAHMİN GİR"', '"p07.tahminGir_other": "{{count}} TAHMİN GIR"')]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(S, "export type Step = ", "// control\nexport type Step = ")]),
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
