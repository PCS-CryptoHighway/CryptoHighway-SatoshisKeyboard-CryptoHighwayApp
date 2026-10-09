#!/usr/bin/env python3
"""W-kucuk-173 guards (`tests/w-kucuk-173.test.ts` C/T/F + demo-zincir, w-kucuk-161, w-d1-baglama, sk-core perps/trade-log)
mutation run (Web Blok 173: the pack refusal's account word, ⓘ forge.trial on the Forge picker, sk-core fee fixtures).
M1–M2 the account word. M3–M6 the ⓘ button (gone, always on, inside the row button, forge.nft opened). M7–M8 a fee
number written back. Controls (comments) must stay GREEN. Runs against SK_SERVER_DIR/SK_SERVER_REF (default
../Server-146 @ 6e300d8a). An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated
tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-kucuk-173/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-146"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "6e300d8a")}
S = "src/store/store.ts"
P = "src/screens/forge/ItemPicker.tsx"
PERPS, LOG = "packages/sk-core/tests/perps.test.ts", "packages/sk-core/tests/trade-log.test.ts"
TESTS = ["tests/w-kucuk-173.test.ts", "tests/demo-zincir.test.ts", "tests/w-kucuk-161.test.ts", "tests/w-d1-baglama.test.ts", PERPS, LOG]
TRIAL = "{t('picker.badge.trial')} <Info id=\"forge.trial\" />"

MUTATIONS = [
    ("M1", "RED", "the pack refusal says wallet again (C1/C2)", [(S, "'Connect your account to open packs.'", "'Connect a wallet to open packs.'")]),
    ("M2", "RED", "the pack refusal loses its gate wording (C2)", [(S, "'Connect your account to open packs.'", "'Sign in to open packs.'")]),
    ("M3", "RED", "ⓘ forge.trial gone (T1/T4)", [(P, TRIAL, "{t('picker.badge.trial')}")]),
    ("M4", "RED", "ⓘ forge.trial on every list (T2)", [(P, "{items.keyboards.some((k) => k.trialEndsAt != null) && (", "{items.keyboards.length >= 0 && (")]),
    ("M5", "RED", "ⓘ inside the row button (T3)", [(P, "      <span className=\"flex w-10 shrink-0 justify-center\">{icon}</span>", "      <span className=\"flex w-10 shrink-0 justify-center\">{icon}</span>\n      <Info id=\"forge.trial\" />")]),
    ("M6", "RED", "ⓘ forge.nft opened on the heading (T5, demo-zincir)", [(P, "<span>{t('ors:secici.klavyeler')}</span>", "<span>{t('ors:secici.klavyeler')} <Info id=\"forge.nft\" /></span>")]),
    ("M7", "RED", "perps fixture writes 6 bps again (F1)", [(PERPS, "const BTC = MARKET_BY_ID.BTC\n", "const BTC = { ...MARKET_BY_ID.BTC, openFeeBps: 6, closeFeeBps: 6 }\n")]),
    ("M8", "RED", "trade-log fixture writes its own fee (F1)", [(LOG, "const SOL = MARKET_BY_ID.SOL\n", "const SOL = { ...MARKET_BY_ID.SOL, closeFeeBps: 10 }\n")]),
    ("C1", "GREEN", "control: a comment in the picker", [(P, "// Why the server will not take", "// control\n// Why the server will not take")]),
    ("C2", "GREEN", "control: a comment in the store", [(S, "      openPack: ({ packId, currency, gift, now }) => {", "      // control\n      openPack: ({ packId, currency, gift, now }) => {")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "karne/web/tr-taslak", "karne/web/tr-onay-168"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
