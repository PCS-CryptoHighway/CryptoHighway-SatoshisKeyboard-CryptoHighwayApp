# Web Blok 388 mutation: each mutation must turn tests/w-soz-388.test.ts red; the tree is restored after each.
# Run from the repo root: python3 karne/web/w-soz-388/mutasyon.py  (exit 0 = all killed)
import collections, json, subprocess, sys

O = collections.OrderedDict
def ld(p): return json.loads(open(p).read(), object_pairs_hook=O)
def sv(p, d): open(p, 'w').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
def sub(p, k, a, b):
  d = ld(p); d[k] = d[k].replace(a, b); sv(p, d)
def ov(f):
  p = 'src/content/info/web-overrides.json'; d = ld(p); f(d['pages']['events.page']); sv(p, d)

MUTATIONS = [
  ('M1 says.bigLiquidation back to «ekipmandır»', lambda: sub('src/i18n/tr/agent.json', 'says.bigLiquidation', 'teçhizattır', 'ekipmandır')),
  ('M2 header.intro back to «ihtimaldir»', lambda: sub('src/i18n/tr/eventsScreen.json', 'header.intro', 'şanstır', 'ihtimaldir')),
  ('M3 header.intro takes «orandır» (odds role, not chance)', lambda: sub('src/i18n/tr/eventsScreen.json', 'header.intro', 'şanstır', 'orandır')),
  ('M4 another word of the sentence moves', lambda: sub('src/i18n/tr/agent.json', 'says.bigLiquidation', 'Sabır da.', 'Sabır da öyle.')),
  ('M5 info.json events.page back to «ihtimaldir»', lambda: sub('src/i18n/tr/info.json', 'events.page.connects.here', 'şanstır', 'ihtimaldir')),
  ('M6 override TR state back to onayli', lambda: ov(lambda pg: pg['tr'].__setitem__('durum', 'onayli'))),
  ('M7 one row left out of the ledger', lambda: sv('src/i18n/tr-onaysiz.json', O([('agent', ['says.bigLiquidation']), ('info', ['events.page.connects.here'])]))),
  ('M8 an extra row in the ledger', lambda: sv('src/i18n/tr-onaysiz.json', O([('agent', ['says.bigLiquidation', 'glossary.keeper']), ('eventsScreen', ['header.intro']), ('info', ['events.page.connects.here'])]))),
  ('M9 EN moves', lambda: sub('src/i18n/en/eventsScreen.json', 'header.intro', 'the chance', 'the odds')),
]

if __name__ == '__main__':
  killed = 0
  for name, mutate in MUTATIONS:
    mutate()
    r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-soz-388.test.ts'], capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '-q', '--', 'src'], check=True)
    ok = r.returncode != 0
    killed += ok
    print(name, 'KILLED' if ok else 'SURVIVED')
  print(f'{killed}/{len(MUTATIONS)} killed')
  sys.exit(0 if killed == len(MUTATIONS) else 1)
