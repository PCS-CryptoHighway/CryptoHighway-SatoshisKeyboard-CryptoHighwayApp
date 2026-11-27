import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { offerHeld } from '../src/core/version'
import { SERVER_LINES, applyServerLines } from '../src/i18n/sunucuSatirlari'

// X92 · TR reads 264 + 264b. The record is what ships; the lines true only with the terminal flag follow it.
const read = (p: string) => readFileSync(p, 'utf8')
const json = <T>(p: string) => JSON.parse(read(p)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const rows = () => json<{ satirlar: Array<{ id: string; tr: string; en: string; sha12: string }> }>('karne/web/tr-onay-264/okuma.json').satirlar

const SUPERSEDED_521: Record<string, true> = { 'community:vote.noWeightNoKeys': true, 'community:vote.lockClosed': true }

describe('X92', () => {
  it('the record is what ships, EN and TR, and its hashes hold', () => {
    expect(rows().length).toBeGreaterThanOrEqual(25)
    for (const r of rows()) {
      expect(createHash('sha256').update(r.tr, 'utf8').digest('hex').slice(0, 12), r.id).toBe(r.sha12)
      if (r.id.endsWith('(bayrak açık)')) {
        const line = SERVER_LINES[r.id.replace(' (bayrak açık)', '')]!
        expect([line.tr, line.en, line.bayrak], r.id).toEqual([r.tr, r.en, 'terminal'])
        continue
      }
      if (r.id in SUPERSEDED_521) continue // reworded by #521 Paket 3 (Reader 2026-11-27); the record stays as read
      const at = r.id.indexOf(':')
      const [ns, key] = [r.id.slice(0, at), r.id.slice(at + 1)]
      expect(cat('tr', ns)[key], r.id).toBe(r.tr)
      expect(cat('en', ns)[key], r.id).toBe(r.en)
    }
    expect(json('src/i18n/tr-onaysiz.json')).toEqual({})
  })

  it('profile.card follows the terminal flag: closed says unsigned, open says verified', () => {
    const closed = { en: { info: { ...cat('en', 'info') } }, tr: { info: { ...cat('tr', 'info') } } }
    expect(closed.tr.info['profile.card.connects.here']).toMatch(/imzasızdır/)
    applyServerLines(closed, { crowd: true, terminal: false })
    expect(closed.tr.info['profile.card.connects.here']).toMatch(/imzasızdır/)
    applyServerLines(closed, { crowd: false, terminal: true })
    expect(closed.tr.info['profile.card.connects.here']).toMatch(/kendisi denetler/)
    expect(closed.en.info['profile.card.how.2']).toMatch(/checks every signature/)
  })

  it('the five Train places say the web sentence; train:kart.guncelle stays the Server byte, undrawn', () => {
    const files = ['src/screens/Train.tsx', 'src/screens/train/LessonPlayer.tsx', 'src/screens/train/LessonList.tsx', 'src/screens/train/patterns/index.tsx']
    const all = files.map(read).join('\n')
    expect(all.match(/trainScreen:kart\.oynanmiyor/g)).toHaveLength(5)
    expect(all).not.toMatch(/kart\.guncelle/)
    expect(cat('tr', 'train')['kart.guncelle']).toBe('BU DERS İÇİN UYGULAMAYI GÜNCELLE')
  })

  it('the Arcade kicker counts the server list, or says no number', () => {
    expect(cat('tr', 'arcadeScreen')['header.kicker']).toContain('{{n}}')
    expect(cat('en', 'arcadeScreen')['header.kicker']).toContain('{{n}}')
    expect(`${cat('en', 'arcadeScreen')['header.kickerNoCount']} ${cat('tr', 'arcadeScreen')['filter.all']}`).not.toMatch(/\d/)
  })

  it('a browser record is not called signed (core/imza.ts): the sheets read the server record, behind the flag', () => {
    const src = read('src/content/info/live/account.ts')
    expect(src).not.toMatch(/L\('signedTrades'\)|L\('sessionKey'\)/)
    expect(src).toMatch(/if \(TERMINAL_SOURCE !== 'server'\) return \[\]/)
    expect(src).toMatch(/useServerTerminal\.getState\(\)\.trades\?\.data/)
  })

  it('the toast steps aside on a game screen after the offer; a tap does not hide it', () => {
    const calm = { overlay: false, livePlay: false }
    expect(offerHeld({ ...calm, screen: '/inventory' })).toBe(false)
    expect(offerHeld({ screen: '/inventory', overlay: false, livePlay: true })).toBe(true)
    expect(offerHeld({ screen: '/inventory', overlay: true, livePlay: false })).toBe(true)
    const toast = read('src/components/fx/NewVersionToast.tsx')
    expect(toast).toMatch(/offered && !held/)
    expect(toast).not.toMatch(/New version|Your game is saved/)
  })

  it('the lesson length line resolves: `kart.sure` is plural only, so the call carries count', () => {
    expect(cat('en', 'train')['kart.sure']).toBeUndefined()
    expect(read('src/screens/train/parts.tsx')).toMatch(/t\('kart\.sure', \{[^}]*count: l\.rounds \}\)/)
    expect(read('src/screens/train/LessonList.tsx')).toMatch(/flex flex-wrap items-center gap-x-2/)
  })

  // X106 (Reader 11-10): the two dead keys were deleted (KARAR 132); tr-pending.community is empty, so they cannot
  // come back as pending rows that hold the TR language gate shut.
  it('vote.lead and vote.nextSet are dead and deleted (KARAR 132, X106): no catalog and no pending row names them', () => {
    for (const lang of ['en', 'tr'] as const) {
      const c = cat(lang, 'community')
      expect(c['vote.lead']).toBeUndefined()
      expect(c['vote.nextSet']).toBeUndefined()
    }
    const pending = JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
    expect(pending.community).toEqual([])
  })
})
