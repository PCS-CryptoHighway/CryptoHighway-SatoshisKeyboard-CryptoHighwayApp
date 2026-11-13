#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-10 guard (`tests/w-train-p10.test.ts` T1-T5) mutation run: P10 ikili pinned to iOS SKP10Saf / SKP10Sunum / probes /
fixture / model / words / Server names. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/w-10/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p10.test.ts"
S = "src/screens/train/patterns/BinaryParts.tsx"
V = "src/screens/train/patterns/Binary.tsx"
A = "src/api/train.ts"
PT = "src/screens/train/parts.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("B-A", "RED", "same coin is not the first gate after the pair", None, None, [(S, "  if (a === b) return { kind: 'gate', neden: 'AYNI_COIN' }\n", "")]),
    ("B-B", "RED", "unreadable after the waiting guess (order)", None, None, [(S, "  if (unreadable) return { kind: 'gate', neden: 'OFFLINE' }\n  if (pendingAny) return { kind: 'gate', neden: 'BEKLEYEN_VAR' }", "  if (pendingAny) return { kind: 'gate', neden: 'BEKLEYEN_VAR' }\n  if (unreadable) return { kind: 'gate', neden: 'OFFLINE' }")]),
    ("B-C", "RED", "another pair's preview opens the lock", None, None, [(S, "if (!o || o.a !== a || o.b !== b) return { kind: 'loading' }", "if (!o) return { kind: 'loading' }")]),
    ("B-D", "RED", "kilitAcik false still opens", None, None, [(S, "  if (!o.kilitAcik) return { kind: 'loading' }\n", "")]),
    ("B-E", "RED", "the untouched slider opens the lock", None, None, [(S, "return touched ? null : { kind: 'untouched' }", "return null")]),
    ("B-F", "RED", "an unknown server reason is a gate line", None, None, [(S, "if (o.neden != null && o.neden !== 'unknown') return", "if (o.neden != null) return")]),
    ("B-G", "RED", "lock body sends the parity name", None, None, [(S, "return { a: coin(a), b: coin(b), pencereMs: o.pencereMs, tahminAdim: step }", "return { a, b: coin(b), pencereMs: o.pencereMs, tahminAdim: step }")]),
    ("B-H", "RED", "lock body with the gate closed", None, None, [(S, "if (r != null || a == null ||", "if (a == null ||")]),
    ("B-I", "RED", "slider limit truncated, not rounded", None, None, [(S, "? Math.round(1 / step) : 0)", "? Math.trunc(1 / step) : 0)")]),
    ("B-J", "RED", "the longest window drawn", None, None, [(S, "ws.filter((w) => w < longest && w < n)", "ws.filter((w) => w < n)")]),
    ("B-K", "RED", "vertical at t[n - w - 1]", None, None, [(S, "timeMs: t[n - w]! }", "timeMs: t[n - w - 1]! }")]),
    ("B-L", "RED", "window end = pencereMs (today's open candle)", None, None, [(S, "endMs: pencereMs - ivms })", "endMs: pencereMs })")]),
    ("B-M", "RED", "scale unbounded", None, None, [(S, "(Math.max(-1, Math.min(1, v)) + 1) / 2", "(v + 1) / 2")]),
    ("B-N", "RED", "focus = the earliest lock", None, None, [(S, "(m == null || t.n > m.n ? t : m)", "(m == null || t.n < m.n ? t : m)")]),
    ("B-O", "RED", "strip pair ignores the server last pair", None, None, [(S, "return f ? { a: f.a, b: f.b } : g.sayac.sonCift", "return f ? { a: f.a, b: f.b } : null")]),
    ("B-P", "RED", "strip count 0 with a round", None, None, [(S, "if (hasRound || roundSize == null || roundSize < 1) return null", "if (roundSize == null || roundSize < 1) return null")]),
    ("B-Q", "RED", "an old event plays on opening", None, None, [(S, "  if (!old) return []\n  return next.filter((t) => old[t.id] === 'bekliyor'", "  if (!old) return next.filter((t) => t.st !== 'bekliyor')\n  return next.filter((t) => old[t.id] === 'bekliyor'")]),
    ("B-R", "RED", "VOID sounds as a loss", None, None, [(S, "(t.st === 'void' ? 'dismiss' : t.isabet", "(t.st === 'void' ? 'loss' : t.isabet")]),
    ("B-S", "RED", "zero correlation written +0.00", None, None, [(S, "`${v > 0 ? '+' : ''}${fmtNumber(v, lang, { min: 2, max: 2 })}`", "`${v >= 0 ? '+' : ''}${fmtNumber(v, lang, { min: 2, max: 2 })}`")]),
    ("B-T", "RED", "OFFLINE reason said as the lock line", None, None, [(S, "return r.neden === 'OFFLINE' ? w.t('p10.offline')", "return r.neden === 'OFFLINE' ? w.t('p10.kilit.OFFLINE')")]),
    ("B-U", "RED", "PENCERE_ESKI said as a refused decision", None, None, [(S, "{ text: w.t('hata.PENCERE_ESKI'), loss: false }", "{ text: w.t('hata.PENCERE_ESKI'), loss: true }")]),
    ("B-V", "RED", "LISTE_DISI / ADIM get a P10 line", None, None, [(S, "if (neden === 'AYNI_COIN' || neden === 'BEKLEYEN_VAR' || neden === 'TUR_DOLU')", "if (neden != null)")]),
    ("B-W", "RED", "an unknown st is read", None, None, [(S, "export const STATES = ['bekliyor', 'olculdu', 'void'] as const", "export const STATES = ['bekliyor', 'olculdu', 'void', 'breakout'] as const")]),
    ("B-X", "RED", "a filled unreadable olcum is dropped silently", None, None, [(S, "  if (!empty(h.olcum) && olcum == null) return null\n", "")]),
    ("B-Y", "RED", "an unknown eksikSeri is read as none", None, None, [(S, "export const MISSING = ['a', 'b', 'ikisi'] as const", "export const MISSING = ['a', 'b', 'ikisi', 'c'] as const")]),
    ("B-Z", "RED", "n < 1 is read", None, None, [(S, "n == null || n < 1 ||", "n == null ||")]),
    ("B-AA", "RED", "boyu < 1 is read", None, None, [(S, "boyu == null || boyu < 1 ||", "boyu == null ||")]),
    ("B-AB", "RED", "an unknown lock reason dropped to null", None, None, [(S, "(known(LOCK_REASONS, raw.neden) ? raw.neden : 'unknown')", "(known(LOCK_REASONS, raw.neden) ? raw.neden : null)")]),
    ("B-AC", "RED", "a malformed live point tolerated in the preview", None, None, [(S, "canli: { a: c.a ?? null, b: c.b ?? null } })", "canli: { a: pointOf(c.a), b: pointOf(c.b) } })")]),
    ("B-AD", "RED", "lock clock without the day on another day", None, None, [(S, "  if (day(ms) === day(nowMs)) return hm\n", "  return hm\n")]),
    ("B-AE", "RED", "VOID names the pair not the missing coin", None, None, [(S, "(t.eksikSeri === 'a' ? t.a : t.eksikSeri === 'b' ? t.b : pairText(t.a, t.b))", "pairText(t.a, t.b)")]),
    ("B-AF", "RED", "zone colours swapped", None, None, [(S, "(z === 'BIRLIKTE' ? 'veri' : z === 'TERS' ? 'zarar' : 'soluk')", "(z === 'BIRLIKTE' ? 'zarar' : z === 'TERS' ? 'veri' : 'soluk')")]),
    ("B-AG", "RED", "preview read with one coin", None, None, [(V, "const previewOn = open && front && a != null && b != null && a !== b", "const previewOn = open && front")]),
    ("B-AH", "RED", "no re-read after a lock", None, None, [(V, "    setTick((n) => n + 1)\n", "")]),
    ("B-AI", "RED", "key open with a server answer line", None, None, [(V, "const on = r == null && p.serverFail == null && !p.busy", "const on = r == null && !p.busy")]),
    ("B-AJ", "RED", "slider open while OFFLINE", None, None, [(V, "open={!p.busy && !p.offline}", "open={!p.busy}")]),
    ("B-AK", "RED", "counter «—» before the first lock", None, None, [(V, "(p.campaignOpen && !p.hasRound ? {", "(false ? {")]),
    ("B-AL", "RED", "the chart draws another pair's series", None, None, [(V, "const s = o && o.a === p.a && o.b === p.b ? o.seri : null", "const s = o ? o.seri : null")]),
    ("B-AM", "RED", "the book oldest first", None, None, [(V, ".sort((x, y) => y.n - x.n)", ".sort((x, y) => x.n - y.n)")]),
    ("B-AN", "RED", "the guess shown as the raw step", None, None, [(S, "rText(stepValue == null ? null : stepValue * step, w.lang)", "rText(stepValue, w.lang)")]),
    ("B-AO", "RED", "a measure cell computed by the client", None, None, [(S, "[w.t('p10.ort'), rText(o.ort, w.lang)] as const]", "[w.t('p10.ort'), rText((o.r15 + o.r30 + o.r90 + o.r120) / 4, w.lang)] as const]")]),
    ("B-AP", "RED", "409 PENCERE_ESKI is a lost request", None, None, [(A, "  if (r.status === 409 && c === 'PENCERE_ESKI') return c\n", "")]),
    ("B-AQ", "RED", "PENCERE_ESKI has no player line", None, None, [(PT, "        case 'PENCERE_ESKI':\n", "")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(S, "export const DASH = ", "// control\nexport const DASH = ")]),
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
