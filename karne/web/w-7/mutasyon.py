#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-7 guard (`tests/w-train-p08.test.ts` T1-T5) mutation run: P08 tasfiye pinned to iOS SKP08Saf / probe / fixture /
words / Server bodies. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/w-7/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p08.test.ts"
S = "src/screens/train/patterns/liquidation/sunum.ts"
V = "src/screens/train/patterns/Liquidation.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("P-A", "RED", "gauge floor 2% gone", None, None, [(S, "return Math.max(0.02, Math.min(1, distance / scale))", "return Math.max(0, Math.min(1, distance / scale))")]),
    ("P-B", "RED", "a notch at the scale end is drawn", None, None, [(S, "!(at < scale)) return null", "!(at <= scale)) return null")]),
    ("P-C", "RED", "OPEN gate: RED after the hour", None, None, [(S, "  if (o.red === true) return 'refused'\n  if (hourSettling) return 'hourSettling'\n", "  if (hourSettling) return 'hourSettling'\n  if (o.red === true) return 'refused'\n")]),
    ("P-D", "RED", "OPEN gate: balance unknown opens", None, None, [(S, "if (o.bakiyeYeter !== true) return 'notEnough'", "if (o.bakiyeYeter === false) return 'notEnough'")]),
    ("P-E", "RED", "funding before liquidation", None, None, [(S, "  if (g.tasfiyeBekliyor === true) return 'liquidating'\n  if (Number.isFinite(nowMs) && nowMs >= g.funding.sonrakiMs) return 'fundingPending'\n", "  if (Number.isFinite(nowMs) && nowMs >= g.funding.sonrakiMs) return 'fundingPending'\n  if (g.tasfiyeBekliyor === true) return 'liquidating'\n")]),
    ("P-F", "RED", "cut speaks over RED", None, None, [(S, "  if (o.red === true) return { kind: 'refused' }\n  if (o.kisildi) return { kind: 'cut', lev: o.kaldirac }\n", "  if (o.kisildi) return { kind: 'cut', lev: o.kaldirac }\n  if (o.red === true) return { kind: 'refused' }\n")]),
    ("P-G", "RED", "a stale preview's note speaks", None, None, [(S, "if (!o || draft == null || o.istenen !== draft) return null", "if (!o || draft == null) return null")]),
    ("P-H", "RED", "RED still sends the decision", None, None, [(S, "  if (o && o.istenen === target && o.red === true) return false\n", "")]),
    ("P-I", "RED", "half live counts as live", None, None, [(S, "g.mesafe != null && g.uyari != null && ", "g.mesafe != null && ")]),
    ("P-J", "RED", "scale 0 is read", None, None, [(S, " || !(g.olcekAtr > 0)) return null", ") return null")]),
    ("P-K", "RED", "open body under another key", None, None, [(S, "({ yon: side, kaldirac: lev, teminat: margin })", "({ side, kaldirac: lev, teminat: margin })")]),
    ("P-L", "RED", "a default buried in the code", None, None, [(V, "const [lev, setLev] = useState(k.levDefault)", "const [lev, setLev] = useState(25)")]),
    ("P-M", "RED", "the chart on the spot feed", None, None, [(V, "source={{ kind: 'perpMark', live: g?.markFiyat ?? null }}", "source={{ kind: 'spot' }}")]),
    ("P-N", "RED", "the line 0 is drawn as a price", None, None, [(S, "return f > 0 ? priceAt(f, w.lang, 2) : w.t('p08.yok')", "return priceAt(f, w.lang, 2)")]),
    ("P-O", "RED", "percent with one digit", None, None, [(S, "fmtPercent(p, l, { min: 2, max: 2 })", "fmtPercent(p, l, { min: 1, max: 1 })")]),
    ("P-P", "RED", "the second layer speaks without live", None, None, [(S, "  if (!live) return []\n", "")]),
    ("P-Q", "RED", "SHORT formula keeps the minus", None, None, [(S, "const i = side === 'long' ? '-' : '+'", "const i = '-'")]),
    ("P-R", "RED", "the OFFLINE reason line is gone", None, None, [(S, "    case 'offline':\n      return w.t('p08.cevrimdisi')\n", "")]),
    ("P-S", "RED", "liquidating does not lock CLOSE", None, None, [(V, "const locked = busy || mid === 'liquidating'", "const locked = busy")]),
    ("P-T", "RED", "a broken margin list is read", None, None, [(S, "l.some((x) => !/^\\d+$/.test(x) || !(Number(x) > 0))", "l.some((x) => !(Number(x) > 0))")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(S, "export type Side = ", "// control\nexport type Side = ")]),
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
