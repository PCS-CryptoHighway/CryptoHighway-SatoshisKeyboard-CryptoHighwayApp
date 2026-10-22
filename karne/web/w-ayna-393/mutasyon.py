# Web Blok 393 mutation: each mutation must turn tests/w-ayna-393.test.ts red; the tree is restored after each.
# Run from the repo root (after a commit: the restore is `git checkout -- src`): python3 karne/web/w-ayna-393/mutasyon.py
import collections, json, subprocess, sys

O = collections.OrderedDict
def ld(p): return json.loads(open(p).read(), object_pairs_hook=O)
def sv(p, d): open(p, 'w').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
def setk(p, k, v):
  d = ld(p); d[k] = v; sv(p, d)
def pin():
  d = ld('src/content/info/source.json'); d['server']['ref'] = 'a79230ba'; d['server']['commit'] = 'a79230bafde700213fc7450e1f9968c9456551e4'; sv('src/content/info/source.json', d)
def plant():
  setk('src/i18n/tr/fx.json', 'cutoff.script.nothing', ld('src/i18n/tr/fx.json')['cutoff.script.nothing'] + ' · TEMEL ORAN')

MUTATIONS = [
  ('M1 loadout title back to «Kuşanım»', lambda: setk('src/i18n/tr/info.json', 'ch.activity.loadout.title', 'Kuşanım')),
  ('M2 source.json back to a79230ba', pin),
  ('M3 an old Server 387 word planted in a web line', plant),
  ('M4 a local TR line in the ledger', lambda: sv('src/i18n/tr-onaysiz.json', {'info': ['ch.activity.loadout.title']})),
]

if __name__ == '__main__':
  killed = 0
  for name, mutate in MUTATIONS:
    mutate()
    r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-ayna-393.test.ts'], capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '-q', '--', 'src'], check=True)
    ok = r.returncode != 0
    killed += ok
    print(name, 'KILLED' if ok else 'SURVIVED')
  print(f'{killed}/{len(MUTATIONS)} killed')
  sys.exit(0 if killed == len(MUTATIONS) else 1)
