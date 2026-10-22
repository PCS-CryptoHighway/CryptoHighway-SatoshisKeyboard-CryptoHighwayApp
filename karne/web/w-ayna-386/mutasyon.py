# Web Blok 386 mutation: each mutation must turn its nöbet red; the tree is restored after each.
# Run from the repo root: python3 karne/web/w-ayna-386/mutasyon.py  (exit 0 = all killed)
import collections, json, subprocess, sys

O = collections.OrderedDict
def ld(p): return json.loads(open(p).read(), object_pairs_hook=O)
def sv(p, d): open(p, 'w').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n')
def setk(p, k, v):
  d = ld(p); d[k] = v; sv(p, d)
def srcpin(_):
  d = ld('src/content/info/source.json'); d['server']['ref'] = '16c91987'; d['server']['commit'] = '16c919878dd3da7bd0e0bfb2c67a0a37ac3e77ba'; sv('src/content/info/source.json', d)

A = 'tests/w-ayna-386.test.ts'
MUTATIONS = [
  ('M1 wallet.activity back to «reforge bedelleri»', lambda: setk('src/i18n/tr/info.json', 'wallet.activity.how.0', ld('src/i18n/tr/info.json')['wallet.activity.how.0'].replace('Quantum Reforge vuruşları', 'reforge bedelleri')), A),
  ('M2 «ekipman» back in an info title', lambda: setk('src/i18n/tr/info.json', 'terminal.leverage.title', 'Kaldıraç ekipmandır'), A),
  ('M3 packs title back to «Açık olasılıklar»', lambda: setk('src/i18n/tr/info.json', 'packs.odds.title', 'Açık olasılıklar'), A),
  ('M4 glossary.leverage back to «ekipmandır»', lambda: setk('src/i18n/tr/agent.json', 'glossary.leverage', ld('src/i18n/tr/agent.json')['glossary.leverage'].replace('teçhizattır', 'ekipmandır')), A),
  ('M5 glossary.packs loses the Server bytes', lambda: setk('src/i18n/tr/agent.json', 'glossary.packs', "Paketler açmadan önce oranlarını gösterir ve biri açıldığı an %85'ten geri satabilirsin."), A),
  ('M6 ors defter.bos back to «şansı»', lambda: setk('src/i18n/tr/ors.json', 'defter.bos', 'Her vuruş şansı, atışı ve bedeliyle buraya düşer.'), A),
  ('M7 source.json back to 16c91987', lambda: srcpin(None), A),
  ('M8 a local TR line in the ledger', lambda: sv('src/i18n/tr-onaysiz.json', {'agent': ['glossary.packs']}), A),
  ('M9 LFK drop affix back to «şansı»', lambda: setk('src/i18n/tr/lfk.json', 'affix.drop', 'düşüş şansı'), 'tests/w-tr-lfk-odul.test.ts'),
]

if __name__ == '__main__':
  killed = 0
  for name, mutate, test in MUTATIONS:
    mutate()
    r = subprocess.run(['npx', 'vitest', 'run', test], capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '-q', '--', 'src'], check=True)
    ok = r.returncode != 0
    killed += ok
    print(name, 'KILLED' if ok else 'SURVIVED')
  print(f'{killed}/{len(MUTATIONS)} killed')
  sys.exit(0 if killed == len(MUTATIONS) else 1)
