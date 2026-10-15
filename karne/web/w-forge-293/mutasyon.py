#!/usr/bin/env python3
"""W-forge-293 guards (`tests/w-forge-293.test.ts` F1–F5 + w-trial-221 I2, w-tr-onay-168 O2, w-tr-taslak, i18n-parite,
w-details-125) mutation run (Web Blok 293: the trial-end cinematic says Quantum Reforge, KARAR 57 f).
M1–M4 the EN words back to the old name (or a wrong one). M5–M6, M9 the TR words. M7 the TR row unlisted (KARAR 81).
M8 the draft row back. M10 the cinematic stops drawing the key. M11 another row slips into the ledger: the two archive
guards' named exception must not swallow it. M12–M13 TR read 27 #1 (F6): the aria line's old words; back in the ledger after TR read 28 (approved). M7 the same for
goToForge. Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-forge-293/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ}
EN, TR = "src/i18n/en/fx.json", "src/i18n/tr/fx.json"
L, P, D = "src/i18n/tr-onaysiz.json", "src/i18n/tr-pending.json", "karne/web/tr-taslak/fx.json"
C = "src/components/fx/TrialEndCinematic.tsx"
TESTS = ["tests/w-forge-293.test.ts", "tests/w-trial-221.test.ts", "tests/w-tr-onay-168.test.ts", "tests/w-tr-taslak.test.ts",
         "tests/i18n-parite.test.ts", "tests/w-details-125.test.ts"]

MUTATIONS = [
    ("M1", "RED", "aiPlus EN says Forge them again (F1/F3/F5)", [(EN, "Want them back? Reforge them. Your Standard is +", "Want them back? Forge them. Your Standard is +")]),
    ("M2", "RED", "aiZero EN says Forge them again (F1/F3/F5)", [(EN, "Want them back? Reforge them. Your Standard is waiting", "Want them back? Forge them. Your Standard is waiting")]),
    ("M3", "RED", "goToForge EN says the forge again (F1/F3/F5)", [(EN, '"Go to Quantum Reforge"', '"Go to the forge"')]),
    ("M4", "RED", "goToForge EN says Quantum Forge (F1/F3/F5)", [(EN, '"Go to Quantum Reforge"', '"Go to Quantum Forge"')]),
    ("M5", "RED", "goToForge TR back to pending (F2/F5)", [(TR, '  "trialEnd.goToForge": "Quantum Reforge\'a git",\n', ''), (P, '    "throne.burned"\n', '    "throne.burned",\n    "trialEnd.goToForge"\n')]),
    ("M6", "RED", "goToForge TR says Forge'a git (F2/F3/F5)", [(TR, '"Quantum Reforge\'a git"', '"Forge\'a git"')]),
    ("M7", "RED", "goToForge back in the ledger after TR read 28 (F2)", [(L, '{}', '{\n  "fx": [\n    "trialEnd.goToForge"\n  ]\n}')]),
    ("M8", "RED", "the draft row is back (F2, tr-taslak D3)", [(D, '"tr": "Primal Ancient Legendary yakıldı · satıştaki stoğa -21.000.000 key (0,2100 KEYS)"\n  }\n}', '"tr": "Primal Ancient Legendary yakıldı · satıştaki stoğa -21.000.000 key (0,2100 KEYS)"\n  },\n  "trialEnd.goToForge": {\n    "en": "Go to Quantum Reforge",\n    "tr": "Quantum Reforge\'a git"\n  }\n}')]),
    ("M9", "RED", "aiPlus TR says Forge et (F2/F3/F5)", [(TR, "Geri mi istiyorsun? Reforge et. Standard'ın şimdiden", "Geri mi istiyorsun? Forge et. Standard'ın şimdiden")]),
    ("M10", "RED", "the cinematic no longer draws goToForge (F4)", [(C, "{t('trialEnd.goToForge')}", "{t('trialEnd.keepPlaying')}")]),
    ("M11", "RED", "another row slips into the ledger (221 I2, 168 O2)", [(L, '{}', '{\n  "wallet": [\n    "offer.connect"\n  ]\n}')]),
    ("M12", "RED", "aria TR says Deneme {{tier}} again (F6)", [(TR, '"{{tier}} deneme klavyesi açıldı"', '"Deneme {{tier}} açıldı"')]),
    ("M13", "RED", "aria back in the ledger after TR read 28 (F6)", [(L, '{}', '{\n  "fx": [\n    "trialUnlock.aria"\n  ]\n}')]),
    ("C1", "GREEN", "control: a comment in the guard", [("tests/w-forge-293.test.ts", "const IOS_PRESENT = ", "// control\nconst IOS_PRESENT = ")]),
    ("C2", "GREEN", "control: a comment in the cinematic", [(C, "{t('trialEnd.goToForge')}", "{/* control */}{t('trialEnd.goToForge')}")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def plan(edits):
    """Return {file: new text or None (delete)} or None when an edit does not apply exactly once."""
    out = {}
    for f, old, rep in edits:
        p = ROOT / f
        cur = out[f] if f in out else (p.read_text(encoding="utf-8") if p.exists() else None)
        if old is None:
            if cur is not None: return None
            out[f] = rep
        else:
            if cur is None or cur.count(old) != 1: return None
            out[f] = None if rep is None else cur.replace(old, rep)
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
        baks, created = {}, []
        try:
            for f, text in new.items():
                p = ROOT / f
                if p.exists():
                    baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                else:
                    created.append(p)
                if text is None: p.unlink()
                else: p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for p in created:
                if p.exists(): p.unlink()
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "karne/web/tr-taslak"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
