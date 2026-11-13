#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""X200 guard (`tests/w-x200-p18-sembol.test.ts` X1-X4) mutation run: P18 coin pick while a card is open (KARAR 155).
Each mutant breaks one piece of the rule; controls must stay GREEN. An edit is (file, old, new): old must match exactly
once (else NOT APPLIED). Every mutated tree is type-checked first (`tsc --noEmit`): NO COMPILE fails the run. Backups go
to disk first. Run it on a committed tree, with nothing else editing src/ or tests/ meanwhile.
Usage: SK_IOS_DIR=../IOS SK_SERVER_DIR=../Server-x200 python3 karne/web/x200/mutasyon.py  (Server sk-x200 98d4b2ef or later)
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
T = "tests/w-x200-p18-sembol.test.ts"
V = "src/screens/train/patterns/Flow.tsx"
C = "src/screens/train/widgets/Chips.tsx"
TR = "src/i18n/tr/train.json"
EN = "src/i18n/en/train.json"
R = "karne/web/x200/okuma.json"
NOTE = "note={hal === 'siradaki' ? w.t('p18.siradaki') : null}"

# (name, expect, rule, test files or None for T, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("X-A", "RED", "(a) the old gate: the tap only without a card", None, None, [(V, "onSelect={(s) => setSelected(s)}", "onSelect={(s) => {\n        if (active == null) setSelected(s)\n      }}")]),
    ("X-B", "RED", "(a) the chips disabled while a card is open", None, None, [(V, "onSelect={() => p.onSelect(s)} />", "onSelect={() => p.onSelect(s)} disabled={active != null} />")]),
    ("X-C", "RED", "(c) no NEXT note", None, None, [(V, NOTE, "note={null}")]),
    ("X-D", "RED", "(c) NEXT also on the active card's coin", None, None, [(V, "  if (sym === activeSym) return 'secili'", "  if (sym === activeSym && selected !== sym) return 'secili'")]),
    ("X-E", "RED", "(c) NEXT on the first coin with no pick", None, None, [(V, "  return selected === sym ? 'siradaki' : 'bos'", "  return (selected ?? first) === sym ? 'siradaki' : 'bos'")]),
    ("X-F", "RED", "the filled chip is the pick, not the card", None, None, [(V, "  if (sym === activeSym) return 'secili'", "  if (sym === (selected ?? first)) return 'secili'")]),
    ("X-G", "RED", "the chart follows the pick over the card", None, None, [(V, "const chartSym = active?.sym ?? p.selected ?? p.setup.symbols[0] ?? null", "const chartSym = p.selected ?? active?.sym ?? p.setup.symbols[0] ?? null")]),
    ("X-H", "RED", "(b) the call pulls the pick back to the card", None, None, [(V, "  const active = g?.etkinKart ?? null\n  const [selected, setSelected] = useState<string | null>(null)\n", "  const active = g?.etkinKart ?? null\n  const [selected, setSelected] = useState<string | null>(null)\n  if (active?.durum === 'CAGRI' && selected !== active.sym) setSelected(active.sym)\n")]),
    ("X-I", "RED", "(a) the card opens on the first coin, not the pick", None, None, [(V, "const sym = selected ?? setup.symbols[0] ?? null", "const sym = setup.symbols[0] ?? selected ?? null")]),
    ("X-J", "RED", "(a) the card gate key without the pick", None, None, [(V, "cardsW.join(','), win, sym, retry]", "cardsW.join(','), win, retry]")]),
    ("X-K", "RED", "the view gets the pick or the first (NEXT with no pick)", None, None, [(V, "      selected={selected}\n", "      selected={sym}\n")]),
    ("X-L", "RED", "the next chip in the plain chip's class", None, None, [(C, "disabled:opacity-55 ${nextChipClass}`}", "disabled:opacity-55 ${chipClass(false)}`}")]),
    ("X-M", "RED", "a note beats the selected state", None, None, [(C, "  if (note != null && !selected)", "  if (note != null)")]),
    ("X-N", "RED", "the badge not drawn", None, None, [(C, "<span className={nextBadgeClass}>{note}</span>", "<span className={nextBadgeClass}></span>")]),
    ("X-O", "RED", "the badge on the middle of the edge (over the coin)", None, None, [(C, "absolute -top-3 left-1/2 -translate-x-1/2", "absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2")]),
    ("X-S", "RED", "no room above the chip row", None, None, [(V, '<div className="flex gap-2 pt-1" data-p18-chips>', '<div className="flex gap-2" data-p18-chips>')]),
    ("X-P", "RED", "TR rozet with a dotless I (KARAR 110 e; Server byte)", None, None, [(TR, '"p18.siradaki": "SIRADAKİ"', '"p18.siradaki": "SIRADAKI"')]),
    ("X-Q", "RED", "EN rozet another word (Server byte)", None, None, [(EN, '"p18.siradaki": "NEXT"', '"p18.siradaki": "UP NEXT"')]),
    ("X-R", "RED", "the reading record not an approval", None, None, [(R, '"hukum": "ONAY"', '"hukum": "BEKLE"')]),
    ("C1", "GREEN", "control: a comment in the guard", None, None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the view", None, None, [(V, "function useInFront(): boolean {", "// control\nfunction useInFront(): boolean {")]),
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
    clean = subprocess.run(["git", "status", "--porcelain", "--untracked-files=no", "--", "src", "tests", "karne/web/x200"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
