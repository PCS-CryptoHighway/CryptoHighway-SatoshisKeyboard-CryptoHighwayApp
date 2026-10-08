#!/usr/bin/env python3
"""W-tr-taslak-temiz guards (`tests/w-tr-taslak.test.ts` D1–D6 B1 + w-tr-pano, w-tr-onay-forge, w-forge-kademe,
w-paket-113, w-events-strike, i18n-parite, dil-kapisi) mutation run (Web Blok 131).
M1 a stale draft key, M2 a draft file not named after its namespace, M3 a draft row whose Turkish already ships,
M4 a draft written for an old English, M5 the two rows this slice must not touch, M6 the detectors themselves,
M7 the `strike:board.you` role (one draw site, handle first, iOS uyanis.tablo.sen up to case, M0 upper case).
Controls (a reordered draft, a new draft for a pending key in a new namespace file, a comment) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-tr-tek-cumle @ a527bcc7, Server Blok 118).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED); old=None creates the file (it must not
exist), new=None deletes it. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run.
Backups go to disk first.
Usage: python3 karne/web/w-tr-taslak-temiz/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-tr-tek-cumle"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "a527bcc7")}
DR = "karne/web/tr-taslak/"
PEND = "src/i18n/tr-pending.json"
T = "tests/w-tr-taslak.test.ts"
SLIDE = "src/screens/onboarding/LeaderboardSlide.tsx"
TESTS = [T, "tests/w-tr-pano.test.ts", "tests/w-tr-onay-forge.test.ts", "tests/w-forge-kademe.test.ts", "tests/w-paket-113.test.ts",
         "tests/w-events-strike.test.ts", "tests/i18n-parite.test.ts", "tests/dil-kapisi.test.ts"]

FAIR = '  "fairness.override": {'
ARC = (ROOT / f"{DR}arcadeScreen.json").read_text(encoding="utf-8")
TER = (ROOT / f"{DR}terminalScreen.json").read_text(encoding="utf-8")
ROW = lambda k, en, tr: f'  "{k}": {{\n    "en": "{en}",\n    "tr": "{tr}"\n  }},\n'

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "forge NO_FUNDS back in the draft (D2)", [(DR + "forge.json", FAIR, ROW("strike.refused.NO_FUNDS", "Not enough virtual dollars for this step.", "Bu adım için sanal dolar yetmiyor.") + FAIR)]),
    ("M1b", "RED", "a draft key no English has (eventsScreen)", [(DR + "eventsScreen.json", '{\n  "list.loading"', '{\n' + ROW("list.gone", "Gone.", "Gitti.") + '  "list.loading"')]),
    ("M2a", "RED", "arcadeScreen draft back to arcade.json (D1)", [(DR + "arcadeScreen.json", ARC, None), (DR + "arcade.json", None, ARC)]),
    ("M2b", "RED", "terminalScreen draft back to terminal.json (D1)", [(DR + "terminalScreen.json", TER, None), (DR + "terminal.json", None, TER)]),
    ("M3a", "RED", "a shipped m4 line back in a draft (D3)", [(DR + "m4.json", None, '{\n' + ROW("preview", "Numbers during play are a preview; the result is the game server's.", "Oyun sırasındaki sayılar yalnız bir ön izleme; sonuç oyun sunucusunun.").rstrip(",\n") + "\n}\n")]),
    ("M3b", "RED", "a line approved into TR but left in the draft (D3)", [(PEND, '    "walletKind.phantom",\n', ''), ("src/i18n/tr/account.json", '  "walletKind.passkey": "Passkey",\n', '  "walletKind.passkey": "Passkey",\n  "walletKind.phantom": "Tarayıcı eklentisi cüzdanı",\n')]),
    ("M4a", "RED", "fx rent draft back to the old English (− sign) (D4)", [(DR + "fx.json", '"en": "Token account rent · -{{amount}}', '"en": "Token account rent · −{{amount}}')]),
    ("M4b", "RED", "simBadge draft back to SIM (D4)", [(DR + "manipulation.json", '"en": "IN-GAME"', '"en": "SIM"')]),
    ("M5a", "RED", "the writer touches fairness.override TR (D5)", [(DR + "forge.json", '"tr": "· {{n}} presenter override"', '"tr": "· {{n}} sunucu müdahalesi"')]),
    ("M5b", "RED", "the board.empty proposal rewritten (D5/O2)", [(DR + "arcadeScreen.json", "Henüz kimse sıralanmadı.", "Henüz kimse yok.")]),
    ("M6a", "RED", "D1 detector: any namespace of that name passes", [(T, "      return !(ns in en) || (alive.length > 0 && !owners.includes(ns))", "      return !(ns in en) || (alive.length < 0 && !owners.includes(ns))")]),
    ("M6b", "RED", "D3 detector: pending no longer read", [(T, "Object.keys(rows).filter((k) => !(pending[ns] ?? []).includes(k))", "Object.keys(rows).filter((k) => !(pending[ns] ?? []).includes(k) && false)")]),
    ("M6c", "RED", "D6 vacuum: the drafts load empty", [(T, "  for (const f of readdirSync(join(ROOT, DRAFT_DIR)).filter((x) => x.endsWith('.json')))", "  for (const f of readdirSync(join(ROOT, DRAFT_DIR)).filter((x) => x.endsWith('.none')))")]),
    ("M6d", "RED", "D4 detector: English never compared", [(T, ".filter(([k, r]) => k in (en[ns] ?? {}) && r.en !== en[ns][k])", ".filter(([k, r]) => k in (en[ns] ?? {}) && r.en === null)")]),
    ("M7a", "RED", "board.you drawn on a second surface (B1)", [("src/screens/Lfa.tsx", "import { Link } from '@tanstack/react-router'", "import { Link } from '@tanstack/react-router'\nexport const youLabel = (t: (k: string) => string) => t('strike:board.you')")]),
    ("M7b", "RED", "the handle no longer comes first (B1)", [(SLIDE, "{wallet?.handle ?? t('strike:board.you')}", "{t('strike:board.you')}")]),
    ("M7c", "RED", "TR board.you not iOS Sen (BEN)", [("src/i18n/tr/strike.json", '"board.you": "SEN"', '"board.you": "BEN"')]),
    ("M7d", "RED", "EN board.you title case (M0 writes YOU)", [("src/i18n/en/strike.json", '"board.you": "YOU"', '"board.you": "You"')]),
    ("M7e", "RED", "B1 bound to another iOS line (the board title)", [(T, "'uyanis.tablo.sen')\n    expect(ios, 'iOS line')", "'uyanis.tablo.baslik')\n    expect(ios, 'iOS line')")]),
    ("C1", "GREEN", "control: a draft's rows reordered", [(DR + "transparency.json", '{\n  "eyebrow": {\n    "en": "TRANSPARENCY · DAY {{day}} · GENERATED DATA",\n    "tr": "TRANSPARENCY · DAY {{day}} · GENERATED DATA"\n  },\n', '{\n'), (DR + "transparency.json", '    "tr": "addresses are generated accounts"\n  },\n', '    "tr": "addresses are generated accounts"\n  },\n  "eyebrow": {\n    "en": "TRANSPARENCY · DAY {{day}} · GENERATED DATA",\n    "tr": "TRANSPARENCY · DAY {{day}} · GENERATED DATA"\n  },\n')]),
    ("C2", "GREEN", "control: a new draft for a pending key (coins, new file)", [(DR + "coins.json", None, '{\n  "header.kicker": {\n    "en": "COINS",\n    "tr": "COINLER"\n  }\n}\n')]),
    ("C3", "GREEN", "control: a comment in LeaderboardSlide", [(SLIDE, "export function LeaderboardSlide() {", "// control\nexport function LeaderboardSlide() {")]),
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
    rows.append(f"M0   {'base':58} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, edits in MUTATIONS:
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:58} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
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
            nc += 1; rows.append(f"{name:4} {rule:58} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:58} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  tsc ok  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored':58} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "karne/web/tr-taslak"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
