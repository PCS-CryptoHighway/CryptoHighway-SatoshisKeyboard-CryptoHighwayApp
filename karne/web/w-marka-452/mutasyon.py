#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-marka-452 guards (`tests/w-yas-parite-452.test.ts` Y1-Y5, `tests/w-marka-452.test.ts` M1/M2/B1, `tests/urun-yuzeyi.test.ts`)
mutation run (Web Blok 452: KARAR 22 / 90 brand names, battery mode word, KARAR 97 age format parity with iOS 383 / RN 389).
Y-A fmtAgoT loses the non-finite guard. Y-B the EN hour unit without its space. Y-C a day tier comes back. Y-D the TR
minute unit. Y-E a table row edited in the guard (iOS / RN agreement). Y-F minutes not zero-padded.
K-A Metaplex leaves the brand pattern. K-B an EN toast says Metaplex again. K-C the token card's Jupiter keep comes back.
K-D the token label says Jupiter. K-E an EN battery says Play. K-F an EN battery says Craft.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Siblings: SK_IOS_DIR (default ../IOS), SK_RN_DIR (default ../RN), SK_SERVER_DIR (default ../Server); pins are commit ids.
Usage: python3 karne/web/w-marka-452/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
AGO, CE, CT, MAP = "src/i18n/ago.ts", "src/i18n/en/common.json", "src/i18n/tr/common.json", "src/i18n/surface-map.json"
Y, M = "tests/w-yas-parite-452.test.ts", "tests/w-marka-452.test.ts"
TESTS = [Y, M, "tests/urun-yuzeyi.test.ts"]
GUARD = "const s = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0"
HM = "return t('common:ago.hm', { h: Math.floor(m / 60), m: (m % 60).toString().padStart(2, '0') })"
KEEP_TR = '    "tr": {\n      "info:arcade.page.tradeoffs.2"'

MUTATIONS = [
    ("Y-A", "RED", "fmtAgoT loses the non-finite guard (Y2)", [(AGO, GUARD, "const s = Math.max(0, Math.floor(ms / 1000))")]),
    ("Y-B", "RED", "the EN hour unit without its space (Y1)", [(CE, '"ago.hm": "{{h}}h {{m}}m"', '"ago.hm": "{{h}}h{{m}}m"')]),
    ("Y-C", "RED", "a day tier comes back (Y1, Y3)", [(AGO, "  return t('common:ago.hm'", "  if (m >= 1440) return `${Math.floor(m / 1440)}d`\n  return t('common:ago.hm'")]),
    ("Y-D", "RED", "the TR minute unit (Y1)", [(CT, '"ago.m": "{{m}} dk"', '"ago.m": "{{m}} dak"')]),
    ("Y-E", "RED", "a table row edited in the guard (Y1, Y4, Y5)", [(Y, "[111900, '31h 05m', '31 sa 05 dk'],", "[111900, '31h 5m', '31 sa 5 dk'],")]),
    ("Y-F", "RED", "minutes not zero-padded (Y1)", [(AGO, HM, "return t('common:ago.hm', { h: Math.floor(m / 60), m: (m % 60).toString() })")]),
    ("K-A", "RED", "Metaplex leaves the brand pattern (M1)", [(MAP, "|WalletConnect|Metaplex)", "|WalletConnect)")]),
    ("K-B", "RED", "an EN toast says Metaplex again (M1, surface)", [("src/i18n/en/lfk.json", '"toast.minted": "Minted as a Core NFT"', '"toast.minted": "Minted as a Metaplex Core NFT"')]),
    ("K-C", "RED", "the token card's Jupiter keep comes back (M2)", [(MAP, KEEP_TR, '    "tr": {\n      "terminalScreen:token.verified": { "why": "dataSource", "allow": ["Jupiter verified"] },\n      "info:arcade.page.tradeoffs.2"')]),
    ("K-D", "RED", "the token label says Jupiter (M2, surface)", [("src/i18n/en/terminalScreen.json", '"token.verified": "Swap-router verified"', '"token.verified": "Jupiter verified"')]),
    ("K-E", "RED", "an EN battery says Play (B1)", [("src/i18n/en/liveTerminal.json", '"battery.play": "Fun battery"', '"battery.play": "Play battery"')]),
    ("K-F", "RED", "an EN battery says Craft (B1)", [("src/i18n/en/liveAccount.json", '"sol.craftFee": "Ranked battery fee"', '"sol.craftFee": "Craft battery fee"')]),
    ("C1", "GREEN", "control: a comment in the age guard", [(Y, "const IOS_SHA = ", "// control\nconst IOS_SHA = ")]),
    ("C2", "GREEN", "control: a comment in fmtAgoT", [(AGO, "export function fmtAgoT", "// control\nexport function fmtAgoT")]),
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
