#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""W-x151-lisans guard (`tests/w-x151-lisans.test.ts` L1-L7) mutation run (X151-web: Open Source Licenses page,
generator `tools/lisans/uret.mjs` + `--dogrula`).
Any edit to uret.mjs changes the recorded generator fingerprint, so L1 (the whole guard) turns red for every generator
mutant by itself. To show that the TARGETED check catches each mutant, a mutant runs only its own test (`-t`), and
L1 is not part of that run. Controls run the whole file and must stay GREEN.
G-A the template sentence leaks again (the RN rule). G-B the fingerprint is not compared. G-C a new src import is not
compared. G-D a vendored text change is not compared. G-E the output byte is not checked. G-F the installed version
is not checked. G-G the installed license file is not checked. G-H no node_modules counts green.
K-A the lock closure ignores nested node_modules. K-B workspace links are not followed. K-C a required missing
package is silent. B-A a CSS @import is not CSS. B-B a dynamic import is not read.
P-A the list loses lang="en". P-B the intro shows the title key. P-C Profile has no licenses row. P-D the route opens another screen. P-E a TR read 278 row is not ONAY.
X177 (L8): F-A..F-I break the flow rule one condition at a time; D-A puts a fixed line break back into the data;
P-F/P-G draw a clause without its marker column / without its nesting indent. F-J keeps an as-written block's
common indent; P-H re-wraps an as-written block.
An edit is (file, old, new): old must match exactly once (else NOT APPLIED). Every mutated tree is type-checked first
(`tsc --noEmit`): NO COMPILE fails the run. Backups go to disk first. Run it on a committed tree (the last check is
`git status` clean).
Usage: python3 karne/web/w-x151-lisans/mutasyon.py
"""
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
U, PG, PR, RT = "tools/lisans/uret.mjs", "src/screens/Licenses.tsx", "src/screens/Profile.tsx", "src/router.tsx"
T = "tests/w-x151-lisans.test.ts"
IZI = "const degisen = Object.keys(simdi).filter((k) => simdi[k] !== kayit.izi[k])"
LINK = """        <li>
          <Link className={row} to="/licenses">
            <span className="min-w-0 truncate">{t('legal.licenses')}</span>
            <span aria-hidden="true" className="text-amber-dim">›</span>
          </Link>
        </li>
