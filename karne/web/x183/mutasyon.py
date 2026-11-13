#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X183 + X184 guard (`tests/w-x183-p10-karne.test.ts` K1-K5) mutation run: the P10 scorecard pinned to iOS's own guard
oracle (sk_p10_karne_guard.py `kahin` + `TR_ELLE`) and the player strip's P10 pair / count / live badge (SKTurDurumu ·
canliSembol). Each mutant breaks one piece of the rule; controls must stay GREEN. An edit is (file, old, new): old must match
exactly once (else NOT APPLIED). Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run.
Backups go to disk first. Run it on a committed tree, with nothing else editing src/ or tests/ meanwhile.
Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/x183/mutasyon.py (the W-10 harness)
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x183-p10-karne.test.ts"
K = "src/screens/train/patterns/binary/karne.ts"
V = "src/screens/train/patterns/BinaryScorecard.tsx"
L = "src/screens/train/LessonPlayer.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("X-A", "RED", "the table oldest first", None, None, [(K, "const table = rows.slice(-MAX_ROWS).reverse()", "const table = rows.slice(-MAX_ROWS)")]),
    ("X-B", "RED", "the ledger oldest first", None, None, [(K, ".sort((x, y) => (x.lock !== y.lock ? y.lock - x.lock : y.n - x.n))", ".sort((x, y) => (x.lock !== y.lock ? x.lock - y.lock : x.n - y.n))")]),
    ("X-C", "RED", "the ledger not cut at 6", None, None, [(K, ".slice(0, MAX_ROWS)", ".slice(0, 99)")]),
    ("X-D", "RED", "AVG in the text role", None, None, [(K, "cellOf(num(z[c]), c === 'ort' ? 'veri' : 'metin'", "cellOf(num(z[c]), 'metin'")]),
    ("X-E", "RED", "r without its sign", None, None, [(K, "fmtNumber(x, w.lang, { min: 2, max: 2 }, true)", "fmtNumber(x, w.lang, { min: 2, max: 2 })")]),
    ("X-F", "RED", "HIT RATE drops the server's counts", None, None, [(K, "return hits != null && guessCount != null ?", "return hits != null && guessCount != null && Number.isNaN(0) ?")]),
    ("X-G", "RED", "done before the round is full", None, None, [(K, "measured != null && size != null && size > 0 ? measured >= size : false", "measured != null && size != null && size > 0 ? measured >= size - 1 : false")]),
    ("X-H", "RED", "zero hits in the gain colour", None, None, [(K, "hits: say('isabet', (hits ?? 0) > 0 ? 'kazanc' : 'metin')", "hits: say('isabet', 'kazanc')")]),
    ("X-I", "RED", "LAZY HITS in the text role", None, None, [(K, "lazy: say('tembel', 'vurgu')", "lazy: say('tembel', 'metin')")]),
    ("X-J", "RED", "ROUND WON before the round is done", None, None, [(K, "done && t.kazandi === true ?", "t.kazandi === true ?")]),
    ("X-K", "RED", "the VOID note always", None, None, [(K, "voidNote: ledger.some((r) => r.void)", "voidNote: ledger.length > 0")]),
    ("X-L", "RED", "the ledger shown while the campaign runs (Z1)", None, None, [(K, "export const ledgerShown = (campaignOpen: boolean) => !campaignOpen", "export const ledgerShown = (campaignOpen: boolean) => campaignOpen || !campaignOpen")]),
    ("X-M", "RED", "another key's expired line accepted", None, None, [(K, "if (str(o.anahtar) !== 'train:p10.sure.kapandi'", "if (str(o.anahtar) == null")]),
    ("X-N", "RED", "AVERAGE GAP before the round is done", None, None, [(K, "avgGap: done ? cellOf", "avgGap: true ? cellOf")]),
    ("X-O", "RED", "VOID in the text role", None, None, [(K, "void: { text: num(d.void) != null ? whole(num(d.void)!, w) : '—', role: 'soluk' }", "void: { text: num(d.void) != null ? whole(num(d.void)!, w) : '—', role: 'metin' }")]),
    ("X-P", "RED", "the running section shown with no guess", None, None, [(V, "if (!p10ScorecardShown(open, scorecard)) return null", "if (false) return null")]),
    ("X-Q", "RED", "the section's ledger ignores Z1", None, None, [(V, "{ledgerShown(open) && (", "{true && (")]),
    ("X-Y", "RED", "the ledger pair cut at 375 px", None, None, [(V, '<span className="shrink-0 whitespace-nowrap text-xs text-fg">{r.pair}', '<span className="min-w-0 flex-1 truncate text-xs text-fg">{r.pair}')]),
    ("X-R", "RED", "the badge follows the placeholder symbol", None, None, [(L, "const a = badgeCoin(readBinary(round.visible))", "const a = null as string | null")]),
    ("X-S", "RED", "the strip counter counts with no round", None, None, [(L, "const s = stripCount(g, round != null, roundSize)", "const s = stripCount(g, false, roundSize)")]),
    ("X-T", "RED", "the strip label without the pair", None, None, [(L, "label: pair ? pairText(pair.a, pair.b) : null", "label: null")]),
    ("X-U", "RED", "the player gate ignores P10 guesses", None, None, [(L, "&& (lesson.pattern !== 'ikili' || hasGuess(campaign.interimScorecard))", "")]),
    ("X-V", "RED", "the feed key without USDT", None, None, [(L, "const usdt = (s: string) => (s.endsWith('USDT') ? s : `${s}USDT`)", "const usdt = (s: string) => s")]),
    ("X-W", "RED", "the P10 strip for every pattern", None, None, [(L, "(r ? r.pattern === 'ikili' : c.lessonId === 'P10')", "(r ? true : c.lessonId === 'P10')")]),
    ("X-X", "RED", "the P17 running scorecard ignores its reads", None, None, [(L, "(lesson.pattern !== 'rejim' && lesson.pattern !== 'kabul-ret')", "(lesson.pattern !== 'rejim')")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(K, "export const MAX_ROWS = 6", "// control\nexport const MAX_ROWS = 6")]),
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
