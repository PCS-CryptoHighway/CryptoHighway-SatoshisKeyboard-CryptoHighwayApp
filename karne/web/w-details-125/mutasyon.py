#!/usr/bin/env python3
"""W-details-125 guards (`tests/w-details-125.test.ts` D1–D5 · T1–T5 · S1–S5 + w-info-101 F1, w-paket-113 F2,
w-tr-klavye-128, w-tr-onay-forge, w-tr-taslak, w-tr-pano, w-forge-kademe, w-boards-104, i18n-parite, dil-kapisi,
theme-lint) mutation run (Web Blok 141: Server 125/136 `details` mirror, TR reading 2, KARAR 88 b/c).
M1 the forge strike refusal, M2 packs, M3 legend, M4 terminal MATCH_MARKET, M5 the shared reader and the stale
comment, M6–M9 the TR reading (approved lines, the dead key, English on purpose, SOR-2/3 and the KARAR 81 ledger),
M10 the First Strike window, M11 the narrow web-ahead-of-Server exception, M12 the mirror pin.
Controls (comments) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-136 @ 9a2ed6a2, Server Blok 136 ⊇ 125 + 127 + 128).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED); old=None creates the file, new=None deletes
it. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-details-125/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-136"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "9a2ed6a2")}
T = "tests/w-details-125.test.ts"
TR = "src/i18n/tr/"
EN = "src/i18n/en/"
ANVIL = "src/screens/forge/Anvil.tsx"
CLIENT = "src/api/client.ts"
LEGEND = "src/screens/Legend.tsx"
PACKS = "src/screens/Packs.tsx"
ORDER = "src/screens/terminal/OrderPanel.tsx"
LEDGER = "src/i18n/tr-onaysiz.json"
PENDING = "src/i18n/tr-pending.json"
TESTS = [T, "tests/w-info-101.test.ts", "tests/w-paket-113.test.ts", "tests/w-tr-klavye-128.test.ts", "tests/w-tr-onay-forge.test.ts",
         "tests/w-tr-taslak.test.ts", "tests/w-tr-pano.test.ts", "tests/w-forge-kademe.test.ts", "tests/w-boards-104.test.ts",
         "tests/i18n-parite.test.ts", "tests/dil-kapisi.test.ts", "tests/theme-lint.test.ts"]

MUTATIONS = [
    ("M1a", "RED", "forge: the stale preview wins over the refusal's words (D1)", [(ANVIL, "  const said = serverWords(r, lang)\n  if (said) return said\n  if (pre && r.code && r.code === pre.blocker) return blockerLine(pre, lang) ?? r.code\n", "  if (pre && r.code && r.code === pre.blocker) return blockerLine(pre, lang) ?? r.code\n  const said = serverWords(r, lang)\n  if (said) return said\n")]),
    ("M1b", "RED", "forge: words taken for another code (D1)", [(ANVIL, "  return r.details?.blocker === r.code ? saidByServer(r, lang) : null", "  return saidByServer(r, lang)")]),
    ("M1c", "RED", "forge: words only for MASTER_* again (D1)", [(ANVIL, "  const said = serverWords(r, lang)\n  if (said) return said\n", "  const said = r.code?.startsWith('MASTER_') ? serverWords(r, lang) : null\n  if (said) return said\n")]),
    ("M1d", "RED", "forge: MASTER_LEVEL without words says 'refused CODE' (D1)", [(ANVIL, "  if (r.code && (WORDED_BLOCKERS as readonly string[]).includes(r.code)) return String(i18nGlobal.t(orsEngelKey(r.code), { lng: lang }))\n", "")]),
    ("M2", "RED", "packs: PACK_CURRENCY_CLOSED words dropped (D2)", [(PACKS, "    const said = saidByServer(r, currentLang())\n    if (said) return said\n", "")]),
    ("M3a", "RED", "legend: the refusal's words skipped, re-read instead (D3)", [(LEGEND, "    if (own) return own\n", "")]),
    ("M3b", "RED", "legend: words taken for another reason (D3)", [(LEGEND, "    const own = result.details?.reason === result.code ? saidByServer(result, currentLang()) : null", "    const own = saidByServer(result, currentLang())")]),
    ("M4a", "RED", "terminal: MATCH_MARKET says '—' again (D4)", [(ORDER, "        : tGlobal('terminalScreen:server.refused', { code: r.code })", "        : tGlobal('terminalScreen:server.code.MATCH_MARKET', { market: '—' })")]),
    ("M4b", "RED", "terminal: MATCH_MARKET names the screen's market, not the match's (D4)", [(ORDER, "tGlobal('terminalScreen:server.code.MATCH_MARKET', { market: r.details.marketId })", "tGlobal('terminalScreen:server.code.MATCH_MARKET', { market: ctx.market })")]),
    ("M5a", "RED", "saidByServer: always English (D5)", [(CLIENT, "  return lang.startsWith('tr') ? tr : en", "  return en")]),
    ("M5b", "RED", "saidByServer: an empty Turkish counts (D5)", [(CLIENT, "typeof tr !== 'string' || en === '' || tr === ''", "typeof tr !== 'string' || en === ''")]),
    ("M5c", "RED", "orsEngel: the stale 'sends no details' comment back (D5)", [("src/screens/forge/orsEngel.ts", "// A forge refusal without the Server's own sentence: since Server Blok 125", "// core/middlewares/error.ts sends no `details`.\n// A forge refusal without the Server's own sentence: since Server Blok 125")]),
    ("M6a", "RED", "TR: board.empty words changed after approval (T1)", [(TR + "arcadeScreen.json", '"board.empty": "Henüz kimse sıralanmadı. Tablo oyun sunucusundan gelir."', '"board.empty": "Henüz kimse sıralanmadı. Tablo oyun sunucusundan dolar."')]),
    ("M6b", "RED", "TR: simBadge back to SIM (T1)", [(TR + "manipulation.json", '"chart.simBadge": "OYUN İÇİ"', '"chart.simBadge": "SIM"')]),
    ("M7", "RED", "the dead key reborn in EN + pending (T2)", [(EN + "forge.json", '  "fairness.match": "{{valid}} of {{checked}} match",\n', '  "fairness.match": "{{valid}} of {{checked}} match",\n  "fairness.override": "· {{n}} presenter override",\n'), (PENDING, '  "forge": [],', '  "forge": [\n    "fairness.override"\n  ],')]),
    ("M8a", "RED", "English on purpose broken: eyebrow translated (T3)", [(TR + "transparency.json", '"eyebrow": "TRANSPARENCY · DAY {{day}} · GENERATED DATA"', '"eyebrow": "ŞEFFAFLIK · GÜN {{day}} · ÜRETİLMİŞ VERİ"')]),
    ("M8b", "RED", "SIM_CROWD on in the product build (T3)", [("vite.config.ts", "define: { __SK_SIM_CROWD__: 'false' }", "define: { __SK_SIM_CROWD__: 'true' }")]),
    ("M9a", "RED", "SOR-2: MASTER_TIER back to Keyboard (T4/F1/F2)", [(TR + "forge.json", '"{{tier}} klavye için önce {{tier}} Master gerekir."', '"{{tier}} Keyboard için önce {{tier}} Master gerekir."')]),
    ("M9b", "RED", "SOR-3: trial picker back to edilmez (T4)", [(TR + "forge.json", '"picker.keyboard.trial": "Deneme · reforge edilemez"', '"picker.keyboard.trial": "Deneme · reforge edilmez"')]),
    ("M9c", "RED", "ledger: a written line approved by its writer (T5)", [(LEDGER, '    "strike.refused.MASTER_TIER",\n', '')]),
    ("M10a", "RED", "First Strike title back to THIS MINUTE (S1/S2)", [(EN + "strike.json", '"board.title": "FIRST STRIKE · LAST {{h}} H"', '"board.title": "FIRST STRIKE · THIS MINUTE"'), (TR + "strike.json", '"board.title": "İLK STRIKE · SON {{h}} SAAT"', '"board.title": "İLK STRIKE · BU DAKİKA"')]),
    ("M10b", "RED", "TR result.beat says 'Bu dakika' (S1)", [(TR + "strike.json", '"result.beat": "Oyuncuların <b>%{{pct}}</b> kadarını geçtin (son {{h}} saat)"', '"result.beat": "Bu dakika oyuncuların <b>%{{pct}}</b> kadarını geçtin (son {{h}} saat)"')]),
    ("M10c", "RED", "the board drops the field's hours (S3)", [("src/screens/onboarding/LeaderboardSlide.tsx", "{t('strike:board.title', { h: field.windowHours })}", "{t('strike:board.title', { h: 1 })}")]),
    ("M10d", "RED", "the mirror says 1 h, not the Server's 24 (S3)", [("packages/sk-core/src/rules/field.ts", "export const STRIKE_WINDOW_HOURS = 24", "export const STRIKE_WINDOW_HOURS = 1")]),
    ("M10e", "RED", "own row always YOU, the handle dropped (S4)", [("src/screens/onboarding/LeaderboardSlide.tsx", "{wallet?.handle ?? t('strike:board.you')}", "{t('strike:board.you')}")]),
    ("M11", "RED", "the web-ahead exception widened to English (F1/F2)", [("tests/w-info-101.test.ts", "  if (code !== 'MASTER_TIER' || lang !== 'tr') return server", "  if (code !== 'MASTER_TIER') return server")]),
    ("M12", "RED", "the ⓘ mirror pin back to 128 (w-boards-104)", [("src/content/info/source.json", '"commit": "9a2ed6a2ca1425aaea24c1efd2ec090581b51c8f"', '"commit": "8ec9b5c8f63505e7b4c715ccc9e8d4563bbcb88c"')]),
    ("C1", "GREEN", "control: a comment in Anvil", [(ANVIL, "const HIT_TIMES = [0, 230, 460]", "// control\nconst HIT_TIMES = [0, 230, 460]")]),
    ("C2", "GREEN", "control: a comment in OrderPanel", [(ORDER, "const SIDES: readonly Side[] = ['long', 'short']", "// control\nconst SIDES: readonly Side[] = ['long', 'short']")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "vite.config.ts", "karne/web/tr-taslak"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
