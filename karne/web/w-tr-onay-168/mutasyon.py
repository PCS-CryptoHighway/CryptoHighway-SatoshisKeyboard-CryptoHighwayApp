#!/usr/bin/env python3
"""W-tr-onay-168 guards (`tests/w-tr-onay-168.test.ts` O1–O5 + w-d1-baglama, w-details-125, w-kimlik, w-kucuk-161,
w-strike-sunucu, i18n-parite, w-tr-taslak) mutation run (Web Blok 169 EK: the third TR reading applied — ledger 82 → 5,
W33/W42/W56 rewritten, the result lines to the iOS canon, KARAR 89).
M1–M3 + M14 the ledger (TR reads 28 + 29 emptied it, 2026-10-15): any read row back in it is red. M4–M10 the texts. M11 "Başa baş"
in a role that is not break-even. M12 the reading record says W33 was approved. M13 the writers' claims read the
current ledger (the historical tests must notice). Controls (comments) must stay GREEN. Runs against
SK_SERVER_DIR/SK_SERVER_REF (default ../Server-180 @ 220571a1 since 2026-10-15: the parity guard wants that commit; the
old default ../Server-146 @ 6e300d8a went red at base). No root, or a root whose HEAD does not hold the ref → NOT
MEASURED, exit 2 (never a silent green).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-tr-onay-168/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-180"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "220571a1")}


def server_root_problem():
    """None when SK_SERVER_DIR is a git root whose HEAD holds SK_SERVER_REF; else why it cannot be measured."""
    d = (ROOT / ENV["SK_SERVER_DIR"]).resolve()
    if not (d / ".git").exists():
        return f"no Server root at {ENV['SK_SERVER_DIR']}"
    env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
    ok = subprocess.run(["git", "-C", str(d), "merge-base", "--is-ancestor", ENV["SK_SERVER_REF"], "HEAD"],
                        capture_output=True, env=env, stdin=subprocess.DEVNULL).returncode == 0
    return None if ok else f"{ENV['SK_SERVER_DIR']} HEAD does not hold {ENV['SK_SERVER_REF']}"
L = "src/i18n/tr-onaysiz.json"
SEN, STR = "src/i18n/en/strike.json", "src/i18n/tr/strike.json"
WEN, WTR = "src/i18n/en/wallet.json", "src/i18n/tr/wallet.json"
H = "tests/helpers/tr-onay.ts"
TESTS = ["tests/w-tr-onay-168.test.ts", "tests/w-d1-baglama.test.ts", "tests/w-details-125.test.ts", "tests/w-kimlik.test.ts",
         "tests/w-kucuk-161.test.ts", "tests/w-strike-sunucu.test.ts", "tests/i18n-parite.test.ts", "tests/w-tr-taslak.test.ts"]

MUTATIONS = [
    ("M1", "RED", "a TR read 29 row back in the empty ledger: result.flat (O2)", [(L, '{}', '{\n  "strike": [\n    "result.flat"\n  ]\n}')]),
    ("M2", "RED", "a TR read 29 row back: closed.build (O2)", [(L, '{}', '{\n  "wallet": [\n    "closed.build"\n  ]\n}')]),
    ("M3", "RED", "a TR read 29 row back: result.lost (O2)", [(L, '{}', '{\n  "strike": [\n    "result.lost"\n  ]\n}')]),
    ("M4", "RED", "noField TR says vuruşlar again (O3)", [(STR, "diğer oyuncuların strike'ları oyun", "diğer vuruşlar oyun")]),
    ("M5", "RED", "closed.build TR says derleme again (O3, kimlik, strike-sunucu)", [(WTR, "Giriş bu sürümde kurulu değil.", "Giriş bu derlemede kurulu değil.")]),
    ("M6", "RED", "identity.ai EN promises 30 minutes (O3/O5)", [(WEN, "The Paragon was on loan for the strike.", "Paragon is mine for 30 minutes.")]),
    ("M7", "RED", "identity.ai TR promises 30 minutes (O3/O5)", [(WTR, "Paragon strike için ödünçtü.", "Paragon 30 dakika benim.")]),
    ("M8", "RED", "flat EN softens the loss again (O3/O4/O5)", [(SEN, '"Flat: the price held still."', '"Flat: the price held still. Nothing burned, no real money."')]),
    ("M9", "RED", "lost TR says nothing burned (O3/O4/O5)", [(STR, '"Sanal para — gerçek para hareket etmedi."', '"hiçbir şey yanmadı, gerçek para yok"')]),
    ("M10", "RED", "flat TR says Başa baş (O3/O4/O5)", [(STR, '"Düz: fiyat yerinde durdu."', '"Başa baş: fiyat yerinde durdu."')]),
    ("M11", "RED", "Başa baş in a role that is not break-even (O4)", [(STR, '"İLK STRIKE · SON {{h}} SAAT"', '"BAŞA BAŞ · SON {{h}} SAAT"')]),
    ("M12", "RED", "the record says W33 was approved (O1)", [("karne/web/tr-onay-168/okuma.json", '"w": "W33",\n   "id": "strike:result.noField",\n   "hukum": "DÜZELT"', '"w": "W33",\n   "id": "strike:result.noField",\n   "hukum": "ONAY"')]),
    ("M13", "RED", "the writers' claims read the current ledger (historical tests)", [(H, "  for (const { id } of record.satirlar) {", "  for (const id of Object.entries(current).flatMap(([n, ks]) => ks.map((k) => `${n}:${k}`))) {")]),
    ("M14", "RED", "a TR read 29 row back: identity.ai (O2)", [(L, '{}', '{\n  "wallet": [\n    "identity.ai"\n  ]\n}')]),
    ("C1", "GREEN", "control: a comment in the ledger helper", [(H, "export function ledgerAsWritten", "// control\nexport function ledgerAsWritten")]),
    ("C2", "GREEN", "control: a comment in the strike stage", [("src/screens/onboarding/StrikeStage.tsx", "  const standing = () => {", "  // control\n  const standing = () => {")]),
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
    why = server_root_problem()
    if why:
        print(f"NOT MEASURED — {why}; set SK_SERVER_DIR/SK_SERVER_REF"); return 2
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages", "karne/web/tr-taslak", "karne/web/tr-onay-168"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
