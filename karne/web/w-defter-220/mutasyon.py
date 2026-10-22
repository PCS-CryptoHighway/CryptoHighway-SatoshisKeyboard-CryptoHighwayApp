#!/usr/bin/env python3
# Blok 220 mutation run: each mutation must turn tests/w-defter-220.test.ts red; the clean tree must be green.
# Every file is restored from its in-memory copy after each run (and on exit).
import os, subprocess, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
ENV = dict(os.environ, SK_SERVER_DIR=os.environ.get('SK_SERVER_DIR', '../Server'), SK_SERVER_REF=os.environ.get('SK_SERVER_REF', '02904ccb'))
M = [
  ('M1 empty book drawn as levels', 'src/screens/manipBook.ts', "if (book.empty || (book.asks.length === 0 && book.bids.length === 0)) return { state: 'empty', book }", "if (false) return { state: 'empty', book }"),
  ('M2 offline drawn as asking', 'src/screens/manipBook.ts', "if (r === undefined) return { state: 'asking' }\n  if (!r.ok) return { state: r.reason, failure: failureOf(r) }\n  const book", "if (r === undefined || !r.ok) return { state: 'asking' }\n  const book"),
  ('M3 server list ignored (always empty)', 'src/screens/manipBook.ts', "return r.data.length === 0 ? { state: 'empty' }", "return true ? { state: 'empty' }"),
  ('M4 book path drifts from iOS', 'src/api/manip.ts', '/sk/manip/${encodeURIComponent(instrument)}/book', '/sk/manip/book/${encodeURIComponent(instrument)}'),
  ('M5 bad level accepted', 'src/api/manip.ts', 'if (price == null || size == null || orders == null) return null', 'if (size == null) return null'),
  ('M6 null spread rejected', 'src/api/manip.ts', "(v === null ? null : (num(v) ?? undefined))", "(num(v) ?? undefined)"),
  ('M7 EN empty words drift', 'src/i18n/en/manipulation.json', '"book.empty": "EMPTY BOOK · NO OPEN LIMIT ORDERS"', '"book.empty": "NO ORDERS"'),
  ('M8 TR empty words drift', 'src/i18n/tr/manipulation.json', '"book.empty": "BOŞ DEFTER · AÇIK LİMİT EMRİ YOK"', '"book.empty": "DEFTER BOŞ"'),
  ('M9 screen stops reading the book', 'src/screens/Manipulation.tsx', '(signal) => fetchManipBook(inst.id, signal)', '(signal) => fetchManipInstruments(signal) as never'),
  ('M11 screen stops reading the list', 'src/screens/Manipulation.tsx', "holdPoll('manip:instruments', SERVER_POLL_MS, fetchManipInstruments, ", "holdPoll('manip:instruments', SERVER_POLL_MS, async () => ({ ok: true, data: [] }) as never, "),
  ('M10 book shows one level a side', 'src/screens/manipBook.ts', 'export const BOOK_LEVELS = 8', 'export const BOOK_LEVELS = 1'),
]
def run():
  r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-defter-220.test.ts'], cwd=ROOT, env=ENV, capture_output=True, text=True)
  return r.returncode == 0
orig = {}
def restore():
  for p, s in orig.items(): open(os.path.join(ROOT, p), 'w', encoding='utf8').write(s)
try:
  assert run(), 'clean tree is not green'
  print('clean: green')
  red = 0
  for name, path, a, b in M:
    full = os.path.join(ROOT, path)
    s = orig.setdefault(path, open(full, encoding='utf8').read())
    assert s.count(a) == 1, f'{name}: anchor not unique/found'
    open(full, 'w', encoding='utf8').write(s.replace(a, b))
    ok = run()
    restore()
    print(f"{name}: {'GREEN (survived)' if ok else 'red'}")
    red += 0 if ok else 1
  print(f'killed {red}/{len(M)}')
  assert run(), 'restored tree is not green'
  sys.exit(0 if red == len(M) else 1)
finally:
  restore()
