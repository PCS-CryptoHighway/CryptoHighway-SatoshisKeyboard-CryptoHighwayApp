#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-son-islem-576 guards (`tests/w-son-islem-576.test.ts` S1-S3, `tests/web5-sunucu.test.ts` 3, `tests/price-feed.test.ts`)
mutation run (Web Blok 576, X135-w: a quiet symbol is LAST TRADE, not OFFLINE; iOS SKTerminalTazelik.hal).
S-A the flow's 5 s boundary exclusive. S-B the coin's threshold exclusive. S-C a quiet coin is OFFLINE again (the bug).
S-D the dead flow no longer makes OFFLINE (the old per-coin-only rule). S-E socket frames do not count as the flow.
S-F the snapshot without a coin no longer pins OFFLINE. S-G the flow pulse outlives the last feed.
S-H the poll path: a coin the server dropped as quiet is OFFLINE again. S-I its LAST TRADE outlives a dead flow.
S-J an announced coin (COIN_STALE_MS) missing from the snapshot before its first price is OFFLINE.
U-A the market header counts a quiet coin as CONNECTING. U-B the badge has no LAST TRADE. U-C the TR word.
U-D the Coins desk trades on LAST TRADE. U-E the chart does not reread history on OFFLINE → LAST TRADE.
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree (the last check is
`git status` clean).
Usage: python3 karne/web/w-son-islem-576/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
P, ML, SB = "src/sim/prices.ts", "src/screens/terminal/MarketList.tsx", "src/components/layout/StatusBadge.tsx"
T = "tests/w-son-islem-576.test.ts"
TESTS = [T, "tests/web5-sunucu.test.ts", "tests/price-feed.test.ts"]
QUIET_BADGE = """  if (status === 'lastTrade') {
    return <span className="rounded-sm border border-line px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-dim">{t('terminalScreen:feed.lastTrade')}</span>
  }
"""

MUTATIONS = [
    ("S-A", "RED", "the flow's 5 s boundary exclusive (S1)", [(P, "flowAgeMs != null && flowAgeMs <= FLOW_STALE_MS", "flowAgeMs != null && flowAgeMs < FLOW_STALE_MS")]),
    ("S-B", "RED", "the coin's threshold exclusive (S1)", [(P, "o.coinAgeMs != null && o.coinAgeMs <= o.staleMs", "o.coinAgeMs != null && o.coinAgeMs < o.staleMs")]),
    ("S-C", "RED", "a quiet coin on a live flow is OFFLINE again (S1, S2, web5)", [(P, "return waiting ? 'connecting' : 'lastTrade'", "return waiting ? 'connecting' : 'offline'")]),
    ("S-D", "RED", "a dead flow no longer makes OFFLINE (S1, S2)", [(P, "  if (!flowAlive(o.flowAgeMs)) return waiting ? 'connecting' : 'offline'\n", "")]),
    ("S-E", "RED", "socket frames do not count as the flow (S2, web5)", [(P, "if (prices) lastFlowAt = now", "if (prices && !partial) lastFlowAt = now")]),
    ("S-F", "RED", "the snapshot without a coin no longer pins OFFLINE (S2)", [(P, "    if (this.noSource) return\n", "")]),
    ("S-G", "RED", "the flow pulse outlives the last feed (price-feed)", [(P, "      if (flowFeeds === 0) lastFlowAt = 0\n", "")]),
    ("S-H", "RED", "the poll path: a coin the server dropped as quiet is OFFLINE again (S2, web5)", [(P, "          this.serverQuiet = true\n          this.setStatus('lastTrade')", "          this.serverQuiet = true\n          this.setStatus('offline')")]),
    ("S-I", "RED", "the poll path: the dropped coin's LAST TRADE outlives a dead flow (S2)", [(P, "      this.setStatus(flowAlive(flowAgeMs(now)) ? 'lastTrade' : 'offline')", "      this.setStatus('lastTrade')")]),
    ("S-J", "RED", "the poll path: an announced coin never priced is OFFLINE (S2)", [(P, "if (this.lastOk || (this.coin != null && this.coin in COIN_STALE_MS)) {", "if (this.lastOk) {")]),
    ("U-A", "RED", "the market header counts a quiet coin as CONNECTING (S3)", [(ML, "s.status[symbol] === 'live' || s.status[symbol] === 'lastTrade'", "s.status[symbol] === 'live'")]),
    ("U-B", "RED", "the feed badge has no LAST TRADE (S3)", [(SB, QUIET_BADGE, "")]),
    ("U-C", "RED", "the TR word is not the approved one (S3)", [("src/i18n/tr/terminalScreen.json", '"feed.lastTrade": "SON İŞLEM"', '"feed.lastTrade": "SON ISLEM"')]),
    ("U-D", "RED", "the Coins desk trades on LAST TRADE (S3)", [("src/screens/Coins.tsx", "const live = status === 'live' && quote != null", "const live = (status === 'live' || status === 'lastTrade') && quote != null")]),
    ("U-E", "RED", "no history reread on OFFLINE → LAST TRADE (S3)", [("src/sim/candles.ts", "const back = status === 'offline' && (next === 'live' || next === 'lastTrade')", "const back = status === 'offline' && next === 'live'")]),
    ("C1", "GREEN", "control: a comment in the guard", [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in feedStatusOf", [(P, "export function feedStatusOf", "// control\nexport function feedStatusOf")]),
]


def tests():
    r = subprocess.run(["npx", "vitest", "run", *TESTS], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    line = next((l.strip() for l in (r.stdout + r.stderr).splitlines() if l.strip().startswith("Tests")), "Tests ?")
    return r.returncode == 0, line


def compiles():
    return subprocess.run(["npx", "tsc", "--noEmit", "-p", "."], cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL).returncode == 0


def plan(edits):
    """Return {file: new text} or None when an edit does not apply exactly once."""
    out = {}
    for f, old, rep in edits:
        p = ROOT / f
        cur = out[f] if f in out else (p.read_text(encoding="utf-8") if p.exists() else None)
        if cur is None or cur.count(old) != 1: return None
        out[f] = cur.replace(old, rep)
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
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests() if built else (False, "—")
        finally:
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
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
