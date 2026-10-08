#!/usr/bin/env python3
"""W-info-101 guards (`tests/w-info-101.test.ts` I1 P1 F1 A1 C1 T1 + w-keys-hane + i18n-parite + web6-tr + w-kaynak-2)
mutation run (Blok 107: Server 101 info mirror, pack line from paket:blurb.<id>, forge language, KARAR 80).
M1 breaks the info mirror (a TR line back, the source commit back). M2 breaks the pack line (a drifted copy, the script
no longer copying the group, the card drawing another key, the DTO's English kept). M3 breaks the forge language (fixed
'en', a lost placeholder, a TR line drifting from the Server, the Master tier rule). M4 breaks the anvil (a code back to
"refused CODE", the Server's words in the wrong language). M5 breaks KARAR 80 (KEYS left back to fmtInt, TR saying
{{short}} twice). Controls (a comment, the same rule written another way) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-tr-info-3 @ 75524aee, Server Blok 101).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-info-101/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-tr-info-3"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "75524aee")}
TRI = "src/i18n/tr/info.json"
SRC = "src/content/info/source.json"
TRP = "src/i18n/tr/paket.json"
AL = "scripts/info-tr-al.ts"
PK = "src/screens/Packs.tsx"
EK = "src/api/ekonomi.ts"
FR = "src/store/forgeRules.ts"
TRF = "src/i18n/tr/forge.json"
CORE = "packages/sk-core/src/rules/forge.ts"
AN = "src/screens/forge/Anvil.tsx"
TP = "src/screens/Transparency.tsx"
TRT = "src/i18n/tr/transparency.json"
TESTS = ["tests/w-info-101.test.ts", "tests/w-keys-hane.test.ts", "tests/i18n-parite.test.ts", "tests/web6-tr.test.ts", "tests/w-kaynak-2.test.ts", "tests/demo-zincir.test.ts", "tests/w-tr-yatirilan.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "TR Arena line back to sanal bakiyeyle", [
        (TRI, "aynı piyasayı aynı yatırılanla oynar", "aynı piyasayı aynı sanal bakiyeyle oynar"),
    ]),
    ("M1b", "RED", "mirror source back to 79694fd9", [
        (SRC, '"commit": "75524aee', '"commit": "79694fd9'),
    ]),
    ("M2a", "RED", "paket copy drifts from the Server (TR blurb)", [
        (TRP, '"blurb.scroll": "Quantum Reforge malzemeleri', '"blurb.scroll": "Quantum Reforge malzemesi'),
    ]),
    ("M2b", "RED", "info-tr-al stops copying paket", [
        (AL, "const UI_COPIES = ['iz', 'paket']", "const UI_COPIES = ['iz']"),
    ]),
    ("M2c", "RED", "Packs card draws another key", [
        (PK, "{tGlobal(`paket:blurb.${pack.id}`)}", "{tGlobal('paket:alt')}"),
    ]),
    ("M2d", "RED", "the parsed pack keeps the DTO's English", [
        (EK, "{ id, name, price, chainFee, buyback, odds, gift } : null", "{ id, name, ...{ blurb }, price, chainFee, buyback, odds, gift } : null"),
    ]),
    ("M3a", "RED", "forge line fixed to English again", [
        (FR, "{ lng: lang, ...params }", "{ lng: 'en', ...params }"),
    ]),
    ("M3b", "RED", "MASTER_LEVEL loses its level", [
        (FR, "line(lang, 'strike.refused.MASTER_LEVEL', { level: b.level })", "line(lang, 'strike.refused.MASTER_LEVEL')"),
    ]),
    ("M3c", "RED", "TR MASTER_TIER drifts from the Server", [
        (TRF, '"{{tier}} Keyboard için önce {{tier}} Master gerekir."', '"{{tier}} klavye için önce {{tier}} Master gerekir."'),
    ]),
    ("M3d", "RED", "Master tier rule off by one", [
        (CORE, "tierIndex(master.tier) < tierIndex(step.to.tier)) return { code: 'MASTER_TIER'", "tierIndex(master.tier) <= tierIndex(step.to.tier)) return { code: 'MASTER_TIER'"),
    ]),
    ("M4a", "RED", "LEGEND_LOST back to refused CODE", [
        (AN, "const PLAIN_BLOCKERS = ['TRIAL', 'MAX', 'MASTER_MISSING', 'LEGEND_LOST'] as const", "const PLAIN_BLOCKERS = ['TRIAL', 'MAX', 'MASTER_MISSING'] as const"),
    ]),
    ("M4b", "RED", "Server words always English", [
        (AN, "return lang.startsWith('tr') ? tr : en\n}\n\n// A refused strike", "return en\n}\n\n// A refused strike"),
    ]),
    ("M4c", "RED", "Server words read for any code", [
        (AN, " || r.details?.blocker !== r.code) return null", ") return null"),
    ]),
    ("M5a", "RED", "KEYS left back to fmtInt", [
        (TP, "left: fmtKeysNumber(Math.round(day.short) * KEY_PER_KEYS, currentLang())", "left: fmtInt(Math.round(day.short), currentLang())"),
    ]),
    ("M5b", "RED", "TR says {{short}} twice again", [
        (TRT, "KEYS'inden {{left}} KEYS dolaşımda kaldı.", "KEYS'inin {{short}} kadarı dolaşımda kaldı."),
    ]),
    ("C1", "GREEN", "control: a comment in forgeRules", [
        (FR, "const NO_COST: StepCost = { gold: 0, usd: 0, key: 0 }\n", "const NO_COST: StepCost = { gold: 0, usd: 0, key: 0 } // (control)\n"),
    ]),
    ("C2", "GREEN", "control: the tier rule written another way", [
        (CORE, "tierIndex(master.tier) < tierIndex(step.to.tier)) return { code: 'MASTER_TIER'", "tierIndex(step.to.tier) > tierIndex(master.tier)) return { code: 'MASTER_TIER'"),
    ]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, env=ENV, capture_output=True, text=True)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True).returncode == 0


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
    ok, line = tests()
    rows.append(f"M0'  {'restored':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
