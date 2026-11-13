#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-17 guard (`tests/w-train-p17.test.ts` T1-T5) mutation run: P17 kabul-ret pinned to iOS SKP17Sunum / SKP17KarneSunum /
probe / fixtures / words / Server lists. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/w-17/mutasyon.py
(the W-10 harness, karne/web/w-10/mutasyon.py)
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p17.test.ts"
S = "src/screens/train/patterns/accept-reject/sunum.ts"
V = "src/screens/train/patterns/AcceptReject.tsx"
P = "src/screens/train/patterns/AcceptRejectParts.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("K-A", "RED", "TURNED in the loss role", None, None, [(S, "if (st === 'held') return 'veri'", "if (st === 'held') return 'zarar'")]),
    ("K-B", "RED", "scoring reads closes, not closes + 1", None, None, [(S, "if (st === 'eval') return Math.min(Math.max(closes ?? 0, 0) + 1, top)", "if (st === 'eval') return Math.min(Math.max(closes ?? 0, 0), top)")]),
    ("K-C", "RED", "ended CANDLE not clamped at K", None, None, [(S, "if (tested(st)) return Math.min(Math.max(closes ?? 0, 0), top)", "if (tested(st)) return Math.max(closes ?? 0, 0)")]),
    ("K-D", "RED", "the list not cut at 3", None, None, [(S, "return [...open, ...ended].slice(0, 3)", "return [...open, ...ended]")]),
    ("K-E", "RED", "ended zones oldest first", None, None, [(S, ".sort((a, b) => (b.resT ?? 0) - (a.resT ?? 0))", ".sort((a, b) => (a.resT ?? 0) - (b.resT ?? 0))")]),
    ("K-F", "RED", "an ended band outside the window drawn", None, None, [(S, "if (windowStartMs == null || z.resT == null || z.resT < windowStartMs) return []", "if (windowStartMs == null || z.resT == null) return []")]),
    ("K-G", "RED", "record pending after the draft (order)", None, None, [(S, "  if (p.recordPending) return { kind: 'record' }\n  if (p.hasDraft) return { kind: 'draft' }", "  if (p.hasDraft) return { kind: 'draft' }\n  if (p.recordPending) return { kind: 'record' }")]),
    ("K-H", "RED", "a draft refusal leaves the buttons open", None, None, [(S, "lockOpen && refusal == null && !busy && !offline", "lockOpen && !busy && !offline")]),
    ("K-I", "RED", "4H look allows drawing", None, None, [(S, "offline || lockOpen !== true || !drawInterval", "offline || lockOpen !== true")]),
    ("K-J", "RED", "draft side inverted", None, None, [(S, "(start + end) / 2 > liveY ? 'S' : 'R'", "(start + end) / 2 > liveY ? 'R' : 'S'")]),
    ("K-K", "RED", "tap sent as true/false text", None, None, [(S, "dokunus: d.tap ? '1' : '0'", "dokunus: String(d.tap)")]),
    ("K-L", "RED", "N1: the preview's ATR before the visible one", None, None, [(S, "(fin(visibleAtr) ? visibleAtr : fin(previewAtr) ? previewAtr : null)", "(fin(previewAtr) ? previewAtr : fin(visibleAtr) ? visibleAtr : null)")]),
    ("K-M", "RED", "a wick above 1 printed", None, None, [(S, "if (!fin(f) || f < 0 || f > 1) return DASH", "if (!fin(f) || f < 0) return DASH")]),
    ("K-N", "RED", "the distance gap with price digits (P17 table is whole dollars)", None, None, [(S, "return `${n2(atr, l)} ATR · $${n0(price, l)}`", "return `${n2(atr, l)} ATR · $${n2(price, l)}`")]),
    ("K-O", "RED", "MAXZ lock says the P17 lock word", None, None, [(S, "if (reason === 'MAXZ' || reason === 'TUR_DOLU') return `p17.ret.${reason}`", "if (reason === 'MAXZ' || reason === 'TUR_DOLU') return `p17.kilit.${reason}`")]),
    ("K-P", "RED", "RIGHT / WRONG swapped", None, None, [(S, "(d == null ? null : d ? 'p09.dogru' : 'p09.yanlis')", "(d == null ? null : d ? 'p09.yanlis' : 'p09.dogru')")]),
    ("K-Q", "RED", "a right read in the data role", None, None, [(S, "(d ? 'kazanc' : 'zarar')", "(d ? 'veri' : 'zarar')")]),
    ("K-R", "RED", "the VOID row always", None, None, [(S, "if (t.voidN > 0) out.push", "if (t.voidN >= 0) out.push")]),
    ("K-S", "RED", "a ratio with b 0 printed", None, None, [(S, "(has && b > 0 ?", "(has ?")]),
    ("K-T", "RED", "a VOID round gives the streak", None, None, [(S, "if (p.roundVoid || p.campaign === 'VOID')", "if (p.campaign === 'VOID')")]),
    ("K-U", "RED", "frame 5 drawn before 3 scored", None, None, [(S, "if (d.dogruOk == null || d.dogruN == null) {", "if (d.dogruOk == null || d.dogruN == null) { if (Number.isFinite(0)) return { title: w.t('p17.okumaSonuclari'), right: { text: '0', role: 'kazanc' }, lines: [], empty: null }")]),
    ("K-V", "RED", "ALL ROUNDS with no read", None, None, [(S, "(d == null || d.okunan <= 0 ? DASH", "(d == null ? DASH")]),
    ("K-W", "RED", "an unknown read gets a word", None, None, [(S, "okuma: z.okuma === 'KABUL' || z.okuma === 'RET' ? z.okuma : null", "okuma: String(z.okuma)")]),
    ("K-X", "RED", "the preview asked without the draft", None, None, [(V, "fetchPreview(campaign.id, previewQuery(draft), readPreview, c.signal)", "fetchPreview(campaign.id, previewQuery(null), readPreview, c.signal)")]),
    ("K-Y", "RED", "a dead feed is not OFFLINE", None, None, [(V, "const offline = readFailed || chartOffline || unreadable || preview?.neden === 'OFFLINE'", "const offline = readFailed || unreadable || preview?.neden === 'OFFLINE'")]),
    ("K-Z", "RED", "the read buttons never close", None, None, [(V, "disabled={!on} aria-busy", "disabled={false} aria-busy")]),
    ("K-AA", "RED", "HAZIR_DEGIL makes up its count", None, None, [(V, "preview?.kilitMum != null ? n0(preview.kilitMum) : '—'", "n0(preview?.kilitMum ?? 21)")]),
    ("K-AB", "RED", "the decision body built by hand", None, None, [(V, "openRound('kabul-ret', decisionBody(draft, read))", "openRound('kabul-ret', { cizim: { a: draft.a, b: draft.b, dokunus: draft.tap }, okuma: read })")]),
    ("K-AC", "RED", "a P17 refusal said as the general line", None, None, [(V, "if (key) return say(words.t(key", "if (key && Number.isNaN(0)) return say(words.t(key")]),
    ("K-AD", "RED", "the right/wrong tail dropped from the zone row", None, None, [(V, "{tail && z.dogru != null &&", "{tail && z.dogru != null && Number.isNaN(0) &&")]),
    ("K-AE", "RED", "the server's event sentence dropped", None, None, [(V, "const event = raw?.olay ? sentenceText(raw.olay, sentences) : null", "const event = null")]),
    ("K-AF", "RED", "the running scorecard shown with no read", None, None, [(P, "if (campaign.state === 'ACIK' && !hasRead(k)) return null", "if (false) return null")]),
    ("K-AG", "RED", "a closed round reads its live zones", None, None, [(P, "if (Array.isArray(rec)) return rec", "if (Array.isArray(rec) && false) return rec")]),
    ("K-AH", "RED", "the draft range cut at 375 px", None, None, [(V, '<span className="shrink-0 text-xs tabular-nums text-fg">{d ? rangeText', '<span className="min-w-0 truncate text-xs tabular-nums text-fg">{d ? rangeText')]),
    ("K-AI", "RED", "the scorecard state word cut at 375 px", None, None, [(P, "${!head && i === 3 ? 'break-words' : 'truncate'}", "${'truncate'}")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(S, "export type Visible = ", "// control\nexport type Visible = ")]),
]


