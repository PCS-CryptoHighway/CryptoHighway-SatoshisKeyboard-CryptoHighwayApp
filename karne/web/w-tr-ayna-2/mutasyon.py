#!/usr/bin/env python3
"""W-tr-ayna-2 guard (`tests/w-tr-ayna-2.test.ts`) mutation run. Each mutation breaks one rule in the mirrored Turkish
info (`src/i18n/tr/info.json`) or the LFK sheets; the guard must go RED. Controls must stay GREEN. A replacement that
does not match exactly once is reported NOT APPLIED and fails the run. Backup goes to disk first (`*.MUTYEDEK`).
Usage: python3 karne/web/w-tr-ayna-2/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TR = "src/i18n/tr/info.json"
EN = "src/i18n/en/info.json"
MUTATIONS = [
    ("M1", "RED", "(a) TR battery back to pil", TR, "Bir maçı tek batarya besler", "Bir maçı tek pil besler"),
    ("M2", "RED", "(a) uppercase PİL'İ (TR fold)", TR, "Bir maçı tek batarya besler", "Bir maçı tek PİL'İ besler"),
    ("M3", "RED", "(b) lansman kuralları -> ÇIKIŞ KURALLARI (TR fold)", TR, "bağlanma eğrisi lansman kurallarıyla", "bağlanma eğrisi ÇIKIŞ KURALLARIYLA"),
    ("M4", "RED", "(b) lansman çantası -> torba", TR, "Yaratıcı lansman çantasını tek seferde", "Yaratıcı torbasını tek seferde"),
    ("M5", "RED", "(b) piyasaya sürdüğü -> token çıkardığı", TR, "piyasaya sürdüğü sanal tokenları alıp", "çıkardığı sanal tokenları alıp"),
    ("M6", "RED", "(c)+(e) Kuşandığın -> Giydiğin", TR, '"Kuşandığın doktrinin', '"Giydiğin doktrinin'),
    ("M7", "RED", "(c) uppercase TAKILI (TR fold)", TR, "batarya yüklü değilse", "batarya TAKILI değilse"),
    ("M8", "RED", "(d) TR LFK title back to LFA", TR, '"lfa.items.title": "LFK eşyaları"', '"lfa.items.title": "LFA eşyaları"'),
    ("M9", "RED", "(d) EN LFK sheet names Laser Focus Again", EN, '"lfa.board.title": "LFK board"', '"lfa.board.title": "Laser Focus Again board"'),
    ("M10", "RED", "(e) Terminal battery title back to Pil", TR, '"Batarya · AI Token Credit"', '"Pil · AI Token Credit"'),
    ("K1", "GREEN", "control: stuck takıldı", TR, "batarya yüklü değilse", "batarya yüklü değilse (takıldıysa yenile)"),
    ("K2", "GREEN", "control: pilot is not pil", TR, "Bir maçı tek batarya besler", "Bir maçı tek batarya (pilot) besler"),
    ("K3", "GREEN", "control: LFA outside the LFK sheets", TR, '"overlay.drop.what": "', '"overlay.drop.what": "LFA: '),
]


def run():
    r = subprocess.run(["npx", "vitest", "run", "tests/w-tr-ayna-2.test.ts"], cwd=ROOT, capture_output=True, text=True)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def main():
    rows = []
    ok, line = run()
    rows.append(f"M0   base                                         expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok:
        print("\n".join(rows)); return 1
    held = missed = na = 0
    for name, expect, rule, f, old, new in MUTATIONS:
        p = ROOT / f
        text = p.read_text(encoding="utf-8")
        if text.count(old) != 1:
            na += 1; rows.append(f"{name:4} {rule:44} expect={expect:5} result=NOT APPLIED"); continue
        bak = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, bak)
        try:
            p.write_text(text.replace(old, new), encoding="utf-8"); ok, line = run()
        finally:
            shutil.move(str(bak), str(p))
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:44} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  {line}")
    ok, line = run()
    rows.append(f"M0'  restored                                     expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
