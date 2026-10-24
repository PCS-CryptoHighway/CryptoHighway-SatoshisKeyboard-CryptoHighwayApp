#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-soz-449 guards (the info mirror pins w-ayna-146/180/213, w-boards-104, w-crowd-325, w-kaynak-2, w-rol-322,
w-tr-klavye-128, web6-tr, w-kesme-330 K3, w-soz-436 H2-2 and i18n-parite) mutation run (Web Blok 449-W: the ⓘ mirror and ors at Server
origin/sk 5453afec, Blok 426, KARAR 123 S2, approval 94-S).
Every mutation runs twice: no SK_SERVER_REF and SK_SERVER_REF=5453afec. RED = either run red.
M1 ors:durum.kapali back to «reforge'u». M2 an info line back (strike.offer.how.3 «strike'ın»). M3 source.json back to
ebdff89a. M4 w-rol-322 forgets transparency.stock.how.0 among the rewrites. M5 w-soz-436 H2-2 asks the reverse ancestry.
Controls stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server; refs are commit ids).
Usage: python3 karne/web/w-soz-449/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SERVER = os.environ.get("SK_SERVER_DIR", str((ROOT / ".." / "Server").resolve()))
if not (Path(SERVER) / ".git").exists():
    print(f"NOT MEASURED - no Server checkout at SK_SERVER_DIR ({SERVER})"); sys.exit(2)
ENV = {k: v for k, v in {**os.environ, "SK_SERVER_DIR": SERVER}.items() if k != "SK_SERVER_REF"}
ENVS = [("default", ENV), ("5453afec", {**ENV, "SK_SERVER_REF": "5453afec"})]
ORS, INFO, SRC, ROL, S436 = "src/i18n/tr/ors.json", "src/i18n/tr/info.json", "src/content/info/source.json", "tests/w-rol-322.test.ts", "tests/w-soz-436.test.ts"
TESTS = ["tests/w-ayna-146.test.ts", "tests/w-ayna-180.test.ts", "tests/w-ayna-213.test.ts", "tests/w-boards-104.test.ts", "tests/w-crowd-325.test.ts", "tests/w-kaynak-2.test.ts", ROL, "tests/w-tr-klavye-128.test.ts", "tests/web6-tr.test.ts", "tests/i18n-parite.test.ts", "tests/w-kesme-330.test.ts", S436]

MUTATIONS = [
    ("M1", "RED", "ors:durum.kapali back to reforge'u (parity, ors copies)", [(ORS, "Klavye reforge işlemi bu hesapta açık değil.", "Klavye reforge'u bu hesapta açık değil.")]),
    ("M2", "RED", "strike.offer.how.3 back to strike'ın (mirror --check)", [(INFO, "İlk vuruşun kazanırsan +50 gold", "İlk strike'ın kazanırsan +50 gold")]),
    ("M3", "RED", "source.json back to ebdff89a (mirror pins)", [(SRC, '"ref": "5453afec"', '"ref": "ebdff89a"'), (SRC, '"commit": "5453afec72a1084d8e6a216e632c4433d61d1a20"', '"commit": "ebdff89ab692e5af16e84e81ac3762250b71dfc0"')]),
    ("M4", "RED", "w-rol-322 forgets transparency.stock.how.0 (R4b, R4c)", [(ROL, ", 'strike.trial.how.3', 'transparency.stock.how.0']", ", 'strike.trial.how.3']")]),
    ("M5", "RED", "w-soz-436 H2-2 asks the reverse ancestry", [(S436, "'--is-ancestor', S436, pin]", "'--is-ancestor', pin, S436]")]),
    ("C1", "GREEN", "control: a comment in w-rol-322", [(ROL, "const PIN_322 = ", "// control\nconst PIN_322 = ")]),
]


def tests():
    lines, ok = [], True
    for tag, env in ENVS:
        r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL)
        ok = ok and r.returncode == 0
        lines.append(tag + ": " + next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?"))
    return ok, " · ".join(lines)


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
    rows.append(f"M0   {'base':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:62} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:62} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':62} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
