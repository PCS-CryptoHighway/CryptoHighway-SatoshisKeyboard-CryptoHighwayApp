// X116 (546, orkestra ba8dd763): web TR sözlüğü ve rol çatışması tablosu onaylı yüzeye eşitlendi (Server bd44ee92 ·
// iOS 099067d8 · web main 6134fa0). Pin: kapanan rollerin eski sözü web TR kataloğunda 0 ve SOZLUK kapanan hükmü taşır.
//   S1 eski söz 0: take-profit · stop-loss · trailing stop (İngilizce) · noktalı ondalık çarpan · TOKEN RAPORU · sunum/sunumcu ·
//      bahis · KEYBOARD'LAR · OFFLINE · kurucu
//   S2 presenter rolü «canlı gösterim» (iki çizilen satır)
//   S3 SOZLUK: take-profit/stop-loss/trailing stop İngilizce kalanlar listesinde değil; çarpan virgüllü; token karnesi
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

function flat(d: Record<string, unknown>, p = ''): Record<string, string> {
  const r: Record<string, string> = {}
  for (const [k, v] of Object.entries(d)) {
    if (v && typeof v === 'object') Object.assign(r, flat(v as Record<string, unknown>, `${p}${k}.`))
    else if (typeof v === 'string') r[`${p}${k}`] = v
  }
  return r
}

const tr: Record<string, string> = {}
for (const f of readdirSync(join(ROOT, 'src/i18n/tr')).filter((n) => n.endsWith('.json'))) {
  for (const [k, v] of Object.entries(flat(JSON.parse(read(`src/i18n/tr/${f}`)) as Record<string, unknown>))) tr[`${f.slice(0, -5)}:${k}`] = v
}

describe('X116 · web TR sözlüğü onaylı yüzeyle aynı', () => {
  it('S1 kapanan rollerin eski sözü web TR kataloğunda 0', () => {
    const eski: Array<[string, RegExp]> = [
      ['take-profit', /take-profit/i],
      ['stop-loss', /stop-loss/i],
      ['trailing stop', /trailing stop/i],
      ['noktalı ondalık çarpan', /\d+\.\d+x\b/],
      ['TOKEN RAPORU', /token raporu/i],
      ['sunum / sunumcu', /sunumcu|(?<![\p{L}])sunum(?![\p{L}])/iu],
      ['bahis', /(?<![\p{L}])bahis/iu],
      ["KEYBOARD'LAR", /KEYBOARD'LAR/],
      ['OFFLINE', /\bOFFLINE\b/],
      ['kurucu', /(?<![\p{L}])kurucu/iu],
      // X118 (Onay 268): Core NFT → «zincirde basılı eşya», margin → «teminat»; ikisinin eski sözü de web TR'de 0.
      ['Core NFT', /core nft/i],
      ['marj', /(?<![\p{L}])marj/iu],
    ]
    for (const [ad, re] of eski) expect(Object.entries(tr).filter(([, v]) => re.test(v)).map(([k]) => k), ad).toEqual([])
    expect(Object.keys(tr).length).toBeGreaterThan(5000)
  })
  it('S2 presenter rolü «canlı gösterim»', () => {
    expect(tr['liveTerminal:stocks.presenter']).toContain('canlı gösterim')
    expect(tr['arcadeScreen:header.usOpenPresenter']).toBe('ABD BORSASI AÇIK · CANLI GÖSTERİM')
  })
  it('S3 SOZLUK kapanan hükümleri taşır', () => {
    const s = read('karne/web/tr-taslak/SOZLUK.md')
    const ingilizce = s.split('\n').find((l) => l.startsWith('Fun · Ranked')) ?? ''
    expect(ingilizce).not.toMatch(/take-profit|stop-loss|trailing stop/)
    expect(s).toContain('ondalıklı çarpan TR\'de **virgüllü** `0,1x`')
    expect(s).not.toContain('Kaldıraç çarpanı `5.0x`')
    expect(s).toContain('**TOKEN KARNESİ / token karnesi**')
    expect(s).toContain('| presenter (canlı gösterim kumandası) | **canlı gösterim**')
    const r = read('karne/web/tr-taslak/README.md')
    expect(r).toContain('## Rol çatışmaları — X116 ölçümü')
    expect((r.match(/\| kapandı/g) ?? []).length).toBeGreaterThanOrEqual(11)
  })
})
