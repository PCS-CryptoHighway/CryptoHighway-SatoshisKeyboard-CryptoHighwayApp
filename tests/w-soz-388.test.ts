// Web Blok 388 (w-soz-388; orkestra 571a6c0f 10-22): the web's own three TR lines that Web Blok 386 left on the old
// word, one word each, the rest of the sentence byte for byte.
//   S1 KARAR 118 (a): equipment is «teçhizat». `agent:says.bigLiquidation` «Kaldıraç ekipmandır.» → «Kaldıraç
//      teçhizattır.», the pattern of Server `ajan:sozluk.leverage` («… değil teçhizattır: …»).
//   S2 KARAR 59 (e): odds «oran», EN chance «şans», "ihtimal" 0 in both roles. Both lines say "chance" in EN ("The price
//      is the chance", "a chance computed from the live price"): the web override `events.page.connects.here`
//      «ihtimaldir» → «şanstır» (web-overrides.json TR, mirrored into info.json); `eventsScreen:header.intro` takes TR read
//      84 §B's bytes «Fiyat, kazanma şansıdır» (a bare «X şanstır» reads as luck; the compound keeps the chance role).
//   S3 no web TR line says «ekipman» or «ihtimal» (Turkish-aware, Python-equivalent matching; info.json included).
//   D1 TR read 84 (DENETIM-TR-ONAY-84-WEB-2026-10-22.md; karne/web/tr-onay-84/okuma.json): 2 ONAY, 1 DÜZELT whose bytes
//      are written equal (sha256 bb0f132a108a), so all three left the ledger (orkestra rule 10-22): the ledger is {}, the
//      override TR state is `onayli`, and the record's TR is the shipped TR. EN is unchanged.
//   E1 TR read 84 §D-1: four more web lines the 388 sweep left. KARAR 59 (e) EN odds → «oran»: `forge:log.empty` «Her vuruş
//      şansı, …» → «Her vuruş oranı, …» and `forge:log.col.odds` «ŞANS · ATIŞ» → «ORAN · ATIŞ» (the web's `ors:defter.bos`
//      and Server onay 79 say «oranı» in the same role). KARAR 118 (d) LFA drop chance → «düşüş oranı»:
//      `livePlay:drops.chanceAt` «Kombo 10 · 40 şansı» → «Kombo 10 · 40 düşüş oranı» (no iOS twin: word only) and
//      `mergeFall:ladder.foot` = iOS `origin/sk` SKMergeFall `mf.ladder.foot` byte for byte (onay 82 #42). EN unchanged.
//   E2 TR read 86 (DENETIM-TR-ONAY-86-WEB-2026-10-22.md; karne/web/tr-onay-86/okuma.json): 4/4 ONAY at 648dca7, the
//      text unchanged; the four left the ledger, which is {} (an approved row still listed is red).
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ledgerButX151, BLOK_X151_ROWS } from './helpers/tr-onay'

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
    to: 'Fiyat, kazanma şansıdır', // TR read 84 §B (DÜZELT): 122 bytes, sha256 bb0f132a108a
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

describe('D · TR read 84 (KARAR 81 c)', () => {
  type Row = { id: string; hukum: string; en: string; tr: string }
  const record = () => json<{ kaynak: string; anlik: string; satirlar: Row[] }>('karne/web/tr-onay-84/okuma.json')
  it('D1 2 ONAY, 1 DÜZELT at 7daa1ff; the record is what ships, EN and TR', () => {
    const r = record()
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-84-WEB-2026-10-22\.md/)
    expect(r.anlik).toBe('7daa1ff')
    expect(r.satirlar.map((x) => `${x.id} ${x.hukum}`)).toEqual(['agent:says.bigLiquidation ONAY', 'eventsScreen:header.intro DÜZELT', 'info:events.page.connects.here ONAY'])
    for (const x of r.satirlar) {
      expect(value('tr', x.id), x.id).toBe(x.tr)
      expect(value('en', x.id), x.id).toBe(x.en)
    }
  })
  it('D1 the DÜZELT line is the reader\'s bytes: 122 bytes, sha256 bb0f132a108a', () => {
    const v = value('tr', 'eventsScreen:header.intro')!
    expect(Buffer.byteLength(v, 'utf8')).toBe(122)
    expect(createHash('sha256').update(v, 'utf8').digest('hex').slice(0, 12)).toBe('bb0f132a108a')
  })
  it('D1 the ledger is empty and the override is approved', () => {
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
    expect(override().tr.durum).toBe('onayli')
    expect(read('tests/helpers/tr-onay.ts')).not.toMatch(/BLOK_388D?_ROWS|ledgerBut388|ledgerBesides388D|ledgerOf388/)
  })
})

const E_LINES = {
  'forge:log.empty': { old: 'Her vuruş şansı, atışı ve bedeliyle buraya kaydedilir.', from: 'şansı', to: 'oranı', en: 'Every strike is recorded here with its odds, roll and costs.' },
  'forge:log.col.odds': { old: 'ŞANS · ATIŞ', from: 'ŞANS', to: 'ORAN', en: 'ODDS · ROLL' },
  'livePlay:drops.chanceAt': { old: 'Kombo 10 · 40 şansı', from: 'şansı', to: 'düşüş oranı', en: 'Chance at combo 10 · 40' },
  'mergeFall:ladder.foot': { old: 'kademeyi yapmanın puanı · kozmetik düşüş şansı', from: 'şansı', to: 'oranı', en: 'points for making the tier · cosmetic drop chance' },
} as const

describe('E · TR read 84 §D-1: odds «oran», LFA drop chance «düşüş oranı»', () => {
  for (const [id, l] of Object.entries(E_LINES)) {
    it(`E1 ${id}: «${l.from}» → «${l.to}»; EN unchanged`, () => {
      expect(l.old.split(l.from).length - 1, 'the old word stands once').toBe(1)
      expect(value('tr', id)).toBe(l.old.replace(l.from, l.to))
      expect(value('en', id)).toBe(l.en)
    })
  }
  it('E1 mergeFall:ladder.foot = iOS SKMergeFall mf.ladder.foot (onay 82 #42)', () => {
    expect(value('tr', 'mergeFall:ladder.foot')).toBe('kademeyi yapmanın puanı · kozmetik düşüş oranı')
  })
  it('E2 TR read 86: 4/4 ONAY at 648dca7; the record is what ships; none is still listed', () => {
    const r = json<{ kaynak: string; anlik: string; satirlar: Array<{ id: string; hukum: string; en: string; tr: string }> }>('karne/web/tr-onay-86/okuma.json')
    expect(r.kaynak).toMatch(/DENETIM-TR-ONAY-86-WEB-2026-10-22\.md/)
    expect(r.anlik).toBe('648dca7')
    expect(r.satirlar.map((x) => x.id).sort()).toEqual(Object.keys(E_LINES).sort())
    expect(r.satirlar.every((x) => x.hukum === 'ONAY')).toBe(true)
    for (const x of r.satirlar) {
      expect(value('tr', x.id), x.id).toBe(x.tr)
      expect(value('en', x.id), x.id).toBe(x.en)
    }
    const listed = Object.entries(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json')).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`))
    expect(listed.filter((id) => id in E_LINES)).toEqual([])
    expect(listed.filter((id) => !BLOK_X151_ROWS.includes(id))).toEqual([]) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})