"""

# (name, expect, rule, -t pattern or None for the whole file, edits)
MUTATIONS = [
    ("G-A", "RED", "the APPENDIX template sentence leaks (RN rule)", "template sentence", [(U, "/^\\s*copyright\\b/i.test(x)", "/copyright/i.test(x)")]),
    ("G-B", "RED", "the input fingerprint is not compared", "lock closure changes", [(U, IZI, "const degisen = []")]),
    ("G-C", "RED", "a new src package import is not compared", "src imports an installed", [(U, IZI, IZI.replace("simdi[k] !== kayit.izi[k]", "k !== 'iceAktarim' && simdi[k] !== kayit.izi[k]"))]),
    ("G-D", "RED", "a vendored upstream text change is not compared", "vendored upstream text", [(U, IZI, IZI.replace("simdi[k] !== kayit.izi[k]", "k !== 'sabit' && simdi[k] !== kayit.izi[k]"))]),
    ("G-E", "RED", "the output byte is not checked", "edited by hand", [(U, "if (sha(ham) !== kayit.cikti.sha256) {", "if (false) {")]),
    ("G-F", "RED", "the installed version is not checked", "another version", [(U, "      if (surum !== b.surum) {", "      if (false) {")]),
    ("G-G", "RED", "the installed license file is not checked", "license file changes", [(U, ".join('\\0')) !== b.metinSha) {", ".join('\\0')) !== b.metinSha && false) {")]),
    ("G-H", "RED", "no node_modules counts green", "no node_modules", [(U, "    olculemedi++\n    satir.push('node_modules yok", "    satir.push('node_modules yok")]),
    ("K-A", "RED", "the lock closure ignores nested node_modules", "nested first", [(U, "    let k = konum\n", "    let k = ''\n")]),
    ("K-B", "RED", "workspace links are not followed", "nested first", [(U, "      gez(g.resolved)\n", "")]),
    ("K-C", "RED", "a required missing package is silent", "nested first", [(U, "      else if (!istege.has(ad)) cikti.add(`${ad} (kilitte yok)`)\n", "")]),
    ("B-A", "RED", "a CSS @import is not read as CSS", "package specifiers", [(U, " || /^\\s*@import/.test(m[0])", "")]),
    ("B-B", "RED", "a dynamic import() is not read", "package specifiers", [(U, "|\\bimport\\s*\\(\\s*|", "|")]),
    ("P-A", "RED", "the list loses lang=\"en\"", "title and one intro", [(PG, '<div lang="en" className="rounded-lg', '<div className="rounded-lg')]),
    ("P-B", "RED", "the intro shows the title key", "title and one intro", [(PG, "{t('legal.licensesIntro')}", "{t('legal.licenses')}")]),
    ("P-C", "RED", "Profile has no licenses row", "Profile links it", [(PR, LINK, "")]),
    # Dropping licensesRoute from the tree does not compile (an unused const: tsc stops it before any test), so the
    # mutant keeps the route and points it at another screen.
    ("P-D", "RED", "the /licenses route opens another screen", "Profile links it", [(RT, "import('./screens/Licenses'), 'Licenses'", "import('./screens/Legend'), 'Legend'")]),
    # P-E (X177 rewrite): since TR read 278 the ledger is empty and the test pins the read record, so the old anchor
    # (the ledger rows) no longer exists; the mutant now turns the first read verdict away from ONAY.
    ("P-E", "RED", "a TR read 278 row is not ONAY any more", "TR read 278 approved", [("karne/web/x151-onay-278/okuma.json", '"hukum": "ONAY",\n      "en": "Open Source Licenses"', '"hukum": "DÜZELT",\n      "en": "Open Source Licenses"')]),
    # X177 flow (L8). F-* mutate the generator's flow rule; D-A the generated data; P-F/P-G the page's drawing.
    ("F-A", "RED", "a clause marker is not recognised (clauses do not flow)", "paragraphs and clauses flow", [(U, "const m = y.trimStart().match(MADDE)\n    const son", "const m = null\n    const son")]),
    ("F-B", "RED", "CRLF is not normalised", "paragraphs and clauses flow", [(U, "t.replace(/\\r\\n?/g, '\\n').split(", "t.split(")]),
    ("F-C", "RED", "the lost-word check is blind", "a lost word", [(U, "if (k >= 0 || a.length !== b.length) {", "if (false) {")]),
    ("F-D", "RED", "an aligned table flows", "paragraphs and clauses flow", [(U, "if (tabloMu(s)) return", "if (false) return")]),
    ("F-E", "RED", "a rule line does not split its paragraph", "paragraphs and clauses flow", [(U, "if (CIZGI.test(y) && !y.trimStart().match(MADDE)) {", "if (false) {")]),
    ("F-F", "RED", "a GPL copy without blank lines does not split", "paragraphs and clauses flow", [(U, "&& CUMLE_SONU.test(s[k - 1]) && son.satirlar.length > 1", "&& false")]),
    ("F-G", "RED", "a nested clause sticks to its parent", "paragraphs and clauses flow", [(U, "(k === 0 || BOLUM_SONU.test(s[k - 1]) || ", "(k === 0 || ")]),
    ("F-H", "RED", "indents are not relative to the text", "paragraphs and clauses flow", [(U, "  for (const b of akan) b.g -= taban\n", "")]),
    ("F-I", "RED", "a mixed-indent block flows", "paragraphs and clauses flow", [(U, "if (devam.size !== 1 || ", "if (")]),
    ("F-J", "RED", "an as-written block keeps its common indent", "paragraphs and clauses flow", [(U, "x: s.map((y) => y.slice(g)).join('\\n')", "x: s.join('\\n')")]),
    ("P-H", "RED", "the page re-wraps an as-written block (the comb again)", "the page draws", [(PG, "const pre = `overflow-x-auto whitespace-pre ${text}`", "const pre = `whitespace-pre-wrap break-words ${text}`")]),
    ("D-A", "RED", "the data keeps a fixed line break in Apache §2", "the data flows", [("src/content/lisanslar/lisanslar.json", '"x": "Grant of Copyright License. Subject to the terms and conditions of this License, each', '"x": "Grant of Copyright License. Subject to the terms and conditions of\\n      this License, each')]),
    ("P-F", "RED", "the page draws a clause without the marker column", "the page draws", [(PG, "<div key={i} className={`flex break-words ${text}`}", "<div key={i} className={`break-words ${text}`}")]),
    ("P-G", "RED", "the page drops the nested indent", "the page draws", [(PG, "style={{ marginLeft: indent(b.g) }}>\n            <span", "style={{}}>\n            <span")]),
    ("C1", "GREEN", "control: a comment in the guard (whole file)", None, [(T, "const ROOT = ", "// control\nconst ROOT = ")]),
    ("C2", "GREEN", "control: a comment in the page (whole file)", None, [(PG, "export function Licenses()", "// control\nexport function Licenses()")]),
]


def tests(pattern=None):
    cmd = ["npx", "vitest", "run", "--project", "rules", T] + (["-t", pattern] if pattern else [])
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
    for name, expect, rule, pattern, edits in MUTATIONS:
        if pattern:
            ok0, line0 = tests(pattern)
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
            ok, line = tests(pattern) if built else (False, "—")
        finally:
            for f, b in baks.items():
                shutil.move(str(b), str(ROOT / f))
        if not built:
            nc += 1; rows.append(f"{name:4} {rule:52} expect={expect:5} result=NO COMPILE"); print(rows[-1], flush=True); continue
        res = "GREEN" if ok else "RED"
        if res == expect: held += 1
        else: missed += 1
        rows.append(f"{name:4} {rule:52} expect={expect:5} result={res:5}  {'HELD' if res == expect else '!!! MISSED !!!'}  -t {pattern or '(whole file)'}  {line}")
        print(rows[-1], flush=True)
    ok, line = tests()
    rows.append(f"M0'  {'restored (whole file)':52} expect=GREEN result={'GREEN' if ok else 'RED'}  {line}")
    if not ok: missed += 1
    clean = subprocess.run(["git", "status", "--porcelain", "--", "src", "tests", "tools"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    rows.append(f"tree after run: {'clean' if not clean else 'DIRTY ' + clean}")
    if clean: missed += 1
    rows.append(f"HELD {held}/{len(MUTATIONS)} · MISSED {missed} · NOT APPLIED {na} · NO COMPILE {nc}")
    print("\n".join(rows))
    return 0 if missed == 0 and na == 0 and nc == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