def tests(pattern=None, files=None):
    cmd = ["npx", "vitest", "run", "--project", "rules", *(files or [T])] + (["-t", pattern] if pattern else [])
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    out = r.stdout + r.stderr
    line = next((l.strip() for l in out.splitlines() if l.strip().startswith("Tests")), "Tests ?")
    # A -t pattern that matched nothing would be a silent pass: at least one test must have run.
    ran = "passed" in line or "failed" in line
    return r.returncode == 0 and ran, line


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
    rows.append(f"M0   {'base (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok or not compiles():
        print("\n".join(rows + ["base not green or not compiling"])); return 1
    held = missed = na = nc = 0
    for name, expect, rule, files, pattern, edits in MUTATIONS:
        if pattern or files:
            ok0, line0 = tests(pattern, files)
            if not ok0:
                missed += 1; rows.append(f"{name:4} {rule:52} target '{pattern}' not green on base: {line0}"); print(rows[-1], flush=True); continue
        new = plan(edits)
        if new is None:
            na += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NOT APPLIED"); print(rows[-1], flush=True); continue
        baks = {}
        try:
            for f, text in new.items():
                p = ROOT / f
                baks[f] = p.with_name(p.name + ".MUTYEDEK"); shutil.copy2(p, baks[f])
                p.write_text(text, encoding="utf-8")
            built = compiles()
            ok, line = tests(pattern, files) if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  {(files or [T])[0]} -t {pattern or '(whole file)'}  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
