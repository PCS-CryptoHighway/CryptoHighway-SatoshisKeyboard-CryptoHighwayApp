#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X176 guard (`tests/w-train-p09-karne.test.ts` K1-K5) mutation run: the P09 scorecard pinned to iOS sk_p09_karne_guard
(its own pilot oracle run on its fixture) + the LAST 4H label spot. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/x176/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p09-karne.test.ts"
S = "src/screens/train/patterns/regime/sunum.ts"
K = "src/screens/train/patterns/regime/karne.ts"
W = "src/screens/train/patterns/RegimeScorecard.tsx"
L = "src/screens/train/LessonPlayer.tsx"
V = "src/screens/train/patterns/Regime.tsx"
A = "src/api/train.ts"
P = "src/store/sunucu/train.ts"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ('K-A', "RED", 'box height with 2 digits', None, None, [(K, 'fmtNumber(h, w.lang, { min: 1, max: 1 })', 'fmtNumber(h, w.lang, { min: 2, max: 2 })')]),
    ('K-B', "RED", 'values shown with no read', None, None, [(K, 'const real = (num(t.okunan) ?? 0) > 0', 'const real = true')]),
    ('K-C', "RED", 'TREND name green on a wrong read', None, None, [(K, "  if (right === false) return 'zarar'\n  return st === 'run'", "  if (right === false) return st === 'trend' ? 'kazanc' : 'zarar'\n  return st === 'run'")]),
    ('K-D', "RED", 'READ RIGHT green at 0', None, None, [(K, "(right != null && right > 0 ? 'kazanc' : 'metin')", "(right != null ? 'kazanc' : 'metin')")]),
    ('K-E', "RED", 'ratio with a zero total', None, None, [(K, 'a != null && b != null && b > 0 ?', 'a != null && b != null ?')]),
    ('K-F', "RED", 'ATR average with no dollar', None, None, [(K, "return s.startsWith('-') ? `-$${s.slice(1)}` : `$${s}`", 'return s')]),
    ('K-G', "RED", 'VOID badge muted', None, None, [(K, "badge = { text: w.t('p09.durum.void'), role: 'vurgu' }", "badge = { text: w.t('p09.durum.void'), role: 'soluk' }")]),
    ('K-H', "RED", 'SERI line without gold', None, None, [(K, '(gold == null ? null : fromCatalog(w, STREAK_LINE_KEY))', 'fromCatalog(w, STREAK_LINE_KEY)')]),
    ('K-I', "RED", 'an unknown badge says closes-when', None, None, [(K, "note = real ? null : w.t('p09.turKapanir')", "note = w.t('p09.turKapanir')")]),
    ('K-J', "RED", 'EXPIRED line without sureSatiri', None, None, [(K, "  if (text(o.anahtar) !== 'train:p09.sure.kapandi' || fromCatalog(w, 'p09.sure.kapandi') == null) return null", "  if (fromCatalog(w, 'p09.sure.kapandi') == null) return null")]),
    ('K-K', "RED", 'frame 5 values when not ready', None, None, [(K, 'const n = (x: number | null) => (ready && x != null ? n0(x, w) : DASH)\n  const p =', 'const n = (x: number | null) => (x != null ? n0(x, w) : DASH)\n  const p =')]),
    ('K-L', "RED", 'frame 5 title not plural', None, None, [(K, "w.plural('p09.cumleSonra', scored, { p1: p })", "w.plural('p09.cumleSonra', 1, { p1: p })")]),
    ('K-M', "RED", 'empty line without the server count', None, None, [(K, "empty: ready ? null : w.t('p09.cumleBos', { p1: p })", "empty: ready ? null : w.t('p09.cumleBos', { p1: '0' })")]),
    ('K-N', "RED", 'all rounds with zero reads', None, None, [(K, 'ao != null && ao > 0 && ap != null', 'ao != null && ap != null')]),
    ('K-O', "RED", 'running # muted', None, None, [(K, "{ text: `#${n0(no, w)}`, role: st === 'run' ? 'veri' : 'soluk' }", "{ text: `#${n0(no, w)}`, role: 'soluk' }")]),
    ('K-P', "RED", 'hasRead true on empty', None, None, [(K, 'return n != null && n > 0', 'return n != null')]),
    ('K-Q', "RED", 'gold chip without a streak', None, None, [(W, "{t.badge.role === 'kazanc' && gold != null && <span", '{gold != null && <span')]),
    ('K-R', "RED", 'player shows the empty P09 card', None, None, [(L, "(lesson.pattern !== 'rejim' || hasRead(campaign.interimScorecard))", "(lesson.pattern !== 'rejim' || true)")]),
    ('K-S', "RED", 'label at the band top', None, None, [(S, 'Math.max(11, top + 11, bottom - 4)', 'Math.max(11, top + 11)')]),
    ('K-T', "RED", 'label drawn off the price area', None, None, [(S, '  if (bottom < 0 || top > height) return null\n', '')]),
    ('K-U', "RED", 'label without the pad', None, None, [(S, 'return { x: start + LABEL_PAD,', 'return { x: start,')]),
    ('K-V', "RED", 'label at the bar, not the midpoint', None, None, [(S, 'Math.max(0, (xBar + xPrev) / 2)', 'Math.max(0, xBar)')]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(K, "const DASH = ", "// control\nconst DASH = ")]),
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
