#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-8 guard (`tests/w-train-p09.test.ts` T1-T5) mutation run: P09 rejim pinned to iOS SKP09Saf / SKP09Sunum / probe /
fixture / model / words / Server names. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/w-8/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p09.test.ts"
S = "src/screens/train/patterns/regime/sunum.ts"
V = "src/screens/train/patterns/Regime.tsx"
A = "src/api/train.ts"
P = "src/store/sunucu/train.ts"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("R-A", "RED", "lock body carries the first candle", None, None, [(S, "return { rejim: r, kutuSonMumMs: k.sonMumMs }", "return { rejim: r, kutuSonMumMs: k.ilkMumMs }")]),
    ("R-B", "RED", "lock body built with the gate closed", None, None, [(S, "if (!k || o?.kilitAcik !== true) return null", "if (!k) return null")]),
    ("R-C", "RED", "lock open without ATR", None, None, [(S, "if (o.kilitAcik && o.kutu != null && o.atr != null) return null", "if (o.kilitAcik && o.kutu != null) return null")]),
    ("R-D", "RED", "unreadable preview is not OFFLINE", None, None, [(S, "if (!o) return unreadable ?", "if (!o) return !unreadable ?")]),
    ("R-E", "RED", "1h band starts at the 15m bar", None, None, [(S, "interval === '1h' ? b['1h'] : null", "interval === '1h' ? b['15m'] : null")]),
    ("R-F", "RED", "draft box drawn while OFFLINE", None, None, [(S, "if (!offline && k) b.push(", "if (k) b.push(")]),
    ("R-G", "RED", "list: results before running reads", None, None, [(S, "return [...r, ...done].slice(0, 3)", "return [...done, ...r].slice(0, 3)")]),
    ("R-H", "RED", "focus: the earliest lock", None, None, [(S, "return maxBy(zs.filter(running), (z) => z.lockT)", "return maxBy(zs.filter(running), (z) => -z.lockT)")]),
    ("R-I", "RED", "wrong is not read from the event key", None, None, [(S, "  if (a.endsWith('.yanlis')) return false\n", "")]),
    ("R-J", "RED", "an old event plays on opening", None, None, [(S, "  if (!old) return []\n  return next.filter", "  if (!old) return next.filter((z) => !running(z))\n  return next.filter")]),
    ("R-K", "RED", "499 counted as a server error", None, None, [(S, "if (status >= 400 && status <= 499) return 'refused'", "if (status >= 400 && status < 499) return 'refused'")]),
    ("R-L", "RED", "refresh wait below 1 s", None, None, [(S, "Math.max(1, (nextCloseMs - nowMs) / 1_000)", "Math.max(0, (nextCloseMs - nowMs) / 1_000)")]),
    ("R-M", "RED", "an unknown state is read", None, None, [(S, "!known(DECISIONS, z.rejim) || !known(STATES, z.st) ||", "!known(DECISIONS, z.rejim) ||")]),
    ("R-N", "RED", "n < 1 is read", None, None, [(S, " || z.n < 1 || z.pencereMum < 1) return null", " || z.pencereMum < 1) return null")]),
    ("R-O", "RED", "a negative position distance is read", None, None, [(S, "return o && known(PLACES, o.yer) && a != null && a >= 0 ?", "return o && known(PLACES, o.yer) && a != null ?")]),
    ("R-P", "RED", "serbest absent read as 0", None, None, [(S, "sayac: { ...g.sayac, serbest }", "sayac: { ...g.sayac, serbest: serbest ?? 0 }")]),
    ("R-Q", "RED", "an unknown lock reason read as HAZIR_DEGIL", None, None, [(S, "known(LOCK_REASONS, p.neden) ? p.neden : 'unknown'", "known(LOCK_REASONS, p.neden) ? p.neden : 'HAZIR_DEGIL'")]),
    ("R-R", "RED", "SPACE without a number writes a line", None, None, [(S, "return s.kalanMum == null ? null : w.plural(", "return s.kalanMum == null ? w.t('p09.kilit.HAZIR_DEGIL') : w.plural(")]),
    ("R-S", "RED", "BOX_CHANGED is a lost request", None, None, [(A, "  if (r.status === 409 && c === 'BOX_CHANGED') return c\n", "")]),
    ("R-T", "RED", "the SPACE refusal number is not read", None, None, [(P, "(refused(r) && r.details ? r.details : null)", "(r.status === 409 && r.details ? r.details : null)")]),
    ("R-U", "RED", "BOX_CHANGED said as a refused decision", None, None, [(S, "w.t('hata.BOX_CHANGED'), loss: false }", "w.t('hata.BOX_CHANGED'), loss: true }")]),
    ("R-V", "RED", "ESZAMANLI falls to the general line", None, None, [(S, "  if (neden === 'ESZAMANLI') return { text: w.t('hata.ESZAMANLI'), loss: false }\n", "")]),
    ("R-W", "RED", "free slots computed MAXO - open", None, None, [(V, "slotsText(p.g?.sayac.serbest ?? null, p.maxo, w)", "slotsText(p.maxo != null && p.g ? p.maxo - p.g.sayac.acik : null, p.maxo, w)")]),
    ("R-X", "RED", "buttons open while OFFLINE / closed", None, None, [(V, "const on = s == null && !p.busy && !p.offline", "const on = !p.busy")]),
    ("R-Y", "RED", "preview read with the campaign closed", None, None, [(V, "const previewOn = open && front", "const previewOn = front")]),
    ("R-Z", "RED", "no re-read after a lock", None, None, [(V, "    setTick((n) => n + 1)\n", "")]),
    ("R-AA", "RED", "record pending shows the live cell", None, None, [(V, "{recordPending ? <span className=\"text-[10px] tracking-[0.15em] text-amber-dim\" data-p09-pending>\u2014</span> : <RunningCell read={z} nowMs={nowMs} w={w} />}", "<RunningCell read={z} nowMs={nowMs} w={w} />")]),
    ("R-AB", "RED", "running detail shows the last close", None, None, [(V, "positionText(live ? z.konum : z.sonKonum, w)", "positionText(z.sonKonum, w)")]),
    ("R-AC", "RED", "UNDECIDED explanation gone", None, None, [(V, "{z.st === 'mixed' && <p className=\"text-xs text-amber-dim\">{w.t('p09.mixedAciklama')}</p>}", "")]),
    ("R-AD", "RED", "direction share as a fraction", None, None, [(S, "fmtPercent(ratePercent(s), w.lang, { min: 0, max: 0 })", "fmtPercent(s, w.lang, { min: 0, max: 0 })")]),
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
