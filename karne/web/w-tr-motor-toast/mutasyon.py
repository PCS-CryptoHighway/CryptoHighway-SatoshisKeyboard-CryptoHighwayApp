#!/usr/bin/env python3
"""W-tr-motor-toast guards (`tests/w-tr-motor-toast.test.ts` + i18n parity) mutation run.
M1 puts an English literal or an 'en' number back into an engine toast. M2 changes an EN toast word (EN is kept byte
for byte). M3 puts English or a wrong role word back into a TR toast or reason line (TP/SL KARAR 58 c, batarya 59 a,
liderlik tablosu 59 n), sends a toast key back to pending, or brings the English ordinal back to a TR place. M4 sends
the legend claim row back to English or pending. M5 does the same to the AI watch toast.
Controls (an English comment in engine.ts, another Turkish wording of the same TR line) must stay GREEN.
The guards must go RED. Controls must stay GREEN. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE
fails the run. An edit that does not match exactly once is NOT APPLIED and fails the run. Backups go to disk first.
Usage: python3 karne/web/w-tr-motor-toast/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
EN = "src/store/engine.ts"
ET = "src/store/engineText.ts"
AGR = "src/store/agentRuntime.ts"
ORD = "src/i18n/ordinal.ts"
AR = "src/screens/ArenaRoyale.tsx"
SA = "src/screens/arena/ServerArena.tsx"
ENT = "src/i18n/en/terminal.json"
TT = "src/i18n/tr/terminal.json"
EMAN = "src/i18n/en/manipulation.json"
TMAN = "src/i18n/tr/manipulation.json"
EAR = "src/i18n/en/arena.json"
TAR = "src/i18n/tr/arena.json"
TLFK = "src/i18n/tr/lfk.json"
TLT = "src/i18n/tr/liveTerminal.json"
TACC = "src/i18n/tr/account.json"
TAG = "src/i18n/tr/agent.json"
PEND = "src/i18n/tr-pending.json"
TESTS = ["tests/w-tr-motor-toast.test.ts", "tests/i18n-parite.test.ts"]

# (name, expect, rule, [(file, old, new), ...])
MUTATIONS = [
    ("M1a", "RED", "close toast body back to an English literal", [
        (EN, "...closeToast(reason, pos.marketId, pos.side, trade.pnlNet) })", "...closeToast(reason, pos.marketId, pos.side, trade.pnlNet), body: 'Margin lost, battery burned.' })"),
    ]),
    ("M1b", "RED", "whale alarm title built in English", [
        (EN, "...whaleToast(inst.short, e.kind, e.size) })", "...whaleToast(inst.short, e.kind, e.size), title: `Whale alarm · ${inst.short}` })"),
    ]),
    ("M1c", "RED", "focus result body built in English", [
        (EN, "...focusOverToast(run.grade, run.pnl ?? 0, run.score) })", "...focusOverToast(run.grade, run.pnl ?? 0, run.score), body: `${run.score} points` })"),
    ]),
    ("M1d", "RED", "close PnL formatted in English whatever the language", [
        (ET, "msg('terminal:toast.close.pnl', { pnl: fmtSignedUsd(pnlNet, currentLang()) })", "msg('terminal:toast.close.pnl', { pnl: fmtSignedUsd(pnlNet, 'en') })"),
    ]),
    ("M2a", "RED", "EN close title changes a word", [
        (ENT, '"toast.close.stop-loss": "Stop-loss hit · {{market}} {{side}}"', '"toast.close.stop-loss": "Stop loss hit · {{market}} {{side}}"'),
    ]),
    ("M2b", "RED", "EN no-market body changes", [
        (EMAN, "Your margin and gold are back; nothing gained or lost.", "Your margin and gold are back."),
    ]),
    ("M2c", "RED", "EN royale out title changes", [
        (EAR, '"royale.toast.out": "Out of the royale · {{place}}"', '"royale.toast.out": "Out of royale · {{place}}"'),
    ]),
    ("M3a", "RED", "TR stop-loss close title left English", [
        (TT, '"toast.close.stop-loss": "Zarar durdur tetiklendi · {{market}} {{side}}"', '"toast.close.stop-loss": "Stop-loss tetiklendi · {{market}} {{side}}"'),
    ]),
    ("M3b", "RED", "TR liquidation body says pil (KARAR 59 a)", [
        (TT, "Teminat gitti, batarya yandı.", "Teminat gitti, pil yandı."),
    ]),
    ("M3c", "RED", "TR liquidation body says tahta (KARAR 59 n)", [
        (TT, "Zarar liderlik tablosuna sayılır.", "Zarar tahtaya sayılır."),
    ]),
    ("M3d", "RED", "TR whale title says Whale", [
        (TMAN, '"toast.whale.title": "Balina alarmı · {{instrument}}"', '"toast.whale.title": "Whale alarmı · {{instrument}}"'),
    ]),
    ("M3e", "RED", "TR duel liquidated left English", [
        (TAR, '"duel.toast.liquidated": "Düello: likide edildi"', '"duel.toast.liquidated": "Duel: liquidated"'),
    ]),
    ("M3f", "RED", "TR focus result says points", [
        (TLFK, '"focus.toast.result": "{{pnl}} · {{score}} puan"', '"focus.toast.result": "{{pnl}} · {{score}} points"'),
    ]),
    ("M3g", "RED", "a focus toast key back to pending", [
        (PEND, '  "lfk": [],', '  "lfk": [\n    "focus.toast.over"\n  ],'),
    ]),
    ("M3h", "RED", "TR history reason says stop-loss again", [
        (TT, '"history.reason.stop-loss": "zarar durdur"', '"history.reason.stop-loss": "stop-loss"'),
    ]),
    ("M3i", "RED", "TR live orders take-profit left English", [
        (TLT, '"orders.tp": "Kâr al"', '"orders.tp": "Take-profit"'),
    ]),
    ("M3j", "RED", "TR ordinal groups like EN", [
        (ORD, "`${fmtInt(n, 'tr')}.`", "`${fmtInt(n, 'en')}.`"),
    ]),
    ("M3k", "RED", "royale screen back to the English ordinal", [
        (AR, "fmtInt, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd }", "fmtInt, fmtOrdinal, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd }"),
        (AR, "{ place: ordinal(place) }), tone: 'text-ember' }", "{ place: fmtOrdinal(place) }), tone: 'text-ember' }"),
    ]),
    ("M3l", "RED", "server royale table back to the English ordinal", [
        (SA, "fmtInt, fmtPct, fmtPrice, fmtUsd }", "fmtInt, fmtOrdinal, fmtPct, fmtPrice, fmtUsd }"),
        (SA, "r.place != null ? ordinal(r.place) : '—'}</b>", "r.place != null ? fmtOrdinal(r.place) : '—'}</b>"),
    ]),
    ("M3m", "RED", "royale toast place spelled the EN way", [
        (ET, "msg('arena:royale.toast.out', { place: ordinal(place) })", "msg('arena:royale.toast.out', { place: `${place}th` })"),
    ]),
    ("M4a", "RED", "TR legend claim row left English", [
        (TACC, '"activity.kind.SK_LEGEND_CLAIM": "Satoshi’s Keyboard alındı"', '"activity.kind.SK_LEGEND_CLAIM": "Satoshi’s Keyboard claim"'),
    ]),
    ("M4b", "RED", "legend claim row back to pending", [
        (PEND, '    "nfts.empty",\n', '    "nfts.empty",\n    "activity.kind.SK_LEGEND_CLAIM",\n'),
    ]),
    ("M5a", "RED", "AI watch toast body back to an English literal", [
        (AGR, "body: msg('agent:toast.watchMoveBody') })", "body: 'A market your AI watches moved fast.' })"),
    ]),
    ("M5b", "RED", "AI watch percent formatted in English", [
        (AGR, "pct: fmtPct(pct, currentLang()) }), body: msg('agent:toast.watchMoveBody')", "pct: fmtPct(pct, 'en') }), body: msg('agent:toast.watchMoveBody')"),
    ]),
    ("M5c", "RED", "TR AI watch title left English", [
        (TAG, '"toast.watchMove": "SK·AI · {{market}} 5 dakikada {{pct}}"', '"toast.watchMove": "SK·AI · {{market}} {{pct}} in 5 minutes"'),
    ]),
    ("C1", "GREEN", "control: an English comment in engine.ts", [
        (EN, "export function closeWithFeedback(", "// A liquidation closes the position and burns the battery.\nexport function closeWithFeedback("),
    ]),
    ("C2", "GREEN", "control: another Turkish wording of the royale line", [
        (TAR, "sıradaki elenen muhtemelen sen olacaksın.", "sıradaki elenen büyük olasılıkla sensin."),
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
