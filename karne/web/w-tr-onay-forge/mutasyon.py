#!/usr/bin/env python3
"""W-tr-onay-forge guards (`tests/w-tr-onay-forge.test.ts` O1 O2 Y1 + `tests/w-sayi-eki.test.ts` E1 I1 S6 S7 + w-forge-kademe,
i18n-parite, w-tr-pano, dil-kapisi) mutation run (Web Blok 129).
M1 breaks the approved Forge TR (Blok 124), M2 the board.empty draft (the writer does not approve), M3 the TR number
suffix law (S6 live template, S7 gate, iOS ac30b063 probe, the i18next layer), M4 the First Strike "you're in" role.
Controls (a comment in Forge, a comment in ArcadeStage, a new live template WITH its claims) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-tr-tek-cumle @ a527bcc7, Server Blok 118 ⊇ 113).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-tr-onay-forge/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-tr-tek-cumle"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "a527bcc7")}
FTR = "src/i18n/tr/forge.json"
PEND = "src/i18n/tr-pending.json"
FDR = "karne/web/tr-taslak/forge.json"
ADR = "karne/web/tr-taslak/arcadeScreen.json"
ATR = "src/i18n/tr/arcadeScreen.json"
STR = "src/i18n/tr/strike.json"
ST = "src/screens/onboarding/ArcadeStage.tsx"
SE = "src/i18n/sayiEki.ts"
IDX = "src/i18n/index.ts"
TS = "tests/w-sayi-eki.test.ts"
FAIR = "src/screens/forge/Fairness.tsx"
ORS = "src/screens/forge/orsEngel.ts"
FL = "src/screens/forge/ForgeLog.tsx"
TESTS = ["tests/w-tr-onay-forge.test.ts", "tests/w-sayi-eki.test.ts", "tests/w-forge-kademe.test.ts", "tests/i18n-parite.test.ts", "tests/w-tr-pano.test.ts", "tests/dil-kapisi.test.ts"]

ROT = '"fairness.rotatesServer": "{{n}} · her {{every}} atışta yenilenir"'
ROT_SUF = '"fairness.rotatesServer": "{{n}} · her {{every}}\'de yenilenir"'
W0 = "export const W_LIVE: Record<string, { tmpl: string; claims: LiveClaim[] }> = {}"
def wlive(claims):
    return ("export const W_LIVE: Record<string, { tmpl: string; claims: LiveClaim[] }> = {\n"
            "  'forge:fairness.rotatesServer': { tmpl: \"{{n}} · her {{every}}'de yenilenir\", claims: [" + claims + "] },\n}")
GOOD = "[{ n: 1, every: 20 }, \"1 · her 20'de yenilenir\"], [{ n: 1, every: 3 }, \"1 · her 3'te yenilenir\"], [{ n: 1, every: 6 }, \"1 · her 6'da yenilenir\"]"

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "an approved line back to pending (and out of TR)", [(PEND, '"forge": [\n    "fairness.override"\n  ],', '"forge": [\n    "fairness.override",\n    "tier.look.primal"\n  ],'), (FTR, '  "tier.look.primal": "Çatlaklardan kalp atışı gibi atan bir ışık.",\n', '')]),
    ("M1b", "RED", "an approved word changed (kor → kıvılcım)", [(FTR, "her ek yerinden kor sızıyor.", "her ek yerinden kıvılcım sızıyor.")]),
    ("M1c", "RED", "copied, not moved (the draft keeps a line)", [(FDR, '  "fairness.override": {', '  "tier.look.pal": {\n    "en": "It can barely hold what is inside; embers leak from every seam.",\n    "tr": "İçindekini zor tutuyor; her ek yerinden kor sızıyor."\n  },\n  "fairness.override": {')]),
    ("M1d", "RED", "the asked line approved by the writer", [(PEND, '"forge": [\n    "fairness.override"\n  ],', '"forge": [],'), (FTR, '"fairness.match": "{{valid}} / {{checked}} tutuyor",', '"fairness.match": "{{valid}} / {{checked}} tutuyor",\n  "fairness.override": "· {{n}} presenter override",')]),
    ("M1e", "RED", "the log kind back to Keyboard (KARAR 57 d)", [(FTR, '"log.kind.keyboard": "Klavye"', '"log.kind.keyboard": "Keyboard"')]),
    ("M2a", "RED", "the writer approves board.empty (TR bundle, out of pending)", [(PEND, '    "history.winStreak",\n    "board.empty"\n', '    "history.winStreak"\n'), (ATR, '{\n', '{\n  "board.empty": "Henüz kimse sıralanmadı. Tablo oyun sunucusundan gelir.",\n')]),
    ("M2b", "RED", "the draft back to the old proposal", [(ADR, '"Henüz kimse sıralanmadı. Tablo oyun sunucusundan gelir."', '"Henüz sıralanan yok. Tablo oyun sunucusundan gelir."')]),
    ("M3a", "RED", "S6: a live TR template with a suffix, no claims", [(FTR, ROT, ROT_SUF)]),
    ("M3b", "RED", "S6: its claims expect a wrong suffix", [(FTR, ROT, ROT_SUF), (TS, W0, wlive(GOOD.replace("6'da yenilenir", "6'de yenilenir")))]),
    ("M3c", "RED", "S6: only two claims", [(FTR, ROT, ROT_SUF), (TS, W0, wlive(GOOD.rsplit(", [", 1)[0]))]),
    ("M3d", "RED", "S6: the table's template is not the live text", [(FTR, ROT, ROT_SUF), (TS, W0, wlive(GOOD).replace("her {{every}}'de yenilenir\"", "her {{every}}'te yenilenir\""))]),
    ("M3e", "RED", "S6: a stale entry (the line lost its suffix)", [(TS, W0, wlive(GOOD))]),
    ("M3f", "RED", "S7: the live line drawn without its values", [(FTR, ROT, ROT_SUF), (TS, W0, wlive(GOOD)), (FAIR, "t('fairness.rotatesServer', { n: revealed.length, every: items.seed.rotateAt })", "t('fairness.rotatesServer')")]),
    ("M3g", "RED", "S7: a new TR resource read", [(ORS, "export function orsEngelKey(code: string): string {", "export const trProbe = () => import('../../i18n').then((m) => m.resources.tr)\nexport function orsEngelKey(code: string): string {")]),
    ("M3h", "RED", "S7: a postProcess override on a screen", [(FL, "t('log.kind.keyboard')", "t('log.kind.keyboard', { postProcess: [] })")]),
    ("M3i", "RED", "S7: a stale named exception", [(TS, "  'src/i18n/caps.ts': 'reads", "  'src/screens/Forge.tsx': 'gone',\n  'src/i18n/caps.ts': 'reads")]),
    ("M3j", "RED", "the post-processor no longer registered", [(IDX, "  postProcess: [SAYI_EKI],\n", "")]),
    ("M3k", "RED", "the i18next fraction reading broken (I1)", [(SE, "return h.length >= 2 && h[h.length - 1] === 'n' && UNLULER.has(h[h.length - 2])", "return h.length >= 2 && h[h.length - 1] === 'm' && UNLULER.has(h[h.length - 2])")]),
    ("M3l", "RED", "probe pinned back to iOS 117 (86 claims)", [(TS, "const IOS_SHA = 'ac30b063'", "const IOS_SHA = '1c68141c'")]),
    ("M4a", "RED", "youreIn TR bound to the Server queue words", [(STR, '"arcade.youreIn": "İçindesin: {{side}} {{stake}}. Girişten sonra iptal yok."', '"arcade.youreIn": "Sonraki turdasın: {{side}} {{stake}}."')]),
    ("M4b", "RED", "First Strike draws the Arcade queue line", [(ST, "t('strike:arcade.youreIn', {", "t('arcade:icindesin', {")]),
    ("C1", "GREEN", "control: a comment in ForgeLog", [(FL, "import { Info } from '../../components/info/Info'", "// control\nimport { Info } from '../../components/info/Info'")]),
    ("C2", "GREEN", "control: a comment in ArcadeStage", [(ST, "import { useNavigate } from '@tanstack/react-router'", "// control\nimport { useNavigate } from '@tanstack/react-router'")]),
    ("C3", "GREEN", "control: a new live template WITH its claims, drawn with values", [(FTR, ROT, ROT_SUF), (TS, W0, wlive(GOOD))]),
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
