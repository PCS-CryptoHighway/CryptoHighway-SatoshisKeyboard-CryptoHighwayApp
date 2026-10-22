# Web Blok 388 mutation (+ §D after TR read 84): each mutation must turn tests/w-soz-388.test.ts red; the tree is restored after each.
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
  ('M2 header.intro back to «ihtimaldir»', lambda: sub('src/i18n/tr/eventsScreen.json', 'header.intro', 'kazanma şansıdır', 'ihtimaldir')),
  ('M3 header.intro takes «oranıdır» (odds role, not chance)', lambda: sub('src/i18n/tr/eventsScreen.json', 'header.intro', 'kazanma şansıdır', 'kazanma oranıdır')),
  ('M4 another word of the sentence moves', lambda: sub('src/i18n/tr/agent.json', 'says.bigLiquidation', 'Sabır da.', 'Sabır da öyle.')),
  ('M5 info.json events.page back to «ihtimaldir»', lambda: sub('src/i18n/tr/info.json', 'events.page.connects.here', 'şanstır', 'ihtimaldir')),
  ('M6 override TR state back to onaysiz', lambda: ov(lambda pg: pg['tr'].__setitem__('durum', 'onaysiz'))),
  ('M7 a read row left in the ledger', lambda: sv('src/i18n/tr-onaysiz.json', O([('eventsScreen', ['header.intro'])]))),
  ('M8 the DÜZELT line one byte off the reader\'s (no comma)', lambda: sub('src/i18n/tr/eventsScreen.json', 'header.intro', 'Fiyat, kazanma', 'Fiyat kazanma')),
  ('M9 EN moves', lambda: sub('src/i18n/en/eventsScreen.json', 'header.intro', 'the chance', 'the odds')),
  # §D (TR read 84 §D-1), rows listed for TR read 86
  ('M10 forge log.empty back to «şansı»', lambda: sub('src/i18n/tr/forge.json', 'log.empty', 'oranı', 'şansı')),
  ('M11 forge log.col.odds back to «ŞANS»', lambda: sub('src/i18n/tr/forge.json', 'log.col.odds', 'ORAN', 'ŞANS')),
  ('M12 drops.chanceAt says «oranı» without «düşüş»', lambda: sub('src/i18n/tr/livePlay.json', 'drops.chanceAt', 'düşüş oranı', 'oranı')),
  ('M13 ladder.foot off the iOS bytes', lambda: sub('src/i18n/tr/mergeFall.json', 'ladder.foot', 'kozmetik düşüş oranı', 'kozmetik düşüş şansı')),
  # the inverse rule after TR read 86: an approved row still listed is red
  ('M14 the four approved §D rows back in the ledger', lambda: sv('src/i18n/tr-onaysiz.json', O([('forge', ['log.empty', 'log.col.odds']), ('livePlay', ['drops.chanceAt']), ('mergeFall', ['ladder.foot'])]))),
  ('M15 one approved §D row still listed', lambda: sv('src/i18n/tr-onaysiz.json', O([('mergeFall', ['ladder.foot'])]))),
  ('M16 a §D record row says DÜZELT', lambda: (lambda p: (lambda d: (d['satirlar'][0].__setitem__('hukum', 'DÜZELT'), sv(p, d)))(ld(p)))('karne/web/tr-onay-86/okuma.json')),
]

if __name__ == '__main__':
  killed = 0
  for name, mutate in MUTATIONS:
    mutate()
    r = subprocess.run(['npx', 'vitest', 'run', 'tests/w-soz-388.test.ts'], capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '-q', '--', 'src', 'karne/web/tr-onay-84', 'karne/web/tr-onay-86'], check=True)
    ok = r.returncode != 0
    killed += ok
    print(name, 'KILLED' if ok else 'SURVIVED')
  print(f'{killed}/{len(MUTATIONS)} killed')
  sys.exit(0 if killed == len(MUTATIONS) else 1)
