#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X175-web guard (`tests/w-x175-istek-reddi.test.ts` C1-C5) mutation run: an unknown 4xx is an answer ('refused', the
iOS `.istekReddi` line), 429 is 'limited' (`.sinirli`), only no answer / 5xx / unreadable is 'offline' (the key stays).
Z-A the 4xx rule is gone (unknown 409 → OFFLINE again). Z-B the 429 rule is gone. Z-C 500 counted as a 4xx.
Z-D 399 counted as a 4xx. Z-E the 4xx rule runs first (ACCOUNT_REQUIRED · BOX_CHANGED lose their own line).
Z-F the 'refused' line falls back to OFFLINE. Z-G 'limited' says the refused line. Z-H PREVIEW_NOT_FOUND dropped.
Z-I the store keeps the key on 'refused' too.
Z-J / Z-K the classifier skips a named 409 (KART_ACIK · PENCERE_KULLANILDI); deleting one from HATA_409 is a
type error already (the guard's typed table names them). Z-L the table codes lose their own line.
Controls must stay GREEN. Each mutant runs the whole guard file.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree.
Usage: SK_SERVER_DIR=../Server SK_IOS_DIR=../IOS python3 karne/web/w-x175/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x175-istek-reddi.test.ts"
TR = "src/api/train.ts"
PA = "src/screens/train/parts.tsx"
ST = "src/store/sunucu/train.ts"
R4 = "  if (r.status != null && r.status >= 400 && r.status <= 499) return 'refused'\n"
R429 = "  if (r.status === 429) return 'limited'\n"
FIRST = "  const c = r.code\n"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("Z-A", "RED", "the 4xx rule is gone", None, None, [(TR, R4, "")]),
    ("Z-B", "RED", "the 429 rule is gone", None, None, [(TR, R429, "")]),
    ("Z-C", "RED", "500 counted as a 4xx", None, None, [(TR, R4, R4.replace("<= 499", "<= 500"))]),
    ("Z-D", "RED", "399 counted as a 4xx", None, None, [(TR, R4, R4.replace(">= 400", ">= 399"))]),
    ("Z-E", "RED", "the 4xx rule runs before the named codes", None, None, [(TR, R4, ""), (TR, FIRST, FIRST + R4)]),
    ("Z-F", "RED", "the refused line falls back to OFFLINE", None, None, [(PA, "        case 'refused':\n          return t('trainScreen:requestRefused')\n", "")]),
    ("Z-G", "RED", "limited says the refused line", None, None, [(PA, "          return t('trainScreen:rateLimited')\n", "          return t('trainScreen:requestRefused')\n")]),
    ("Z-H", "RED", "PREVIEW_NOT_FOUND dropped", None, None, [(TR, " || c === 'PREVIEW_NOT_FOUND'", "")]),
    ("Z-I", "RED", "the store keeps the key on refused too", None, None, [(ST, "      if (f !== 'offline') pendingKey.current = null\n", "      if (f !== 'offline' && f !== 'refused') pendingKey.current = null\n")]),
    ("Z-J", "RED", "KART_ACIK dropped from the 409 table", None, None, [(TR, "c != null && (HATA_409 as readonly string[]).includes(c)", "c != null && c !== 'KART_ACIK' && (HATA_409 as readonly string[]).includes(c)")]),
    ("Z-K", "RED", "PENCERE_KULLANILDI dropped from the 409 table", None, None, [(TR, "c != null && (HATA_409 as readonly string[]).includes(c)", "c != null && c !== 'PENCERE_KULLANILDI' && (HATA_409 as readonly string[]).includes(c)")]),
    ("Z-L", "RED", "the table codes lose their own line", None, None, [(PA, "if (isHata409(f) || f === 'INVALID_DECISION') return", "if (f === 'INVALID_DECISION') return")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the classifier", None, None, [(TR, FIRST, "  // control\n" + FIRST)]),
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
