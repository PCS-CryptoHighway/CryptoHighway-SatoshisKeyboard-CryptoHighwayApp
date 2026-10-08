#!/usr/bin/env python3
"""W-boards-104 guards (`tests/w-boards-104.test.ts` N1 R1 R2 L1 K1 S1 C1 · `tests/w-sayi-eki.test.ts` E1 E2 E3 ·
`tests/w-forge-kademe.test.ts` T1 T2 T3 + i18n-parite, info, w-tahta-odul, w-tr-pano, w-tr-ayna, w-info-101,
ilerleme-sunucu) mutation run (Blok 112: Server 104 boards/kesimKayit copies, TR number suffix, Forge tier looks).
M1 breaks the copies and the one-role rule (a drifted copy, the script or the parity list dropping a group, a label
map pointing at a key the Server does not have, a screen drawing the record's own label, the no-reward line back on
another key, the saved-notice migration gone, a retired key back, the reward placeholders swapped). M2 breaks the
number suffix (hardening, the layer not registered, the raw line not passed, the fraction structure). M3 breaks the
tier looks (the line fixed to English, the ladder drawing a name instead, a pending key dropped, the English changed).
Controls (a comment, the same map written in another order) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-i18n-boards @ 4636f503, Server Blok 104).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-boards-104/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-i18n-boards"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "4636f503")}
TRB = "src/i18n/tr/boards.json"
ENL = "src/i18n/en/leaderboards.json"
AL = "scripts/info-tr-al.ts"
PAR = "tests/i18n-parite.test.ts"
LL = "src/screens/leaderboardLabels.ts"
PR = "src/screens/Profile.tsx"
NT = "src/store/noticeText.ts"
ST = "src/store/store.ts"
BR = "src/screens/boardRewardText.ts"
SE = "src/i18n/sayiEki.ts"
IX = "src/i18n/index.ts"
TPAL = "src/components/keyboard/tierPalette.ts"
TL = "src/screens/forge/TierLadder.tsx"
PEN = "src/i18n/tr-pending.json"
ENF = "src/i18n/en/forge.json"
TESTS = ["tests/w-boards-104.test.ts", "tests/w-sayi-eki.test.ts", "tests/w-forge-kademe.test.ts", "tests/i18n-parite.test.ts", "tests/info.test.ts", "tests/w-tahta-odul.test.ts", "tests/w-tr-pano.test.ts", "tests/w-tr-ayna.test.ts", "tests/w-info-101.test.ts", "tests/ilerleme-sunucu.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "boards copy drifts from the Server (TR lane)", [
        (TRB, '"kulvar.manip": "Manipülasyon",', '"kulvar.manip": "Manipülasyon modu",'),
    ]),
    ("M1b", "RED", "info-tr-al stops copying kesimKayit", [
        (AL, "const UI_COPIES = ['iz', 'paket', 'boards', 'kesimKayit']", "const UI_COPIES = ['iz', 'paket', 'boards']"),
    ]),
    ("M1c", "RED", "parity list drops boards", [
        (PAR, "'birim', 'boards', 'bolum'", "'birim', 'bolum'"),
    ]),
    ("M1d", "RED", "unrewarded group points at a key the Server lacks", [
        (LL, "unrewarded: 'odulsuz' }", "unrewarded: 'unrewarded' }"),
    ]),
    ("M1e", "RED", "Profile best finish draws the record's own label", [
        (PR, "${cutoffLaneLabel(bestLine.lane, bestLine.label)}", "${bestLine.label}"),
    ]),
    ("M1f", "RED", "no-reward body back on another key", [
        (NT, "body: msg('kesimKayit:odulYok')", "body: msg('growth:notify.reward.none')"),
    ]),
    ("M1g", "RED", "saved-notice migration forgets the old key", [
        (ST, "{ 'growth:notify.reward.noneBody': 'kesimKayit:odulYok' }", "{}"),
    ]),
    ("M1h", "RED", "a retired key comes back to leaderboards", [
        (ENL, '"cutoffIn": "cutoff in",', '"cutoffIn": "cutoff in",\n  "points": "{{n}} pts",'),
    ]),
    ("M1i", "RED", "board reward placeholders swapped", [
        (BR, "{ p1: fmtAmount(r.h2o, currentLang(), 2), p2: fmtAmount(r.gold, currentLang(), 2) }", "{ p1: fmtAmount(r.gold, currentLang(), 2), p2: fmtAmount(r.h2o, currentLang(), 2) }"),
    ]),
    ("M2a", "RED", "hardening forgets ç (3'TE → 3'DE)", [
        (SE, "const SERTLER = new Set(['ç', 'f',", "const SERTLER = new Set(['f',"),
    ]),
    ("M2b", "RED", "number-suffix layer not registered", [
        (IX, ".use(initReactI18next).use(sayiEkiPostProcessor).init({", ".use(initReactI18next).init({"),
    ]),
    ("M2c", "RED", "raw TR line not passed to the layer", [
        (IX, "  postProcessPassResolved: true,\n", "  postProcessPassResolved: false,\n"),
    ]),
    ("M2d", "RED", "fraction structure ignored in the i18n layer", [
        (SE, "  const k = KESIR_ONU_I18N.exec(once)\n  if (!k) return false", "  const k = KESIR_ONU_I18N.exec(once)\n  if (k || !k) return false"),
    ]),
    ("M3a", "RED", "tier look fixed to English", [
        (TPAL, "lng ? { lng } : undefined)", "{ lng: 'en' })"),
    ]),
    ("M3b", "RED", "Forge ladder draws the tier name instead", [
        (TL, "{tierLookLine(tier.id)}", "{tier.name}"),
    ]),
    ("M3c", "RED", "a tier look drops out of pending", [
        (PEN, '    "tier.look.pal",\n', ""),
    ]),
    ("M3d", "RED", "the English tier line is rewritten", [
        (ENF, '"tier.look.standard": "Faded plastic, no light."', '"tier.look.standard": "Faded plastic."'),
    ]),
    ("C1", "GREEN", "control: a comment in leaderboardLabels", [
        (LL, "export const recordsOpenText = (): string => t('kesimKayit:kayitlarAcik')\n", "export const recordsOpenText = (): string => t('kesimKayit:kayitlarAcik') // (control)\n"),
    ]),
    ("C2", "GREEN", "control: the period map in another order", [
        (LL, "{ daily: 'gunluk', weekly: 'haftalik', monthly: 'aylik', all: 'tumZamanlar' }", "{ all: 'tumZamanlar', monthly: 'aylik', weekly: 'haftalik', daily: 'gunluk' }"),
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
