#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-akis-464 guards (`tests/w-akis-464.test.ts` A1-A4, `tests/price-feed.test.ts` panel guard) mutation run
(Web Blok 464 · W-2, DERSLER KARAR 135 a: the Perps flow panel is fed by GET /sk/flow and the `sk:flow` socket nudge).
F-A the panel no longer starts the watch. F-B the poll goes back to a local feed. F-C the endpoint path moves to the old
/sk/terminal/flow. F-D closed reads as OFFLINE. F-E LIVE before any answer. F-F the sk:flow frame is not heard. F-G every
sk:update tur asks again. F-H the sk topic is not subscribed. F-I the panel hard-codes the OFFLINE badge. F-J the info
sheet reads the local book. F-K the panel calls itself Jupiter again. F-L the info sheet says OFFLINE without being
offline (onay 112 SOR-1).
Controls (comments) must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first.
Usage: python3 karne/web/w-akis-464/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ST, PN, AG, SK = "src/store/perpsFlow.ts", "src/screens/terminal/PerpsFlowPanel.tsx", "src/content/info/live/agent.ts", "src/api/sk.ts"
TESTS = ["tests/w-akis-464.test.ts", "tests/price-feed.test.ts", "tests/api-contract.test.ts"]
POLL = "holdPoll('sk/flow', FLOW_POLL_MS, fetchFlow, applyFlow, true)"
LOCAL = ("holdPoll('sk/flow', FLOW_POLL_MS, async () => ({ ok: true as const, data: { threshold: { usd: 0, op: '>=', sourceCode: 'local' }, "
         "items: [], liq10m: { longs: 0, shorts: 0, count: 0 }, windowMs: 600_000, at: new Date().toISOString() } }), applyFlow, true)")

MUTATIONS = [
    ("F-A", "RED", "the panel no longer starts the watch (A4)", [(PN, "useEffect(() => startFlowWatch(), [])", "useEffect(() => {}, [])\n  void startFlowWatch")]),
    ("F-B", "RED", "the poll goes back to a local feed (A1, A2)", [(ST, POLL, LOCAL)]),
    ("F-C", "RED", "the path moves to /sk/terminal/flow (A1, A3)", [(SK, "apiGet('/sk/flow', parseFlow", "apiGet('/sk/terminal/flow', parseFlow")]),
    ("F-D", "RED", "closed reads as OFFLINE (A2)", [(ST, "return answer && answer.reason === 'offline' ? 'offline' : 'connecting'", "return answer ? 'offline' : 'connecting'")]),
    ("F-E", "RED", "LIVE before any answer (A1)", [(ST, "  if (answer?.ok) return 'live'", "  if (answer === undefined || answer.ok) return 'live'")]),
    ("F-F", "RED", "the sk:flow frame is not heard (A3)", [(ST, "if (f?.tur !== 'sk:flow') return", "if (f?.tur !== 'sk:flows') return")]),
    ("F-G", "RED", "every sk:update tur asks again (A3)", [(ST, "if (f?.tur !== 'sk:flow') return", "if (f == null) return")]),
    ("F-H", "RED", "the sk topic is not subscribed (A3)", [(ST, "const stopTopic = wantTopic('sk')", "const stopTopic = () => {}\n  void wantTopic")]),
    ("F-I", "RED", "the panel hard-codes the OFFLINE badge (A4, price-feed)", [(PN, "<StatusBadge status={flowBadge(answer)} />", '<StatusBadge status="offline" />\n          {flowBadge(answer) && null}')]),
    ("F-J", "RED", "the info sheet reads the local book (A4)", [(AG, "import { useServerFlow } from '../../../store/perpsFlow'", "import { usePerpsFeed, useServerFlow } from '../../../store/perpsFlow'"),
                                                              (AG, "const answer = useServerFlow.getState().answer", "const answer = usePerpsFeed.getState().events.length > 0 ? useServerFlow.getState().answer : undefined")]),
    ("F-K", "RED", "the panel calls itself Jupiter again (A4)", [(PN, "// Big positions and liquidations among", "// Big positions on Jupiter Perps.\n// Big positions and liquidations among")]),
    ("F-L", "RED", "the info sheet says OFFLINE for closed/signed out (A5, onay 112)", [(AG, "answer.reason === 'offline' ? L('flow.offline')", "answer.reason !== 'refused' ? L('flow.offline')")]),
    ("C1", "GREEN", "control: a comment in the flow store", [(ST, "export function startFlowWatch", "// control\nexport function startFlowWatch")]),
    ("C2", "GREEN", "control: a comment in the panel", [(PN, "export function PerpsFlowPanel", "// control\nexport function PerpsFlowPanel")]),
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
