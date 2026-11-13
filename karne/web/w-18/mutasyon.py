#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-18 guard (`tests/w-train-p18.test.ts` T1-T5) mutation run: P18 akis pinned to iOS SKP18Kapi / SKP18Sunum / probes /
fixture / model / words / Server names. Each mutant breaks one piece of the rule; controls must stay GREEN.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree, with nothing else
editing src/ or tests/ meanwhile. Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server python3 karne/web/w-18/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-train-p18.test.ts"
S = "src/screens/train/patterns/flow/sunum.ts"
V = "src/screens/train/patterns/Flow.tsx"
P = "src/screens/train/patterns/FlowParts.tsx"
A = "src/api/train.ts"
PT = "src/screens/train/parts.tsx"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("F-A", "RED", "rhythm also on CAGRI", None, None, [(S, "(durum !== 'PENCERE' && durum !== 'KAYIT')", "(durum !== 'PENCERE' && durum !== 'KAYIT' && durum !== 'CAGRI')")]),
    ("F-B", "RED", "rhythm floor 0 s", None, None, [(S, "Math.min(LONG_RHYTHM_S, Math.max(1, (close - nowMs) / 1_000))", "Math.min(LONG_RHYTHM_S, (close - nowMs) / 1_000)")]),
    ("F-C", "RED", "short rhythm window exclusive", None, None, [(S, "nowMs - close <= SHORT_MARGIN_MS", "nowMs - close < SHORT_MARGIN_MS")]),
    ("F-D", "RED", "the card opens with an active card", None, None, [(S, "open && !readFailed && !active && win > 0", "open && !readFailed && win > 0")]),
    ("F-E", "RED", "the card opens while the read failed", None, None, [(S, "open && !readFailed && !active", "open && !active")]),
    ("F-F", "RED", "a tried window tried again", None, None, [(S, " && !tried.has(win)", "")]),
    ("F-G", "RED", "the card opens before the clock", None, None, [(S, "!active && win > 0 &&", "!active &&")]),
    ("F-H", "RED", "idem scope of a card = the active W", None, None, [(S, "if (islem === 'kart') return `kart:${lastW ?? -1}`", "if (islem === 'kart') return `kart:${activeW ?? -1}`")]),
    ("F-I", "RED", "strip axis to the window end", None, None, [(S, "[W, W + winMs - 60_000]", "[W, W + winMs]")]),
    ("F-J", "RED", "backoff at the cap", None, None, [(S, "tries < CARD_TRY_CAP ?", "tries <= CARD_TRY_CAP ?")]),
    ("F-K", "RED", "a lasting answer tried again", None, None, [(S, "(transient && tries >= 1", "(tries >= 1")]),
    ("F-L", "RED", "an unknown reading named", None, None, [(S, "(o == null || o === 'unknown' ? DASH :", "(o == null ? DASH :")]),
    ("F-M", "RED", "offline VOID called NO DATA", None, None, [(S, "k.voidNeden === 'nodata' ? w.t('durum.void') : w.t('p12.void')", "w.t('durum.void')")]),
    ("F-N", "RED", "a locked MISS in the gain role", None, None, [(S, "role: k.isabet ? 'kazanc' : 'zarar'", "role: 'kazanc'")]),
    ("F-O", "RED", "KAYIT badge with a dot", None, None, [(S, "{ text: w.t('p15.kayitBekleniyor'), role: 'soluk', dot: false }", "{ text: w.t('p15.kayitBekleniyor'), role: 'soluk', dot: true }")]),
    ("F-P", "RED", "VOID footnotes swapped", None, None, [(S, "(n === 'nodata' ? w.t('p18.void.nodata') : n === 'offline' ? w.t('p18.void.offline')", "(n === 'nodata' ? w.t('p18.void.offline') : n === 'offline' ? w.t('p18.void.nodata')")]),
    ("F-Q", "RED", "price units unsigned", None, None, [(S, "fiyat: `${o.pX > 0 ? '+' : ''}", "fiyat: `${''}")]),
    ("F-R", "RED", "delta share a fraction", None, None, [(S, "fark: signedPercent(ratePercent(o.dX), lang)", "fark: signedPercent(o.dX, lang)")]),
    ("F-S", "RED", "a zero percent signed", None, None, [(S, "/[1-9]/.test(fmtNumber(Math.abs(p), lang, { min: 0, max: 1 })) ?", "p !== 0 ?")]),
    ("F-T", "RED", "share out of range drawn", None, None, [(S, "v < 0 || v > 1 ? DASH", "v < 0 ? DASH")]),
    ("F-U", "RED", "call ratio rounded down", None, None, [(S, "Math.max(0, Math.ceil(leftS)) / callS", "Math.max(0, Math.floor(leftS)) / callS")]),
    ("F-V", "RED", "the market count takes breaks as readings", None, None, [(S, "    if (r.kind === 'kesik') kesik += 1\n    else if (r.okuma !== 'unknown') okuma[r.okuma] += 1", "    if (r.kind === 'kesik') kesik += 1\n    if (r.kind !== 'kesik' && r.okuma !== 'unknown') okuma[r.okuma] += 1\n    if (r.kind === 'kesik') okuma.B += 1")]),
    ("F-W", "RED", "a break read as a verdict", None, None, [(S, "(v.kesik === true ? { kind: 'kesik'", "(v.kesik === 'x' ? { kind: 'kesik'")]),
    ("F-X", "RED", "an unknown VOID reason read as nodata", None, None, [(S, "known(VOID_REASONS, k.voidNeden) ? k.voidNeden : 'unknown'", "known(VOID_REASONS, k.voidNeden) ? k.voidNeden : 'nodata'")]),
    ("F-Y", "RED", "a bad turYeri breaks the state", None, None, [(S, "    turYeri: placeOf(raw.turYeri),\n  }", "    turYeri: raw.turYeri ?? null,\n  }")]),
    ("F-Z", "RED", "an unknown rozet kept", None, None, [(S, "rozet: t.rozet === 'SURESI_DOLDU' ? 'SURESI_DOLDU' : null", "rozet: (t.rozet as 'SURESI_DOLDU') ?? null")]),
    ("F-AA", "RED", "a broken sentence drops the scorecard", None, None, [(S, "return rows.every((x) => x != null) ? (rows as CumleSatiri[]) : null", "return rows as CumleSatiri[]")]),
    ("F-AB", "RED", "an older Server preview (no share) dropped", None, None, [(S, "nulls(raw, ['piyasa', 'piyasaPayi'])", "nulls(raw, ['piyasa'])")]),
    ("F-AC", "RED", "card body without the format gate", None, None, [(S, "(/^[A-Z0-9]{2,20}$/.test(sym) ?", "(sym !== '' ?")]),
    ("F-AD", "RED", "strip not broken at a skipped minute", None, None, [(S, "p.dakikaMs - prev <= 60_000 && !start", "!start")]),
    ("F-AE", "RED", "strip joins across a window start", None, None, [(S, "p.dakikaMs - prev <= 60_000 && !start", "p.dakikaMs - prev <= 60_000")]),
    # (0 in the scale values is an equivalent mutant — 0 is never the largest |value| — so the scale factor is tried instead.)
    ("F-AF", "RED", "strip scale without its 1.1 margin", None, None, [(S, "Number.MIN_VALUE) * 1.1", "Number.MIN_VALUE)")]),
    ("F-AG", "RED", "lazy pick without its hits", None, None, [(S, "`${readingName(t.okuma, w)} · ${whole(t.isabet, w.lang)}`", "readingName(t.okuma, w)")]),
    ("F-AH", "RED", "keys stay after WINDOW_CLOSED", None, None, [(V, "{p.closedW === k.W ? (", "{false ? (")]),
    ("F-AI", "RED", "the last card hidden under its own active window", None, None, [(V, "{son && (active == null || active.W !== son.W) &&", "{son && active == null &&")]),
    ("F-AJ", "RED", "the book oldest first", None, None, [(V, ".sort((a, b) => b.W - a.W).slice(0, 6)", ".sort((a, b) => a.W - b.W).slice(0, 6)")]),
    ("F-AK", "RED", "the watch line drawn with a card", None, None, [(V, "{active == null && p.campaignOpen && row(chartSym) &&", "{p.campaignOpen && row(chartSym) &&")]),
    ("F-AL", "RED", "OFFLINE card not first", None, None, [(V, "  if (p.readFailed)\n", "  if (p.readFailed && !active)\n")]),
    ("F-AM", "RED", "the counter counts every card", None, None, [(V, "p.g?.kartlar.filter((k) => k.durum === 'KILITLI').length ?? 0", "p.g?.kartlar.length ?? 0")]),
    ("F-AN", "RED", "a refusal not in the loss role", None, None, [(V, "p.pickFailure === 'INVALID_DECISION' ? 'text-ember' : 'text-amber-dim'", "'text-amber-dim'")]),
    ("F-AO", "RED", "market BREAK row always drawn", None, None, [(P, "{c && c.kesik > 0 && row(", "{c && row(")]),
    ("F-AP", "RED", "scorecard EXPIRED badge always", None, None, [(P, "{t?.rozet === 'SURESI_DOLDU' && <span", "{t && <span")]),
    ("F-AQ", "RED", "a lost request not transient", None, None, [(V, "export const transient = (f: TrainFailure | null) => f === 'offline'", "export const transient = (f: TrainFailure | null) => f === 'INVALID_DECISION'")]),
    ("F-AR", "RED", "409 KART_ACIK is a lost request", None, None, [(A, "  if (r.status === 409 && c === 'KART_ACIK') return c\n", "")]),
    ("F-AS", "RED", "409 PENCERE_KULLANILDI is a lost request", None, None, [(A, "  if (r.status === 409 && c === 'PENCERE_KULLANILDI') return c\n", "")]),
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
