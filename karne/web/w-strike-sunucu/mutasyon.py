#!/usr/bin/env python3
"""W-strike-sunucu guards (`tests/w-strike-sunucu.test.ts` K1–K4 · A0–A7 · R1–R7 · D1–D2 · I · J + w-details-125 S/T,
w-tr-taslak B1, crowd-gate) mutation run (Web Blok 151: First Strike on the game server).
M1 a local sk-core position back on the product path, M2 fee forgiveness accepted, M3 the empty percent, M4 the tier
column, M5 the 1 h mirror, M6 "this minute", M7 presence/made-up count instead of the field, M8 250 ms polls, M9 a local
close on 409, M10 local gold, M11 the chat outside SIM_CROWD, M12 the ledger emptied, M13 a breakdown on VOID, M14 the
own row always YOU, M15 gross summed here, M16 "costs on us" back, M17 the last mark kept with no answer, M18 the gate
on /sk/bootstrap, M19 the poll not aligned to remainingMs, M20 STRIKE_OPEN unmapped, M21 the device reads the server's
endsAt, M22 presenter gold, M23 presenter fee 6 bps, M24 a CLOSE in flight sent twice.
Controls (comments) must stay GREEN.
Runs against SK_SERVER_DIR/SK_SERVER_REF (default ../Server-136 @ 9a2ed6a2) and SK_IOS_DIR (default ../IOS, b139eef4).
An edit is (file, old, new): old must match exactly once (else NOT APPLIED); old=None creates the file, new=None deletes
it. Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
M25–M28 (Blok 152 contract): the press skips the guest, keys closed while sign-in is set up, a guest refusal shown as
the module closed, the gate not asked after the guest. MUT_ONLY=M25,M26 runs a subset (controls by name too).
Usage: python3 karne/web/w-strike-sunucu/mutasyon.py
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ENV = {**os.environ, "SK_SERVER_DIR": os.environ.get("SK_SERVER_DIR", "../Server-136"), "SK_SERVER_REF": os.environ.get("SK_SERVER_REF", "9a2ed6a2")}
T = "tests/w-strike-sunucu.test.ts"
TR = "src/i18n/tr/"
EN = "src/i18n/en/"
API = "src/api/strike.ts"
FLOW = "src/screens/onboarding/strikeFlow.ts"
STAGE = "src/screens/onboarding/StrikeStage.tsx"
SLIDE = "src/screens/onboarding/LeaderboardSlide.tsx"
JUMP = "src/screens/onboarding/jump.ts"
FIELD = "packages/sk-core/src/rules/field.ts"
LEDGER = "src/i18n/tr-onaysiz.json"
TESTS = [T, "tests/w-details-125.test.ts", "tests/w-tr-taslak.test.ts", "tests/crowd-gate.test.ts", "tests/w-kimlik.test.ts"]

MUTATIONS = [
    ("M1", "RED", "a local sk-core position on the product path (A7)", [(FLOW, "import { useOnboarding } from './onboarding'\n", "import { useOnboarding } from './onboarding'\nimport { openPosition } from '@ch/sk-core/rules/perps'\nexport const localOpen = openPosition\n")]),
    ("M2", "RED", "the parser accepts waived: true (K2, KARAR 3)", [(API, "  if (!b || b.waived !== false) return null\n", "  if (!b) return null\n")]),
    ("M3", "RED", "a null percentile printed as 'You beat %' (R1)", [(STAGE, "    if (field.percentile == null) return <span>{t('strike:result.first', { h: field.windowHours })}</span>\n", "")]),
    ("M4", "RED", "the tier column back on the board (R2)", [(SLIDE, "import { useOnboarding } from './onboarding'\n", "import { useOnboarding } from './onboarding'\nimport { tierName } from '@ch/sk-core/rules/keyboard'\n"), (SLIDE, "                    <span className=\"min-w-0 flex-1 truncate\">{row.handle}</span>\n", "                    <span className=\"min-w-0 flex-1 truncate\">{row.handle}</span>\n                    <span>{tierName((row as unknown as { tier: Parameters<typeof tierName>[0] }).tier)}</span>\n")]),
    ("M5", "RED", "the window mirror says 1 h (w-details-125 S3)", [(FIELD, "export const STRIKE_WINDOW_HOURS = 24", "export const STRIKE_WINDOW_HOURS = 1")]),
    ("M6", "RED", "the board title says THIS MINUTE (R6, S1)", [(EN + "strike.json", '"board.title": "FIRST STRIKE · LAST {{h}} H"', '"board.title": "FIRST STRIKE · THIS MINUTE"')]),
    ("M7", "RED", "players live drawn when the server could not read it (R3)", [(SLIDE, "          {field.playersLive != null && (", "          {(\n"), (SLIDE, "fmtInt(field.playersLive, currentLang())", "fmtInt(field.playersLive ?? 3_000, currentLang())")]),
    ("M8", "RED", "polls every 250 ms (K4)", [(API, "export const STRIKE_POLL_MS = 1000", "export const STRIKE_POLL_MS = 250")]),
    ("M9", "RED", "a 409 on CLOSE closes locally (A4)", [(FLOW, "  o().patch({ closing: false, strikeNote: strikeFailure(r) })", "  o().patch({ closing: false, beat: 'strike-result', strikeNote: null })")]),
    ("M10", "RED", "the gold goes into the local store (A2/A7)", [(FLOW, "import { useOnboarding } from './onboarding'\n", "import { useOnboarding } from './onboarding'\nimport { useGame } from '../../store/store'\n"), (FLOW, "  // The gold went into the server's ledger", "  useGame.getState().finishFirstStrike(result.pnlNet ?? 0, result.won === true)\n  // The gold went into the server's ledger")]),
    ("M11", "RED", "the chat line outside SIM_CROWD (R7, KARAR 21)", [(SLIDE, "    if (!SIM_CROWD) return () => window.clearTimeout(up)\n", "")]),
    ("M12", "RED", "a new TR line taken off the ledger by its writer (D2, KARAR 81)", [(LEDGER, '    "offer.closed",\n', "")]),
    ("M13", "RED", "a breakdown made up on VOID (A5)", [(STAGE, "        <p className=\"mt-3 text-sm text-amber\">{t('strike:result.void')}</p>\n", "        <>\n          <p className=\"mt-3 text-sm text-amber\">{t('strike:result.void')}</p>\n          <Breakdown r={{ ...outcome, gross: 0, pnlNet: 0 }} />\n        </>\n")]),
    ("M14", "RED", "the own row always YOU (R4, S4)", [(SLIDE, "{handle ?? t('strike:board.you')}", "{t('strike:board.you')}")]),
    ("M15", "RED", "gross summed here, not the server's (D1)", [(STAGE, "value={fmtSignedUsd(r.gross, lang())}", "value={fmtSignedUsd((r.pnlNet ?? 0) + (r.costs?.total ?? 0), lang())}")]),
    ("M16", "RED", "'costs are on us' back on the live card (R5, I)", [(EN + "strike.json", '"live.fee": "Real costs: {{bps}} per fill · opening paid {{fee}}"', '"live.fee": "Costs are on us for your First Strike"')]),
    ("M17", "RED", "no answer keeps the last mark (A3)", [(FLOW, "  if (cur?.live) o().patch({ strike: { ...cur, live: { ...cur.live, live: false, price: null, pnlNet: null, pnlPct: null } } })\n", "")]),
    ("M18", "RED", "the gate asks /sk/bootstrap (K3)", [(API, "apiGet('/sk/onboarding', parseOnboardingGate", "apiGet('/sk/bootstrap', parseOnboardingGate")]),
    ("M19", "RED", "the last poll not aligned to remainingMs (K4, A2)", [(API, "  return Math.min(STRIKE_POLL_MS, remainingMs)", "  return STRIKE_POLL_MS")]),
    ("M20", "RED", "STRIKE_OPEN not mapped (K3, A6)", [(API, "  if (r.status === 409 && r.code === 'STRIKE_OPEN') return 'acikStrikeVar'\n", "")]),
    ("M21", "RED", "the device counts to the server's endsAt (A2)", [(FLOW, "live: r.data, endsAtMs: clock.now() + Math.max(0, r.data.remainingMs) }", "live: r.data, endsAtMs: Date.parse(r.data.endsAt) }")]),
    ("M22", "RED", "the presenter credits gold (J)", [(JUMP, "    gold: 0,\n", "    gold: 50,\n")]),
    ("M23", "RED", "the presenter's fee is the stale 6 bps (J)", [(JUMP, "export const PRESENTER_FEE_BPS = 10", "export const PRESENTER_FEE_BPS = 6")]),
    ("M24", "RED", "a CLOSE in flight sent twice (A4)", [(FLOW, "  if (!id || o().closing || o().beat !== 'strike-live') return\n", "  if (!id || o().beat !== 'strike-live') return\n")]),
    ("M25", "RED", "the press skips the guest (G2)", [(FLOW, "  if (!getSession()) {\n    const g = await ensureGuestSession()", "  if (false as boolean) {\n    const g = await ensureGuestSession()")]),
    ("M26", "RED", "keys stay closed while sign-in is set up (G1)", [(FLOW, "gate: authStatus() === 'unconfigured' ? 'closed' : 'guest'", "gate: 'closed'")]),
    ("M27", "RED", "a guest refusal shown as the module closed (G3)", [(FLOW, "      o().patch({ beat: 'strike-offer', strike: null, guestNote: g.reason,", "      o().patch({ beat: 'strike-offer', strike: null, strikeNote: 'modulKapali', guestNote: null,")]),
    ("M28", "RED", "the guest made, the gate not asked again (G4)", [(FLOW, "  if (o().gate !== 'open') {\n    await loadStrikeGate()", "  if (false as boolean) {\n    await loadStrikeGate()")]),
    ("C1", "GREEN", "control: a comment in strikeFlow", [(FLOW, "export const TRANSFORM_MS = 900", "// control\nexport const TRANSFORM_MS = 900")]),
    ("C2", "GREEN", "control: a comment in LeaderboardSlide", [(SLIDE, "export function LeaderboardSlide() {", "// control\nexport function LeaderboardSlide() {")]),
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
    only = set(filter(None, os.environ.get("MUT_ONLY", "").split(",")))
    for name, expect, rule, edits in MUTATIONS:
        if only and name not in only: continue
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "packages"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS) if not only else len(only)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
