// Web Blok 388 (w-soz-388; orkestra 571a6c0f 10-22): the web's own three TR lines that Web Blok 386 left on the old
// word, one word each, the rest of the sentence byte for byte.
//   S1 KARAR 118 (a): equipment is «teçhizat». `agent:says.bigLiquidation` «Kaldıraç ekipmandır.» → «Kaldıraç
//      teçhizattır.», the pattern of Server `ajan:sozluk.leverage` («… değil teçhizattır: …»).
//   S2 KARAR 59 (e): odds «oran», EN chance «şans», "ihtimal" 0 in both roles. Both lines say "chance" in EN ("The price
//      is the chance", "a chance computed from the live price"), so «ihtimaldir» → «şanstır»: `eventsScreen:header.intro`
//      and the web override `events.page.connects.here` (web-overrides.json TR, mirrored into info.json).
//   S3 no web TR line says «ekipman» or «ihtimal» (Turkish-aware, Python-equivalent matching; info.json included).
//   D1 the three are listed unapproved (KARAR 81) in src/i18n/tr-onaysiz.json, exactly BLOK_388_ROWS, and the override
//      TR state is `onaysiz` (shown, listed); TR read 84 takes them out. EN is unchanged.
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BLOK_388_ROWS } from './helpers/tr-onay'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
type Ov = Record<string, unknown> & { tr: Record<string, unknown> & { durum: string } }
const override = () => json<{ pages: Record<string, Ov> }>('src/content/info/web-overrides.json').pages['events.page']!

const LINES = {
  'agent:says.bigLiquidation': {
    old: '{{market}} üzerinde {{leverage}}x bir {{side}} az önce likide edildi: {{size}}. Kaldıraç ekipmandır. Sabır da.',
    from: 'Kaldıraç ekipmandır.',
    to: 'Kaldıraç teçhizattır.',
    en: 'A {{leverage}}x {{side}} on {{market}} just got liquidated: {{size}}. Leverage is equipment. So is patience.',
  },
  'eventsScreen:header.intro': {
    old: "BTC, ETH ve SOL'ün nerede kapanacağına EVET ya da HAYIR. Fiyat ihtimaldir ve doğru çıkan bir pay $1 öder.",
    from: 'Fiyat ihtimaldir',
    to: 'Fiyat şanstır',
    en: 'YES or NO on where BTC, ETH and SOL close. The price is the chance, and a right share pays $1.',
  },
  'info:events.page.connects.here': {
    old: "Yalnız kripto çizgileri: coin başına bir çizgi, canlı fiyatın bir adım üstünde; girişler 12:00 UTC'de kapanır, her çizgi ertesi gün 00:00 UTC'de sonuçlanır. Bu web sürümünde EVET fiyatı canlı fiyattan hesaplanan bir ihtimaldir; yerini oyun sunucusunun havuz dağılımı alır. Gerçek bir sonuç kaynağı bağlanana kadar spor ya da ekonomi olayı listelenmez.",
    from: 'hesaplanan bir ihtimaldir',
    to: 'hesaplanan bir şanstır',
    en: "Crypto lines only: one per coin, one step above the live price; entries close at 12:00 UTC and each line resolves at 00:00 UTC the next day. In this web build the YES price is a chance computed from the live price; the game server's pool split replaces it. No sports or economics event is listed until a real result source is connected.",
  },
} as const
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, k] = id.split(':') as [string, string]
  return cat(lang, ns)[k]
}

describe('S · one word each, the rest byte for byte', () => {
  for (const [id, l] of Object.entries(LINES)) {
    it(`S1/S2 ${id}: «${l.from}» → «${l.to}»; EN unchanged`, () => {
      expect(l.old.split(l.from).length - 1, 'the old word stands once').toBe(1)
      expect(value('tr', id)).toBe(l.old.replace(l.from, l.to))
      expect(value('en', id)).toBe(l.en)
    })
  }
  it('S2 the override carries the same TR line (info.json is generated from it)', () => {
    expect(override().tr['connects.here']).toBe(value('tr', 'info:events.page.connects.here'))
    expect(override()['connects.here']).toBe(LINES['info:events.page.connects.here'].en)
  })
  it('S3 no web TR line says «ekipman» or «ihtimal» (catalogs + overrides, Turkish-aware)', () => {
    const OLD = /ekipman|ihtimal/u
    const hits: string[] = []
    for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((x) => x.endsWith('.json')))
      for (const [k, v] of Object.entries(json<Record<string, unknown>>(`src/i18n/tr/${f}`))) if (typeof v === 'string' && OLD.test(v.toLocaleLowerCase('tr'))) hits.push(`${f} ${k}`)
    for (const [id, ov] of Object.entries(json<{ pages: Record<string, Ov> }>('src/content/info/web-overrides.json').pages))
      if (OLD.test(JSON.stringify(ov.tr ?? {}).toLocaleLowerCase('tr'))) hits.push(`override ${id}`)
    expect(hits).toEqual([])
  })
})

describe('D · listed unapproved (KARAR 81), for TR read 84', () => {
  it('D1 the ledger is exactly the three rows', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')
    expect(Object.entries(ledger).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)).sort()).toEqual([...BLOK_388_ROWS].sort())
    expect(Object.keys(LINES).sort()).toEqual([...BLOK_388_ROWS].sort())
  })
  it('D1 the override TR state is onaysiz (shown, listed)', () => {
    expect(override().tr.durum).toBe('onaysiz')
  })
})
