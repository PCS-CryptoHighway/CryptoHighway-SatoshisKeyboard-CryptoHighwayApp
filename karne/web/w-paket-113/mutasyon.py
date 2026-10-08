#!/usr/bin/env python3
"""W-paket-113 guards (`tests/w-paket-113.test.ts` P1-P3 F1-F2 L1 A1 K1 + w-tr-yatirilan, w-info-101, w-odul-kalan,
i18n-parite, tr-buyuk-harf) mutation run (Blok 119: the Server 113 mirror, the Arcade round copies, the streak flame).
M1 breaks the paket copy, M8 the TR number suffix (iOS 117: decimals, -ki), M2 the pack name/odds/capitals, M3 the forge NO_* single source, M4 the Legend reason and the
handoff price places, M5 the cutoff gold given, M6 one key per Arcade role, M7 the flame over Escape, M9 the crypto event question (Server 118).
Controls (a comment in Packs, a comment in Legend) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-tr-tek-cumle @ a527bcc7, Server Blok 118 ⊇ 113).
Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. An edit that does not match
exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-paket-113/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-tr-tek-cumle"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "a527bcc7")}
PKT = "src/i18n/tr/paket.json"
PK = "src/screens/Packs.tsx"
FEN = "src/i18n/en/forge.json"
FTR = "src/i18n/tr/forge.json"
ORS = "src/screens/forge/orsEngel.ts"
AN = "src/screens/forge/Anvil.tsx"
RC = "src/screens/forge/Recipe.tsx"
FR = "src/store/forgeRules.ts"
AL = "scripts/info-tr-al.ts"
API = "src/api/topluluk.ts"
LG = "src/screens/Legend.tsx"
LEN = "src/i18n/en/legend.json"
CUT = "src/store/cutoff.ts"
SEN = "src/i18n/en/strike.json"
ST = "src/screens/onboarding/ArcadeStage.tsx"
ART = "src/i18n/tr/arcadeScreen.json"
FA = "src/screens/onboarding/flameAnchor.ts"
SE = "src/i18n/sayiEki.ts"
EV = "src/screens/Events.tsx"
EQ = "src/screens/eventQuestion.ts"
ETR = "src/i18n/tr/events.json"
TESTS = ["tests/w-events-strike.test.ts", "tests/w-ns-ayrim.test.ts", "tests/w-sayi-eki.test.ts", "tests/w-paket-113.test.ts", "tests/w-tr-yatirilan.test.ts", "tests/w-info-101.test.ts", "tests/w-odul-kalan.test.ts", "tests/i18n-parite.test.ts", "tests/tr-buyuk-harf.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "Cosmetic Pack line back to Klavye görünümleri", [(PKT, '"blurb.cosmetic": "Tuş kapakları,', '"blurb.cosmetic": "Klavye görünümleri,')]),
    ("M1b", "RED", "a pack name dropped from the TR copy", [(PKT, '  "ad.cosmetic": "Kozmetik Paketi",\n', '')]),
    ("M2a", "RED", "card title back on the DTO name", [(PK, "{packName(pack.id)}</h2>", "{pack.name}</h2>")]),
    ("M2b", "RED", "odds row back on the DTO label", [(PK, "{oddsLabel(pack.id, row.id)}", "{row.label}")]),
    ("M2c", "RED", "crate header back on toUpperCase()", [(PK, ": upper(packName(opening.packId))}", ": packName(opening.packId).toUpperCase()}")]),
    ("M2d", "RED", "another translated text through toUpperCase()", [(PK, "{upper(rarityLabel(rarity))}", "{rarityLabel(rarity).toUpperCase()}")]),
    ("M3a", "RED", "a NO_* line back in the web forge EN catalog", [(FEN, '"strike.refused.MATERIAL_REQUIRED":', '"strike.refused.NO_GOLD": "Not enough gold for this step.",\n  "strike.refused.MATERIAL_REQUIRED":')]),
    ("M3b", "RED", "NO_FUNDS on another key than iOS", [(ORS, "NO_FUNDS: 'hata.yetersiz',", "NO_FUNDS: 'engel.goldyok',")]),
    ("M3c", "RED", "anvil NO_* back on the forge catalog", [(AN, "return String(i18nGlobal.t(orsEngelKey(r.code), { lng: lang }))", "return tGlobal(`forge:strike.refused.${r.code}`)")]),
    ("M3d", "RED", "local preview NO_BOOST back on the forge catalog", [(FR, "serverLine(lang, 'NO_BOOST_SCROLL')", "line(lang, 'strike.refused.NO_BOOST_SCROLL')")]),
    ("M3e", "RED", "MATERIAL_IN_USE TR off engelMetni", [(FTR, '"O kopyada açık bir pozisyon var."', '"O kopya açık bir pozisyon taşıyor."')]),
    ("M3f", "RED", "ors no longer copied", [(AL, "'terminal', 'ors']", "'terminal']")]),
    ("M3g", "RED", "blockerLine back on the bare code", [(RC, "return p.blocker == null ? null : String(i18n.t(orsEngelKey(p.blocker), { lng: lang }))", "return p.blocker")]),
    ("M4a", "RED", "parseLegend drops reasonText", [(API, "    return t && typeof t.en === 'string' && typeof t.tr === 'string' ? { en: t.en, tr: t.tr } : undefined", "    return t && typeof t.en === 'string' && typeof t.tr === 'string' ? { en: t.en, tr: t.en } : undefined")]),
    ("M4b", "RED", "the reason drawn in English on a TR page", [(LG, "return r ? (lang.startsWith('tr') ? r.tr : r.en) : null", "return r ? r.en : null")]),
    ("M4c", "RED", "a reason copy back in the legend catalog", [(LEN, '"claim.button":', '"claim.block.NO_KEYS": "Not enough KEYS: the handoff costs 21,000,000 key (0.21 KEYS).",\n  "claim.button":')]),
    ("M4d", "RED", "handoff price back to two KEYS places", [(LEN, '"claim.price": "21,000,000 key (0.2100 KEYS)', '"claim.price": "21,000,000 key (0.21 KEYS)')]),
    ("M5a", "RED", "cutoff summary back to the rule's two-place gold", [(CUT, "goldGiven > 0 ? `+${fmtAmount(goldGiven, 'en', 0)} gold`", "gold > 0 ? `+${fmtAmount(gold, 'en', 2)} gold`")]),
    ("M5b", "RED", "a gold that rounds to 0 still named", [(CUT, "goldGiven > 0 ? `+${fmtAmount(goldGiven, 'en', 0)} gold`", "gold > 0 ? `+${fmtAmount(goldGiven, 'en', 0)} gold`")]),
    ("M6a", "RED", "strike pick line back in EN", [(SEN, '"arcade.entry":', '"arcade.pick": "Pick a side before the lock. ↑ and ↓ work too.",\n  "arcade.entry":')]),
    ("M6b", "RED", "stage funds toast off the Server key", [(ST, "t('events:hata.bakiye')", "t('arcadeScreen:toast.noGold')")]),
    ("M6c", "RED", "stage pool side off the shared key", [(ST, "t('arcadeScreen:desk.poolUp',", "t('arcadeScreen:desk.poolDown',")]),
    ("M6d", "RED", "TR keys hint back to -de", [(ART, '"↑ ve ↓ da çalışır."', '"↑ ve ↓ de çalışır."')]),
    ("M7a", "RED", "flame box overlaps the key again", [(FA, "bottom: key.top }", "bottom: key.top + key.height * 0.7 }")]),
    ("M7b", "RED", "day line may wrap again", [(ST, '<span className="glow whitespace-nowrap">', '<span className="glow">')]),
    ("M8a", "RED", "decimal comma dropped again (1,00 read yüz)", [(SE, "basamak = v >= 0 && v + 1 < govde.length ? govde.slice(v + 1).filter(c => c !== '.') : govde.filter(c => c !== '.' && c !== ',')", "basamak = govde.filter(c => c !== '.' && c !== ',')")]),
    ("M8b", "RED", "the comma read as a thousands separator", [(SE, "const v = govde.lastIndexOf(',')", "const v = govde.lastIndexOf('.')")]),
    ("M8c", "RED", "-ki back in vowel harmony", [(SE, "    if (kiYeri && (h === 'i' || h === 'ı')) {", "    if (kiYeri && h === 'x') {")]),
    ("M8d", "RED", "genitive + ki read as possessive", [(SE, " || (kalan[0] === 'n' && kalan[1] === 'k')) return ['ilgi', kalan]", ") return ['ilgi', kalan]")]),
    ("M8e", "RED", "probe pinned back to the 64-claim table", [("tests/w-sayi-eki.test.ts", "const IOS_SHA = '1c68141c'", "const IOS_SHA = 'a97b2142'")]),
    ("M9a", "RED", "event card back on the sk-core title", [(EV, '<h2 className="mt-1 text-sm font-bold text-amber">{eventQuestion(m, currentLang())}</h2>', '<h2 className="mt-1 text-sm font-bold text-amber">{m.title}</h2>')]),
    ("M9b", "RED", "open position row back on the sk-core title", [(EV, "{m ? eventQuestion(m, currentLang()) : t('positions.closedMarket')}", "{m?.title ?? t('positions.closedMarket')}")]),
    ("M9c", "RED", "price and hour swapped in the question", [(EQ, "p2: `$${fmtPrice(m.line.price, lang)}`, p3: hour", "p2: hour, p3: `$${fmtPrice(m.line.price, lang)}`")]),
    ("M9d", "RED", "TR question back to the old order", [(ETR, '"soru": "{{p1}}, {{p3}} UTC\'de {{p2}} üstünde mi?"', '"soru": "{{p1}}, {{p2}} UTC\'de {{p3}} üstünde mi?"')]),
    ("C1", "GREEN", "control: a comment in Packs", [(PK, "function PackCard(", "// control\nfunction PackCard(")]),
    ("C2", "GREEN", "control: a comment in Legend", [(LG, "export function Legend() {", "// control\nexport function Legend() {")]),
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
