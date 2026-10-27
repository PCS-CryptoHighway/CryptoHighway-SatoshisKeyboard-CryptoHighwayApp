#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-reforge-493 guard (`tests/w-reforge-493.test.ts` R1-R5) mutation run (Web Blok 493: KARAR 57 f, the screen is
QUANTUM REFORGE and the act reforge on the web too).
R-A nav says FORGE again. R-B a TR live row says "forge KEYS'i" again. R-C an EN vote line says "forge KEYS".
R-D the trial end says "the forge". R-E an ⓘ content line (sheet-labels) gains a bare forge.
R-F an sk-core prose literal says "first forge". R-G a store literal says "Nothing to forge.".
R-H the agent forgets "reforge" (regex). R-I the help line says "open forge" (pin).
R-J a TR week task says Forge.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-reforge-493/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
G = "tests/w-reforge-493.test.ts"
TESTS = [G]
AG = "packages/sk-core/src/rules/agent.ts"

MUTATIONS = [
    ("R-A", "RED", "nav says FORGE again (R1, R3)", [("src/i18n/en/appbar.json", '"nav.forge": "QUANTUM REFORGE"', '"nav.forge": "FORGE"')]),
    ("R-B", "RED", "a TR live row says forge KEYS'i (R1, R3)", [("src/i18n/tr/liveForge.json", "Klavyelerin reforge KEYS'i", "Klavyelerin forge KEYS'i")]),
    ("R-C", "RED", "an EN vote line says forge KEYS (R1)", [("src/i18n/en/community.json", "your keyboards have no reforge KEYS. Lock", "your keyboards have no forge KEYS. Lock")]),
    ("R-D", "RED", "the trial end says the forge (R1, R3)", [("src/i18n/en/terminalScreen.json", "gone back to the Quantum Reforge.", "gone back to the forge.")]),
    ("R-E", "RED", "an info override gains a bare forge (R1)", [("src/content/info/sheet-labels.json", '{\n  "note":', '{\n  "w493probe": "Back to the forge",\n  "note":')]),
    ("R-F", "RED", "an sk-core literal says first forge (R2)", [("packages/sk-core/src/rules/growth.ts", "'Do your first reforge'", "'Do your first forge'")]),
    ("R-G", "RED", "a store literal says Nothing to forge (R2)", [("src/store/store.ts", "'Nothing to reforge.'", "'Nothing to forge.'")]),
    ("R-H", "RED", "the agent forgets reforge (R4)", [(AG, r"words: /\b(?:re)?forge\b|\banvil\b/", r"words: /\bforge\b|\banvil\b/")]),
    ("R-I", "RED", "the help line says open forge (R3)", [("src/i18n/tr/agent.json", "ranked · open reforge", "ranked · open forge")]),
    ("R-J", "RED", "a TR week task says Forge (R1)", [("src/i18n/tr/liveGrowth.json", '"week.task.2": "Reforge"', '"week.task.2": "Forge"')]),
    ("C1", "GREEN", "control: a comment in the guard", [(G, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment saying forge in sk-core", [("packages/sk-core/src/rules/growth.ts", "export const QUESTS", "// the forge (control: a comment)\nexport const QUESTS")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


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
