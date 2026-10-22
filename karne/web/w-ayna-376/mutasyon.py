# Web Blok 376 mutation: each mutation must turn tests/w-ayna-376.test.ts red; the tree is restored after each.
# Run from the repo root: python3 karne/web/w-ayna-376/mutasyon.py  (exit 0 = all killed)
# M1 glossary.keeper back to «sahibinin» · M2 the 325 override back · M3 one mirrored TR line back to 02904ccb ·
# M4 source.json back to 02904ccb · M5 a local TR line in the ledger · M6 «Keeper» in the throne sheet.
import json,collections,sys,subprocess
O=collections.OrderedDict
def ld(p): return json.loads(open(p).read(),object_pairs_hook=O)
def sv(p,d): open(p,'w').write(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def mutate(m):
  if m=='M1':
    p='src/i18n/tr/agent.json';d=ld(p);d['glossary.keeper']=d['glossary.keeper'].replace('koruyucunun','sahibinin');sv(p,d)
  elif m=='M2':
    p='src/content/info/web-overrides.json';d=ld(p)
    d['pages']['ch.item.offers']={"what":None,"how":[None]*5,"tr":{"durum":"onayli","what":"İlanlar, teklifler, takas ve oyunun kendi dükkânı bir arada.","how":[None,"x",None,None,None]}};sv(p,d)
  elif m=='M3':
    p='src/i18n/tr/info.json';d=ld(p);d['wallet.activity.what']='Oyun bakiyelerindeki her değişiklik, en yenisi üstte.';sv(p,d)
  elif m=='M4':
    p='src/content/info/source.json';d=ld(p);d['server']['ref']='02904ccb';d['server']['commit']='02904ccb4e779fdff1ce30b79215ca9906a538de';sv(p,d)
  elif m=='M5':
    sv('src/i18n/tr-onaysiz.json',{"agent":["glossary.keeper"]})
  elif m=='M6':
    p='src/i18n/tr/info.json';d=ld(p);d['overlay.throne.how.0']='Bugün oyun sunucusu talebi ve Keeper kalkanını kaydeder.';sv(p,d)

if __name__ == '__main__':
  held = 0
  for m in ('M1', 'M2', 'M3', 'M4', 'M5', 'M6'):
    mutate(m)
    r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-ayna-376.test.ts'], capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '-q', '--', 'src'], check=True)
    killed = r.returncode != 0
    held += killed
    print(m, 'KILLED' if killed else 'SURVIVED')
  print(f'{held}/6 killed')
  sys.exit(0 if held == 6 else 1)
