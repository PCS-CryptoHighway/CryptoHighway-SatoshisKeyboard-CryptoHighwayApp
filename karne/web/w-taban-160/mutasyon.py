#!/usr/bin/env python3
"""W-taban-160 guards (`tests/w-taban-160.test.ts` S1–S4, `tests/w-d1-baglama.test.ts` B1–B6 + w-87-ayna,
w-odul-kalan, w-keys-hane, w-tahta-odul, w-tr-lfk-odul, i18n-parite, w-kimlik, w-details-125, w-tr-taslak) mutation run
(Web Blok 160: (A) the base reds name the unmerged Server, a missing given Server path fails; (B) D1 "account").
M1–M6 (A): the note always empty, the quiet skip back, NOTE emptied in a mirror test, the default pinned, a web
regression the mirror must still catch, a mirror assertion loosened. M7–M13 (B): the top bar word, a TR gate line, the
sheet title, the passkey tile, the passkey words in account mode, the ledger, the tiles born open.
Controls (comments) must stay GREEN. Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-136 @ 9a2ed6a2, where
the base is green; at origin/sk the 8 base reds are expected and named, see DURUM).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED); old=None creates the file, new=None deletes
it. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-taban-160/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-136"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "9a2ed6a2")}
HELP = "tests/helpers/server.ts"
SHEET = "src/components/wallet/WalletSheet.tsx"
TESTS = ["tests/w-taban-160.test.ts", "tests/w-d1-baglama.test.ts", "tests/w-87-ayna.test.ts", "tests/w-odul-kalan.test.ts",
         "tests/w-keys-hane.test.ts", "tests/w-tahta-odul.test.ts", "tests/w-tr-lfk-odul.test.ts", "tests/i18n-parite.test.ts",
         "tests/w-kimlik.test.ts", "tests/w-details-125.test.ts", "tests/w-tr-taslak.test.ts"]

MUTATIONS = [
    ("M1", "RED", "serverNote always empty (the red says nothing) (S2)", [(HELP, "      return `Server ${ref} (${sha}) does not hold", "      return ''\n      return `Server ${ref} (${sha}) does not hold")]),
    ("M2", "RED", "a missing given Server path skips quietly again (S3)", [(HELP, "  if (given && resolve(given) === resolve(dir)) throw", "  if (given && resolve(given) === resolve(dir) && Math.random() > 2) throw")]),
    ("M3", "RED", "w-87-ayna's NOTE emptied (S3)", [("tests/w-87-ayna.test.ts", "const NOTE = PRESENT ? serverNote(SERVER, REF) : ''", "const NOTE = ''")]),
    ("M4", "RED", "the default ref pinned instead of origin/sk (S4)", [("tests/w-odul-kalan.test.ts", "process.env.SK_SERVER_REF ?? 'origin/sk'", "process.env.SK_SERVER_REF ?? '9a2ed6a2'")]),
    ("M5", "RED", "web: a manipulation close reason dropped (w-87-ayna K1)", [("src/api/manip.ts", "['manual', 'liquidation', 'trial-ended', 'legend-lost'] as const", "['manual', 'liquidation', 'trial-ended'] as const")]),
    ("M6", "RED", "web: the local cutoff record drifts from the Server (w-odul-kalan C1)", [("src/store/cutoff.ts", "totalKey > 0 ? `+${fmtKeys(totalKey, 'en')}`", "totalKey > 0 ? `+${fmtKeys(totalKey + 1, 'en')}`")]),
    ("M7", "RED", "the top bar says Connect again (B2)", [("src/i18n/en/appbar.json", '"connect": "Connect account"', '"connect": "Connect"')]),
    ("M8", "RED", "a TR gate line says cüzdan again (B1/B5)", [("src/i18n/tr/packs.json", '"noWallet": "Paket açmak için hesabını bağla."', '"noWallet": "Paket açmak için bir cüzdan bağla."')]),
    ("M9", "RED", "account mode titled 'Connect in 3 seconds' again (B3)", [(SHEET, ": { title: 'wallet:sheet.title.account',", ": { title: 'wallet:sheet.title',")]),
    ("M10", "RED", "the passkey tile gone again (B4)", [(SHEET, "                      <Option title={t('wallet:sheet.passkey')} note={t('wallet:sheet.passkey.note')} onPick={pickTilePasskey} />\n", "")]),
    ("M11", "RED", "the passkey words in account mode (B4)", [(SHEET, "if (tile && kind === 'passkey')", "if (kind === 'passkey')")]),
    ("M12", "RED", "a rewritten TR line leaves the ledger (B6)", [("src/i18n/tr-onaysiz.json", '  "arcadeScreen": [\n    "desk.connect"\n  ],\n', "")]),
    ("M13", "RED", "the wallet tiles born open (w-kimlik R2)", [("src/api/config.ts", "import.meta.env?.VITE_SK_WALLET_TILES === 'on'", "import.meta.env?.VITE_SK_WALLET_TILES !== 'off'")]),
    ("C1", "GREEN", "control: a comment in the server helper", [(HELP, "export const SERVER_PIN = source.server.commit", "// control\nexport const SERVER_PIN = source.server.commit")]),
    ("C2", "GREEN", "control: a comment in WalletSheet", [(SHEET, "export function sheetCopy(", "// control\nexport function sheetCopy(")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "karne/web/tr-taslak"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
