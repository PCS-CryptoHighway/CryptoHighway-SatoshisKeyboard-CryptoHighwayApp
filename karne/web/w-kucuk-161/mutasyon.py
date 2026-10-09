#!/usr/bin/env python3
"""W-kucuk-161 guards (`tests/w-kucuk-161.test.ts` F1–F4 · G1–G6 · R1–R2 · B1–B4 + urun-yuzeyi, i18n-parite,
w-tr-taslak, w-info-tr, w-strike-sunucu) mutation run (Web Blok 161: (1) one fee rule 10 bps, (2) the strike.offer gold
row from the server, (3) "Reforge your own", (4) the web catalogs brand-free as written).
M1–M4 fee: a row back to 6, the constant back to 6, the presenter's literal, the desk off the Server. M5–M9 gold row:
the local flag back, VOID taken as paid, a guess for an unknown session, no session unknown, the record's source
misread. M10–M12 reforge: EN, TR, the ledger. M13–M16 brands: Reown back, the launch line's venue back, the TR lines back
to pending, a brand in a TR catalog. Controls (comments) must stay GREEN. Runs against SK_SERVER_DIR/SK_SERVER_REF
(default ../Server-136 @ 9a2ed6a2, where the base is green).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-kucuk-161/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-136"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "9a2ed6a2")}
MK = "packages/sk-core/src/config/markets.ts"
IL = "src/store/sunucu/ilerleme.ts"
ACC = "src/content/info/live/account.ts"
TESTS = ["tests/w-kucuk-161.test.ts", "tests/urun-yuzeyi.test.ts", "tests/i18n-parite.test.ts", "tests/w-tr-taslak.test.ts",
         "tests/w-info-tr.test.ts", "tests/w-strike-sunucu.test.ts"]

MUTATIONS = [
    ("M1", "RED", "BTC row back to the prototype's 6 bps (F2/F3)", [(MK, "name: 'Bitcoin', openFeeBps: SK_FEE_BPS, closeFeeBps: SK_FEE_BPS", "name: 'Bitcoin', openFeeBps: 6, closeFeeBps: 6")]),
    ("M2", "RED", "the one constant back to 6 (F1/F4)", [(MK, "export const SK_FEE_BPS = 10", "export const SK_FEE_BPS = 6")]),
    ("M3", "RED", "the presenter writes its own fee number (F3)", [("src/screens/onboarding/jump.ts", "export const PRESENTER_FEE_BPS = SK_FEE_BPS", "export const PRESENTER_FEE_BPS = 10 + SK_FEE_BPS * 0")]),
    ("M4", "RED", "the coin desk off the Server's KASA_UCRET_BPS (F4)", [("src/api/coins.ts", "export const DESK_FEE_BPS = 10n", "export const DESK_FEE_BPS = 6n")]),
    ("M5", "RED", "the gold row reads the local flag again (G6)", [(ACC, "c.server.firstStrike === 'paid' ? L('strike.alreadyPaid')", "c.game.firstStrikeRewarded || c.server.firstStrike === 'paid' ? L('strike.alreadyPaid')")]),
    ("M6", "RED", "a VOID strike taken as paid (G3)", [(IL, "if (useOnboarding.getState().outcome?.status === 'SETTLED') return 'paid'", "if (useOnboarding.getState().outcome != null) return 'paid'")]),
    ("M7", "RED", "an unknown session guessed open (G4/G5)", [(IL, "return page && page.next == null ? 'open' : null", "return 'open'")]),
    ("M8", "RED", "no session = unknown (G1)", [(IL, "  if (!uid) return 'open'\n", "  if (!uid) return null\n")]),
    ("M9", "RED", "the record's source misread: a terminal row counts (G4)", [(IL, "page?.items.some((t) => t.source === 'first-strike')", "page?.items.some((t) => t.source === 'terminal')")]),
    ("M10", "RED", "EN says Forge your own again (R1)", [("src/i18n/en/wallet.json", "Reforge your own to keep it.", "Forge your own to keep it.")]),
    ("M11", "RED", "TR says forge et again (R1)", [("src/i18n/tr/wallet.json", "kendininkini reforge et.", "kendininkini forge et.")]),
    ("M12", "RED", "the reforge TR line leaves the ledger (R2)", [("src/i18n/tr-onaysiz.json", '    "sheet.title.account",\n    "identity.ai"\n', '    "sheet.title.account"\n')]),
    ("M13", "RED", "Reown back in the confirm step (B1/B2/B3)", [("src/i18n/en/wallet.json", "Your key is held by the wallet-connection provider’s infrastructure.", "Your key is held by Reown’s infrastructure.")]),
    ("M14", "RED", "the launch line names the venue again (B1/B3)", [("src/i18n/en/launch.json", '"page.intro": "Bonding-curve launch rules, with', '"page.intro": "Jupiter Studio’s bonding-curve rules, with')]),
    ("M15", "RED", "TR extension wallets back to pending (B4)", [("src/i18n/tr/account.json", '  "walletKind.phantom": "Tarayıcı eklentisi cüzdanı",\n', '')]),
    ("M16", "RED", "a brand in a TR catalog (B1)", [("src/i18n/tr/wallet.json", '"qr.scan": "Mobil cüzdanla tara"', '"qr.scan": "Jupiter Mobile ile tara"')]),
    ("C1", "GREEN", "control: a comment in the market table", [(MK, "export const SK_FEE_BPS = 10", "// control\nexport const SK_FEE_BPS = 10")]),
    ("C2", "GREEN", "control: a comment in the gold source", [(IL, "function firstStrikeGold(uid", "// control\nfunction firstStrikeGold(uid")]),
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
