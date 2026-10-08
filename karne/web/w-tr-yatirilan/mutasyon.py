#!/usr/bin/env python3
"""W-tr-yatirilan guards (`tests/w-tr-yatirilan.test.ts` + i18n parity) mutation run.
Y1 puts "bankroll"/"bankrol"/"sermaye" back on a stake line (catalog or drawn literal). Y2 sends a stake activity row
back to pending or English. Y3 puts English back in the bell (kind label, header, built notice text, raw title). Y4
mixes the glossary: a pressed keycap called "kapak", a cosmetic keycap called bare "tuş", the tape called "bant".
Controls (öz sermaye in TR, a field named bankrollUsd) must stay GREEN.
The guards must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-tr-yatirilan/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
EM4 = "src/i18n/en/m4.json"
TM4 = "src/i18n/tr/m4.json"
TACC = "src/i18n/tr/account.json"
PEND = "src/i18n/tr-pending.json"
NB = "src/components/layout/NoticeBell.tsx"
NT = "src/store/noticeText.ts"
EN = "src/store/engine.ts"
ST = "src/store/store.ts"
GR = "src/content/info/live/growth.ts"
TGR = "src/i18n/tr/growth.json"
TMF = "src/i18n/tr/mergeFall.json"
TINF = "src/i18n/tr/info.json"
TCOM = "src/i18n/tr/common.json"
TTERM = "src/i18n/tr/terminal.json"
TMAN = "src/i18n/tr/manipulation.json"
API = "src/api/m4.ts"
TESTS = ["tests/w-tr-yatirilan.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("Y1a", "RED", "EN void line says bankroll again", [
        (EM4, '"Session void ({{reason}}): the stake went back."', '"Session void ({{reason}}): the bankroll went back."'),
    ]),
    ("Y1b", "RED", "TR royale refund says bankrol", [
        (TM4, "Yatırılan tutar ve batarya geri verildi.", "Bankrol ve batarya geri verildi."),
    ]),
    ("Y1c", "RED", "TR funds line says sermaye", [
        (TM4, '"yatırılan tutar için yeterli sanal dolar yok"', '"sermaye için yeterli sanal dolar yok"'),
    ]),
    ("Y1d", "RED", "a drawn literal says bankroll", [
        (EN, "body: reason === 'liquidation' ? 'Margin lost, battery burned.", "body: reason === 'liquidation' ? 'Margin and bankroll lost, battery burned."),
    ]),
    ("Y1e", "GREEN", "control: a field named bankrollUsd is not text", [
        (API, "  bankrollUsd: number\n  startedAt: string", "  bankrollUsd: number\n  bankrollUsdShown?: number\n  startedAt: string"),
    ]),
    ("Y1f", "GREEN", "control: öz sermaye (equity) in TR", [
        (TM4, '"yatırılan tutar için yeterli sanal dolar yok"', '"yatırılan tutar için yeterli sanal dolar yok (öz sermaye ayrı)"'),
    ]),
    ("Y2a", "RED", "Arena stake row back to pending", [
        (PEND, '    "nfts.empty",\n', '    "nfts.empty",\n    "activity.kind.SK_ARENA_STAKE",\n'),
    ]),
    ("Y2b", "RED", "focus stake row loses yatırılan", [
        (TACC, '"Odak seansına yatırılan"', '"Odak seansı girişi"'),
    ]),
    ("Y3a", "RED", "kind label hard-coded English again", [
        (NT, "  return t(`growth:notify.kind.${kind}`)", "  return { liquidation: 'LIQUIDATION', reward: 'REWARD', dropped: 'RANK' }[kind]"),
    ]),
    ("Y3b", "RED", "TR kind label left English", [
        (TGR, '"notify.kind.liquidation": "LİKİDASYON"', '"notify.kind.liquidation": "LIQUIDATION"'),
    ]),
    ("Y3c", "RED", "bell header back to an English literal", [
        (NB, "{t('growth:notify.bell.title')} <Info", "NOTIFICATIONS · WEB PUSH IN THE PRODUCT <Info"),
    ]),
    ("Y3d", "RED", "liquidation notice built as English text", [
        (NT, "    title: msg('growth:notify.liquidation.title', { market, side: side.toUpperCase() }),", "    title: `Liquidation is close · ${market} ${side.toUpperCase()}`,"),
    ]),
    ("Y3e", "RED", "TR dropped body left English", [
        (TGR, '"notify.dropped.body": "Sıran #{{before}} → #{{rank}} oldu."', '"notify.dropped.body": "You slipped from #{{before}} to #{{rank}}."'),
    ]),
    ("Y3f", "RED", "bell draws the raw title (no render)", [
        (NB, "{renderMsg(t, n.title)}", "{String(n.title)}"),
    ]),
    ("Y3g", "RED", "store builds the reward title in English", [
        (ST, "...rewardNotice(record),", "title: 'Rewards landed in your wallet', body: record.summary,"),
    ]),
    ("Y3h", "RED", "bell ⓘ live line takes the raw title", [
        (GR, "title: renderMsg(t, latest.title)", "title: String(latest.title)"),
    ]),
    ("Y3i", "RED", "EN reward-none body drifts", [
        ("src/i18n/en/growth.json", '"notify.reward.noneBody": "No rank in a paid top 100 this time."', '"notify.reward.noneBody": "No paid rank this time."'),
    ]),
    ("Y4a", "RED", "pressed keycap called kapak", [
        (TINF, '"mf.next.title": "Sonraki tuş"', '"mf.next.title": "Sonraki tuş kapağı"'),
    ]),
    ("Y4b", "RED", "cosmetic keycap called bare tuş", [
        (TCOM, "kalan tuş kapakları.", "kalan tuşlar."),
    ]),
    ("Y4c", "RED", "terminal tape line says bant", [
        (TTERM, '"› şerit okunuyor…"', '"› bant okunuyor…"'),
    ]),
    ("Y4d", "RED", "terminal tape line back to pending", [
        (PEND, '    "ai.chip.brief",\n', '    "ai.chip.brief",\n    "ai.typing",\n'),
    ]),
    ("Y4e", "RED", "TAPE title says BANT", [
        (TMAN, '"ŞERİT"', '"BANT"'),
    ]),
]

def tests():
    r = subprocess.run(["npx", "vitest", "run", "--project", "rules", *TESTS], cwd=ROOT, capture_output=True, text=True)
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
