#!/usr/bin/env python3
"""W-ns-ayrim guards (`tests/w-ns-ayrim.test.ts` N1 R1 R2 L1 S1 C1 · `tests/w-boards-393.test.ts` B1 B2 ·
`tests/w-duel-yatirilan.test.ts` G1 G2 + i18n-parite, w-boards-104, w-87-ayna, w-tr-pano, w-tr-motor-toast,
w-sunucu-deger, w-tr-ek) mutation run (Blok 114: Server arcade/events/terminal copies, Leaderboards chip rows at 393,
the duel stake word in the agent glossary).
M1 breaks the copies and the one-role rule (a drifted copy, the script or the parity list dropping a group, a moved
line back in a screen namespace, a label helper pointing at a web key or the wrong side, a screen back on the Server
group name, the crypto header back on two web lines, a placeholder pair back on the web key). M2 breaks the chip rows
(no wrap, a chip breaking its label, the group box growing). M3 brings "bakiye" back for the duel stake.
Controls (a comment, the same map in another order) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-keys-hane @ 67f42daf, Server Blok 105).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-ns-ayrim/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-keys-hane"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "67f42daf")}
TRA = "src/i18n/tr/arcade.json"
ENT = "src/i18n/en/terminalScreen.json"
AL = "scripts/info-tr-al.ts"
PAR = "tests/i18n-parite.test.ts"
SL = "src/screens/serverLabels.ts"
EV = "src/screens/Events.tsx"
AR = "src/screens/Arcade.tsx"
TC = "src/screens/terminal/TokenCard.tsx"
LB = "src/screens/Leaderboards.tsx"
AG = "src/i18n/tr/agent.json"
ARN = "src/i18n/tr/arena.json"
TESTS = ["tests/w-ns-ayrim.test.ts", "tests/w-boards-393.test.ts", "tests/w-duel-yatirilan.test.ts", "tests/i18n-parite.test.ts", "tests/w-boards-104.test.ts", "tests/w-87-ayna.test.ts", "tests/w-tr-pano.test.ts", "tests/w-tr-motor-toast.test.ts", "tests/w-sunucu-deger.test.ts", "tests/w-tr-ek.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "arcade copy drifts from the Server (TR up)", [(TRA, '"up": "YUKARI",', '"up": "YUKARI ▲",')]),
    ("M1b", "RED", "info-tr-al stops copying terminal", [(AL, "'kesimKayit', 'arcade', 'events', 'terminal']", "'kesimKayit', 'arcade', 'events']")]),
    ("M1c", "RED", "parity list drops events", [(PAR, "'cip', 'events', 'iz'", "'cip', 'iz'")]),
    ("M1d", "RED", "a moved line is back in terminalScreen", [(ENT, '{\n  "mode.fun": "FUN",', '{\n  "order.side": "SIDE",\n  "mode.fun": "FUN",')]),
    ("M1e", "RED", "stop-loss reason points at a web key", [(SL, "'stop-loss': 'terminal:sebep.sl',", "'stop-loss': 'terminalScreen:history.reason.stop-loss',")]),
    ("M1f", "RED", "Events yes/no swapped", [(SL, "side === 'yes' ? 'events:evet' : 'events:hayir'", "side === 'yes' ? 'events:hayir' : 'events:evet'")]),
    ("M1g", "RED", "Arcade side back on a web key", [(SL, "`arcade:${side}`", "`arcadeScreen:side.${side}`")]),
    ("M1h", "RED", "Events screen back on the Server group name", [(EV, "useTranslation('eventsScreen')", "useTranslation('events')")]),
    ("M1i", "RED", "crypto header back on a web line", [(EV, "m.category === 'crypto' ? t('events:kategori') :", "m.category === 'crypto' ? t('eventsScreen:category.economics') :")]),
    ("M1j", "RED", "a placeholder pair back on the web key", [(AR, "t('arcade:kilit', { p1:", "t('arcadeScreen:pool.locks', { time:")]),
    ("M1k", "RED", "token card title on a web key", [(TC, "t('terminal:jeton.baslik', { p1:", "t('terminalScreen:token.title', { market:")]),
    ("M2a", "RED", "lane row stops wrapping", [(LB, '<div className="flex flex-wrap gap-1">', '<div className="flex gap-1">')]),
    ("M2b", "RED", "lane chip may break its label", [(LB, "whitespace-nowrap rounded-sm border px-2.5", "rounded-sm border px-2.5")]),
    ("M2c", "RED", "group box grows to its row", [(LB, 'className="min-w-0 max-w-full"', 'className="max-w-full"')]),
    ("M2d", "RED", "period row stops wrapping", [(LB, "mb-3 flex flex-wrap items-center gap-1", "mb-3 flex items-center gap-1")]),
    ("M3a", "RED", "glossary back on bakiye", [(AG, "aynı piyasa ve aynı yatırılanla", "aynı piyasa ve bakiyede")]),
    ("M3b", "RED", "Arena rule back on bakiye", [(ARN, "aynı piyasa ve aynı yatırılan {{balance}}", "aynı piyasa ve aynı bakiye {{balance}}")]),
    ("C1", "GREEN", "control: a comment in serverLabels", [(SL, "export const closeReasonKey", "// control\nexport const closeReasonKey")]),
    ("C2", "GREEN", "control: the reason map in another order", [(SL, "  manual: 'terminal:sebep.manual',\n  liquidation: 'terminal:sebep.liquidation',", "  liquidation: 'terminal:sebep.liquidation',\n  manual: 'terminal:sebep.manual',")]),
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
