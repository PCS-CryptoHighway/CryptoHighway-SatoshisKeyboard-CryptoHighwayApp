#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-16 guard (`tests/w-train-p16.test.ts` T1-T5) mutation run: P16 itki pinned to iOS SKP16Sunum / SKP16KarneSunum / the probe /
the t9 fixture / words / Server names / the Server-built frames. Each mutant breaks one piece of the rule; controls must stay
GREEN. An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else editing
src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/w-16/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p16.test.ts"
S = "src/screens/train/patterns/impulse/sunum.ts"
V = "src/screens/train/patterns/Impulse.tsx"
P = "src/screens/train/patterns/ImpulseParts.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("I-A", "RED", "short drops a lone USDT", None, None, [(S, "s.endsWith('USDT') && s.length > 4 ?", "s.endsWith('USDT') ?")]),
    ("I-B", "RED", "arrow of 0 is up", None, None, [(S, "(yon > 0 ? '↑' : yon < 0 ? '↓' : '')", "(yon >= 0 ? '↑' : '↓')")]),
    ("I-C", "RED", "multiple with free digits", None, None, [(S, "fmtMultiplier(x, lang, { min: 2, max: 2 })", "fmtMultiplier(x, lang, { min: 0, max: 2 })")]),
    ("I-D", "RED", "body with one digit", None, None, [(S, "fmtPercent(p, lang, { min: 0, max: 0 }) : DASH)", "fmtPercent(p, lang, { min: 1, max: 1 }) : DASH)")]),
    ("I-E", "RED", "mode: call before a failed read", None, None, [(S, "  if (readFailed) return 'cevrimdisi'\n  if (callOn) return 'cagri'\n", "  if (callOn) return 'cagri'\n  if (readFailed) return 'cevrimdisi'\n")]),
    ("I-F", "RED", "mode: no watch = warming up", None, None, [(S, "  if (!watchOn) return 'cevrimdisi'\n", "  if (!watchOn) return 'isinma'\n")]),
    ("I-G", "RED", "tab: the counter not capped at M", None, None, [(S, "counter(Math.min(p.mumSayisi, m), m, lang)", "counter(p.mumSayisi, m, lang)")]),
    ("I-H", "RED", "tab: record wait read as scoring", None, None, [(S, "return p.kayitBekleniyor ? { kind: 'kayit', counter: s } : { kind: 'mum', counter: s }", "return { kind: 'mum', counter: s }")]),
    ("I-I", "RED", "tab: measure role amber", None, None, [(S, "(t.kind === 'olcu' ? 'veri' : t.kind === 'yok' ? 'soluk' : 'amber')", "(t.kind === 'yok' ? 'soluk' : 'amber')")]),
    ("I-J", "RED", "✓ volume at equality", None, None, [(S, "volK != null && o.hacimKati > volK", "volK != null && o.hacimKati >= volK")]),
    ("I-K", "RED", "✓ range strict", None, None, [(S, "rangeK != null && o.aralikBirim >= rangeK", "rangeK != null && o.aralikBirim > rangeK")]),
    ("I-L", "RED", "✓ body: the ratio not in percent", None, None, [(S, "o.govdeYuzdesi >= ratePercent(bodyMin)", "o.govdeYuzdesi >= bodyMin")]),
    ("I-M", "RED", "✓ without a constant (made-up threshold)", None, None, [(S, "aralikTik: rangeK != null && o.aralikBirim >= rangeK", "aralikTik: o.aralikBirim >= (rangeK ?? 1.5)")]),
    ("I-N", "RED", "last impulses oldest first", None, None, [(S, "rows.flat().sort((a, b) => b.mumMs - a.mumMs).slice(0, 3)", "rows.flat().sort((a, b) => a.mumMs - b.mumMs).slice(0, 3)")]),
    ("I-O", "RED", "last impulses not cut at 3", None, None, [(S, "rows.flat().sort((a, b) => b.mumMs - a.mumMs).slice(0, 3)", "rows.flat().sort((a, b) => b.mumMs - a.mumMs).slice(0, 4)")]),
    ("I-P", "RED", "an uncalled impulse in body colour", None, None, [(S, "(i.cagri && i.yol != null ? 'metin' : 'soluk')", "(i.yol != null ? 'metin' : 'soluk')")]),
    ("I-Q", "RED", "the counter bar rounded down", None, None, [(S, "Math.max(0, Math.ceil(leftSec)) / callS", "Math.max(0, Math.floor(leftSec)) / callS")]),
    ("I-R", "RED", "the counter bar not capped at 1", None, None, [(S, "return Math.min(1, Math.max(0, Math.ceil(leftSec)) / callS)", "return Math.max(0, Math.ceil(leftSec)) / callS")]),
    ("I-S", "RED", "bottom line: VOID after the pick check", None, None, [(S, "  if (isVoid) return { kind: 'void', reason: voidReason(reason) }\n  if (secim == null) return { kind: 'talimat' }", "  if (secim == null) return { kind: 'talimat' }\n  if (isVoid) return { kind: 'void', reason: voidReason(reason) }")]),
    ("I-T", "RED", "an unknown VOID reason passed on", None, None, [(S, "(r === 'offline' || r === 'nodata' ? r : null)", "r")]),
    ("I-U", "RED", "a no-pick card scored", None, None, [(S, "  if (secim === 'YOK') return { kind: 'secimsiz' }\n", "")]),
    ("I-V", "RED", "UNDECIDED read as a path", None, None, [(S, "resultPath === 'KARARSIZ' ? { kind: 'kararsiz', secim } :", "resultPath === 'KARARSIZ_' ? { kind: 'kararsiz', secim } :")]),
    ("I-W", "RED", "the record wait ignored", None, None, [(S, "return recordWait ? { kind: 'kayit', secim } : { kind: 'puan', secim, mum: candles }", "return { kind: 'puan', secim, mum: candles }")]),
    ("I-X", "RED", "a MISS in the data role", None, None, [(S, "(a.isabet ? 'veri' : 'zarar')", "'veri'")]),
    ("I-Y", "RED", "keys: the path shown before the pick", None, None, [(S, "  if (secim == null) return 'secilebilir'\n", "  if (secim == null && resultPath == null) return 'secilebilir'\n")]),
    ("I-Z", "RED", "keys: the played-out path not marked", None, None, [(S, "  if (right) return 'dogru'\n", "")]),
    ("I-AA", "RED", "close line: VOID before the pick", None, None, [(S, "  if (secim == null) return { kind: 'kapanis' }\n  if (isVoid)", "  if (isVoid) return { kind: 'void', reason: voidReason(reason) }\n  if (secim == null) return { kind: 'kapanis' }\n  if (isVoid)")]),
    ("I-AB", "RED", "close line: the candle read not +1", None, None, [(S, "Math.min(Math.max(candles, 0) + 1, Math.max(m, 1))", "Math.min(Math.max(candles, 0), Math.max(m, 1))")]),
    ("I-AC", "RED", "close line: not capped at M", None, None, [(S, "Math.min(Math.max(candles, 0) + 1, Math.max(m, 1))", "Math.max(candles, 0) + 1")]),
    ("I-AD", "RED", "range order not mirrored down", None, None, [(S, "(yon > 0 ? [low, high] : [high, low])", "[low, high]")]),
    ("I-AE", "RED", "range unit with its own digits", None, None, [(S, "reference !== 0 ? priceDigits(reference) : 2", "reference !== 0 ? priceDigits(d) : 2")]),
    ("I-AF", "RED", "frame 4: NO CHOICE with hits", None, None, [(S, "    if (y === 'YOK') return [name, { text: whole(n, l), role: 'soluk' }, EMPTY, EMPTY]\n", "")]),
    ("I-AG", "RED", "frame 4: zero picks drawn as 0", None, None, [(S, "if (n == null || n <= 0) return [name, EMPTY, EMPTY, EMPTY]", "if (n == null) return [name, EMPTY, EMPTY, EMPTY]")]),
    ("I-AH", "RED", "frame 4: the closed VOID reason footnoted", None, None, [(S, "voidReasons.some((s) => s !== 'offline' && s !== 'closed')", "voidReasons.some((s) => s !== 'offline')")]),
    ("I-AI", "RED", "frame 4: VOID footnote with no reasons", None, None, [(S, "if (voidReasons && (voidN ?? 0) > 0) {", "if ((voidN ?? 0) > 0) {\n    voidReasons = voidReasons ?? ['nodata']")]),
    ("I-AJ", "RED", "frame 4: share out of range drawn", None, None, [(S, "v < 0 || v > 1) return EMPTY", "v < 0) return EMPTY")]),
    ("I-AK", "RED", "frame 4: a string count read", None, None, [(S, "(typeof v === 'number' && Number.isFinite(v) && v >= 0 && Number.isInteger(v) ? v : null)", "(Number.isFinite(Number(v)) && v != null && v !== '' ? Number(v) : null)")]),
    ("I-AL", "RED", "frame 5: values while running", None, None, [(S, "const done = won != null && scored != null && hits != null", "const done = scored != null && hits != null")]),
    ("I-AM", "RED", "frame 5: hits in gain colour at 0", None, None, [(S, "(hits ?? 0) > 0 ? 'kazanc' : 'metin'", "'kazanc'")]),
    ("I-AN", "RED", "frame 5: ROUND WON not wide", None, None, [(S, "value: wonCell, wide: true }", "value: wonCell }")]),
    ("I-AO", "RED", "waiting line with a sentence", None, None, [(S, "  if (Array.isArray(k.cumle)) return null\n", "")]),
    ("I-AP", "RED", "hit rate with nothing scored", None, None, [(S, "if (s == null || s <= 0 || h == null) return EMPTY", "if (s == null || h == null) return EMPTY")]),
    ("I-AQ", "RED", "an unknown path named", None, None, [(S, "yol: s.yol != null && ([...PATHS, 'KARARSIZ'] as readonly string[]).includes(s.yol) ? s.yol : null,", "yol: s.yol ?? null,")]),
    ("I-AR", "RED", "view: the awaited call ignores the server's choice", None, None, [(V, "find((r) => visibleOf(r) != null && visibleOf(r)!.yol == null) ?? null", "find((r) => visibleOf(r) != null) ?? null")]),
    ("I-AS", "RED", "view: the frozen card is the oldest ended", None, None, [(V, "ended.reduce((a, b) => (b.seq > a.seq ? b : a))", "ended.reduce((a, b) => (b.seq < a.seq ? b : a))")]),
    ("I-AT", "RED", "view: keys open after the pick", None, None, [(V, "const open = live && !p.busy && g?.yol == null", "const open = live && !p.busy")]),
    ("I-AU", "RED", "view: keys stay after WINDOW_CLOSED", None, None, [(V, "{live && p.closedRound === t.id ? (", "{false ? (")]),
    ("I-AV", "RED", "view: a refusal not in the loss role", None, None, [(V, "tone={p.decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}", "tone=\"dim\"")]),
    ("I-AW", "RED", "view: no honest line without a call", None, None, [(V, "awaiting == null && p.campaignOpen && <Line>{w.t('p16.cagriYok')}</Line>", "null")]),
    ("I-AX", "RED", "view: the badge dot on a scored card", None, None, [(V, "<Badge tone={deciding ? 'amber' : 'dim'} dot={deciding}>", "<Badge tone={deciding ? 'amber' : 'dim'} dot>")]),
    ("I-AY", "RED", "view: tabs on an ended campaign", None, None, [(V, "      {p.campaignOpen && (\n        <>\n          <SymbolTabs", "      {true && (\n        <>\n          <SymbolTabs")]),
    ("I-BB", "RED", "view: a decision refusal read as OFFLINE", None, None, [(V, "readFailed={player.failure != null && player.failure !== decisionFailure}", "readFailed={player.failure != null}")]),
    ("I-BC", "RED", "parts: a zero round place accepted", None, None, [(P, "(turNo as number) >= 1 && (yer as number) >= 1 ?", "(turNo as number) >= 0 && (yer as number) >= 1 ?")]),
    ("I-AZ", "RED", "parts: ✓ always drawn", None, None, [(P, "      {tick && (", "      {true && (")]),
    ("I-BA", "RED", "parts: the market section with no preview", None, None, [(P, "data-p16-market={market ? 'on' : 'empty'}", "data-p16-market=\"on\"")]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the pure layer", None, None, [(S, "export const DASH = ", "// control\nexport const DASH = ")]),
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
