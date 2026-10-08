#!/usr/bin/env python3
"""W-events-strike guards (`tests/w-events-strike.test.ts` E1 E2 S1 S2 + i18n-parite, i18n-d1, w-ns-ayrim) mutation
run (Blok 116: the crypto event detail line in the catalog with its TR, the Strike arcade round on the Server arcade
lines). M1 breaks the detail line (the raw sk-core field back, TR = EN, the key pending, `events:soru` wired). M2 breaks
the one-role rule in Strike (a moved line back in strike EN or TR, a Server key the stage stops drawing, the side
button on the wrong word, the desk label on another key, the lock → close line back on a literal).
Controls (a comment, another TR wording of the detail) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-keys-hane @ 67f42daf, Server Blok 105).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-events-strike/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-keys-hane"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "67f42daf")}
EV = "src/screens/Events.tsx"
EVT = "src/i18n/tr/eventsScreen.json"
PEN = "src/i18n/tr-pending.json"
ST = "src/screens/onboarding/ArcadeStage.tsx"
SEN = "src/i18n/en/strike.json"
STR = "src/i18n/tr/strike.json"
TESTS = ["tests/w-events-strike.test.ts", "tests/i18n-parite.test.ts", "tests/i18n-d1.test.ts", "tests/w-ns-ayrim.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "crypto card back on the raw sk-core detail", [(EV, "{m.category === 'crypto' ? t('market.cryptoDetail') : m.detail}", "{m.detail}")]),
    ("M1b", "RED", "detail TR is the English sentence", [(EVT, '"market.cryptoDetail": "Kapanıştaki Binance fiyatıyla çözülür.",', '"market.cryptoDetail": "Resolves with the Binance price at the close.",')]),
    ("M1c", "RED", "detail key listed as pending", [(PEN, '"eventsScreen": [\n    "list.loading"', '"eventsScreen": [\n    "list.loading",\n    "market.cryptoDetail"')]),
    ("M1d", "RED", "events:soru wired before its TR order is fixed", [(EV, '<h2 className="mt-1 text-sm font-bold text-amber">{m.title}</h2>', '<h2 className="mt-1 text-sm font-bold text-amber">{m.line ? t(\'events:soru\', { p1: m.title }) : m.title}</h2>')]),
    ("M2a", "RED", "a moved line back in strike EN", [(SEN, '"arcade.entry":', '"arcade.winning": "Winning right now",\n  "arcade.entry":')]),
    ("M2b", "RED", "a moved line back in strike TR (upper case)", [(STR, '"arcade.entry":', '"arcade.now": "ŞİMDİ",\n  "arcade.entry":')]),
    ("M2c", "RED", "stage stops drawing the Server losing line", [(ST, "t('arcade:kaybediyor')", "t('strike:arcade.locking')")]),
    ("M2d", "RED", "side button on the wrong Server word", [(ST, "`▲ ${t('arcade:up')}`", "`▲ ${t('arcade:down')}`")]),
    ("M2e", "RED", "desk label NOW drawn from another key", [(ST, "{t('arcade:simdi')}", "{t('arcade:sen')}")]),
    ("M2f", "RED", "lock → close line back on a web literal", [(ST, "{t('arcade:kilitten', { p1:", "{t('strike:arcade.entry', { p1:")]),
    ("M2g", "RED", "the side word no longer through arcadeSideKey", [(ST, "side: t(arcadeSideKey(entry.side)), stake:", "side: entry.side, stake:")]),
    ("M2h", "RED", "side label may break onto two lines again", [(ST, 'className="whitespace-nowrap text-xl tracking-[0.2em] sm:tracking-[0.25em]"', 'className="text-xl tracking-[0.25em]"')]),
    ("C1", "GREEN", "control: a comment in the stage", [(ST, "function PoolBar(", "// control\nfunction PoolBar(")]),
    ("C2", "GREEN", "control: another TR wording of the detail", [(EVT, '"market.cryptoDetail": "Kapanıştaki Binance fiyatıyla çözülür.",', '"market.cryptoDetail": "Kapanış anındaki Binance fiyatıyla çözülür.",')]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def main():
    rows = []
    ok, line = tests()
    rows.append(f"M0   {'base':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        files = sorted({f for f, _, _ in edits})
        texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in files}
        new = dict(texts)
        applied = True
        for f, old, rep in edits:
            if new[f].count(old) != 1:
                applied = False; break
            new[f] = new[f].replace(old, rep)
        if not applied:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); continue
        baks = {}
        try:
            for f in files:
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(new[f], encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
