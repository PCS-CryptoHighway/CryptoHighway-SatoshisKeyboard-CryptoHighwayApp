#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-rol-322 guards (`tests/w-rol-322.test.ts` R1–R4 + price-feed, w-trial-221 I2, w-tr-onay-168 O2 and the mirror pins
w-ayna-146, w-boards-104, web6-tr, w-tr-klavye-128) mutation run (Web Blok 322, KARAR 110 L4).
M1–M3 the offline capsule's words back (EN "last price", TR "son fiyat" / "son bilinen"). M4–M6 settled/realized PnL
back to "Kapanmış" / "Gerçekleşmiş" / "gerçekleşen". M7 a row TR read 41 approved goes back into the empty ledger.
M8 another row slips into the ledger (no named exception is left to swallow it; LATER_ROWS is gone, TR read 41). M9–M12 the ⓘ mirror: a curly ’ back in
TR or EN, a word changed by hand, source.json back to 220571a1. M13–M14 the screens stop drawing the keys. M15 the
241 exception goes stale (the web holds 241's line). M16 the role guard's breadth: a web-owned TR line says
"Gerçekleşmiş PnL". M17–M19 KARAR 91 on the web's own ⓘ overrides (orkestra eki):
a curly ’ back in EN or TR, an EN word changed by hand. Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Server: SK_SERVER_DIR (default ../Server-180, any worktree of the Server repo; the pins are commit ids).
Usage: python3 karne/web/w-rol-322/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SERVER = os.environ.get("SK_SERVER_DIR", str((ROOT / ".." / "Server-180").resolve()))
if not (Path(SERVER) / ".git").exists():
    print(f"NOT MEASURED - no Server checkout at SK_SERVER_DIR ({SERVER})"); sys.exit(2)
ENV = {**os.environ, "SK_SERVER_DIR": SERVER}
ENS, TRS = "src/i18n/en/terminalScreen.json", "src/i18n/tr/terminalScreen.json"
TRT, TRG, TRM = "src/i18n/tr/liveTerminal.json", "src/i18n/tr/liveGrowth.json", "src/i18n/tr/m4.json"
ENI, TRI, SRC = "src/i18n/en/info.json", "src/i18n/tr/info.json", "src/content/info/source.json"
L = "src/i18n/tr-onaysiz.json"
OV = "src/content/info/web-overrides.json"
CHART, GROWTH = "src/screens/terminal/PriceChart.tsx", "src/content/info/live/growth.ts"
TESTS = ["tests/w-rol-322.test.ts", "tests/price-feed.test.ts", "tests/w-trial-221.test.ts", "tests/w-tr-onay-168.test.ts",
         "tests/w-ayna-146.test.ts", "tests/w-boards-104.test.ts", "tests/web6-tr.test.ts", "tests/w-tr-klavye-128.test.ts"]

MUTATIONS = [
    ("M1", "RED", "EN capsule says last price again (R1a, price-feed)", [(ENS, '"· last seen ${{price}} · {{age}} ago"', '"· last price ${{price}} · {{age}} ago"')]),
    ("M2", "RED", "TR capsule says son fiyat again (R1a, R1c)", [(TRS, '"· son görülen ${{price}} · {{age}} önce"', '"· son fiyat ${{price}} · {{age}} önce"')]),
    ("M3", "RED", "TR capsule says son bilinen (R1a)", [(TRS, '"· son görülen ${{price}} · {{age}} önce"', '"· son bilinen ${{price}} · {{age}} önce"')]),
    ("M4", "RED", "settled TR back to Kapanmış PnL (R2a, R2c)", [(TRT, '"Sonuçlanmış PnL"', '"Kapanmış PnL"')]),
    ("M5", "RED", "settled TR says Gerçekleşmiş PnL (R2a, R2c)", [(TRT, '"Sonuçlanmış PnL"', '"Gerçekleşmiş PnL"')]),
    ("M6", "RED", "realizedToday TR back to Bugün gerçekleşen (R2a, R2c)", [(TRG, '"Bugün sonuçlanan"', '"Bugün gerçekleşen"')]),
    ("M7", "RED", "a TR read 41 row back in the empty ledger (R3, 221 I2, 168 O2)", [(L, '{}', '{\n  "liveTerminal": [\n    "events.settled"\n  ]\n}')]),
    ("M8", "RED", "another row slips into the empty ledger (R3, 221 I2, 168 O2)", [(L, '{}', '{\n  "wallet": [\n    "offer.connect"\n  ]\n}')]),
    ("M20", "RED", "the named exception comes back in the helper (R3)", [("tests/helpers/tr-onay.ts", "const record41 = ", "export const LATER_ROWS: readonly string[] = []\nconst record41 = ")]),
    ("M9", "RED", "TR mirror line takes the curly ’ back (R4a-c, --check pins)", [(TRI, "Satoshi's Keyboard Standard +0'ı, kuşanılmış", "Satoshi’s Keyboard Standard +0'ı, kuşanılmış")]),
    ("M10", "RED", "TR mirror line edited by hand (R4b, R4c, --check pins)", [(TRI, "Satoshi's Keyboard Standard +0'ı, kuşanılmış", "Satoshi's Keyboard Standard +0'ı, kuşanılı")]),
    ("M11", "RED", "EN mirror line takes the curly ’ back (R4a, --check pins)", [(ENI, "Satoshi's Keyboard follows the same rule", "Satoshi’s Keyboard follows the same rule")]),
    ("M12", "RED", "source.json back to 220571a1 (R4d, pins)", [(SRC, '"commit": "02904ccb4e779fdff1ce30b79215ca9906a538de"', '"commit": "220571a1f39d72899c4104c0201aae1e2627a17b"')]),
    ("M13", "RED", "PriceChart stops drawing lastPrice (R1d, price-feed)", [(CHART, "t('chart.offline.lastPrice', {", "t('chart.offline.noPrice', {")]),
    ("M14", "RED", "the growth row stops reading realizedToday (R2b)", [(GROWTH, "[L('manip.realizedToday'), ", "[L('manip.virtualDollars'), ")]),
    ("M15", "RED", "the web holds 241's trial line: the exception is stale (R4c)", [(TRI, "Tasarım, henüz oyunda değil: 10. dakikada Ancient, 20. dakikada Legendary'li 30 dakikalık deneme.", "Uyanıştan sonra 30 dakikalık deneme ayrı deneme klavyeleriyle başlar: Paragon hemen, Ancient 10. dakikada, Legendary 20. dakikada.")]),
    ("M16", "RED", "a web-owned TR line says Gerçekleşmiş PnL (R2c)", [(TRM, '"İşlem gerçekleşmedi: {{why}}."', '"Gerçekleşmiş PnL: {{why}}."')]),
    ("M17", "RED", "an EN override takes the curly ’ back (R5a, R5b, R4a, --check pins)", [(OV, "this web build doesn't read them yet, so the list stays empty", "this web build doesn’t read them yet, so the list stays empty")]),
    ("M18", "RED", "an EN override's words change beyond the apostrophe (R5b, --check pins)", [(OV, "this web build doesn't read them yet, so the list stays empty", "this web build does not read them yet, so the list stays empty")]),
    ("M19", "RED", "a TR override takes the curly ’ (R5a, R5b)", [(OV, "sunucu onları Binance'ten okur", "sunucu onları Binance’ten okur")]),
    ("C1", "GREEN", "control: a comment in the guard", [("tests/w-rol-322.test.ts", "const SK_PIN = ", "// control\nconst SK_PIN = ")]),
    ("C2", "GREEN", "control: a comment in the chart", [(CHART, "{quote ? t('chart.offline.lastPrice'", "{/* control */}{quote ? t('chart.offline.lastPrice'")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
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
