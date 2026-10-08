// Web Blok 116 (w-events-strike): two lines Blok 114 saw and left.
//   E1 the crypto event card's detail line ("Resolves with the Binance price at the close.") was the sk-core field,
//      English in both languages. Measured against Server 67f42daf: no line of the Server `events` group says it (the
//      card header `events:kategori` and the ⓘ body are other roles) and the iOS card (SKEventKarti) has no detail
//      line. So it is the web's own line: `eventsScreen:market.cryptoDetail`, EN = the sk-core sentence (nothing
//      dropped), TR written, not pending (KARAR 23). The generated categories keep their sk-core detail (they are not
//      listed while the crowd gate is shut, KARAR 29 e).
//   E2 `events:soru` stayed unwired while its TR places swapped the price and the hour (Blok 114 a); Server 118 fixed
//      the order and web Blok 119 draws it (tests/w-paket-113 Q1).
//   S1 the Arcade round inside First Strike (`strike:arcade.*`) carried lines of the Server `arcade` group: 9 with the
//      same English, and 12 more of the same role that iOS draws from the Server key (SKTurMasasi, SKArcadeBilesenleri):
//      the side buttons (▲ + `arcade:up`), the lock countdown (`arcade:kilit`), the close countdown (`arcade:kapanis`),
//      the desk labels (`arcade:kilitFiyati` · `simdi` · `sen`), the lock → close line (`arcade:kilitten`) and the result
//      sentence (`arcade:gitti` / `gitti.kucuk` with the side word). One role, one place (KARAR 16, 22 d): the stage
//      reads the Server key; the web copy is gone.
//   S2 the strike arcade round holds no line of the Server `arcade` group (letter case ignored), in EN and TR.
//
// The Server is read from git only (SK_SERVER_DIR, default ../Server; ref pinned to 67f42daf). No Server = not measured
// (skipped), never green.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { cryptoMarket } from '@ch/sk-core/rules/events'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = '67f42daf'
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const serverGroup = (lang: string, g: string) => JSON.parse(show(`src/content/sk/i18n/${lang}/${g}.json`)) as Record<string, string>
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const LANGS = ['en', 'tr'] as const
const STAGE = 'src/screens/onboarding/ArcadeStage.tsx'
const EVENTS = 'src/screens/Events.tsx'

afterAll(() => void i18n.changeLanguage('en'))

const srcFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? srcFiles(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : [],
  )

// Old `strike:` key → the Server `arcade` key that now draws it. `null`: drawn through arcadeSideKey (the side word).
const MOVED: Record<string, string | null> = {
  // The same English (placeholder names aside).
  'arcade.pool.total': 'havuz', 'arcade.ifWins': 'kat', 'arcade.winning': 'kazaniyor', 'arcade.losing': 'kaybediyor',
  'arcade.level': 'duz', 'arcade.jackpot': 'jackpot', 'arcade.refund': 'iade.duz', 'arcade.word.up': null, 'arcade.word.down': null,
  // The same role, the way iOS draws it from the Server key.
  'arcade.side.up': null, 'arcade.side.down': null, 'arcade.startsIn': 'kilit', 'arcade.closesIn': 'kapanis',
  'arcade.lock': 'kilitFiyati', 'arcade.now': 'simdi', 'arcade.you': 'sen', 'arcade.lockClose': 'kilitten',
  'arcade.went.up': 'gitti', 'arcade.went.down': 'gitti', 'arcade.wentJackpot.up': 'gitti.kucuk', 'arcade.wentJackpot.down': 'gitti.kucuk',
}

describe('E1 · the crypto card detail is a catalog line', () => {
  it('eventsScreen:market.cryptoDetail is the sk-core sentence in EN and a written TR, not pending', () => {
    const detail = cryptoMarket('BTCUSDT', 81_750, Date.UTC(2026, 9, 9, 10)).detail
    expect(resources.en.eventsScreen?.['market.cryptoDetail']).toBe(detail)
    const tr = resources.tr.eventsScreen?.['market.cryptoDetail']
    expect(tr).toBeTypeOf('string')
    expect(tr).not.toBe(detail)
    expect(tr).toMatch(/Binance/)
    const pending = JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
    expect(pending.eventsScreen ?? []).not.toContain('market.cryptoDetail')
  })

  it('the card draws the key for a crypto line, never the raw sk-core field', () => {
    const src = read(EVENTS)
    expect(src).toMatch(/m\.category === 'crypto' \? t\('market\.cryptoDetail'\) : m\.detail/)
    expect(src).not.toMatch(/^\s*\{m\.detail\}\s*$/m)
  })

  it.each(LANGS)('%s: the key resolves (no raw key on screen)', async (lang) => {
    await i18n.changeLanguage(lang)
    expect(i18n.t('eventsScreen:market.cryptoDetail')).not.toBe('market.cryptoDetail')
  })
})

describe.skipIf(!PRESENT)(`E1 · measured: the Server has no such line (${SHA})`, () => {
  it('no line of the Server events group is the detail sentence (if one appears, the web must read it)', () => {
    const en = serverGroup('en', 'events')
    const detail = cryptoMarket('BTCUSDT', 81_750, Date.UTC(2026, 9, 9, 10)).detail
    const norm = (v: string) => v.toLowerCase().replace(/[.\s]+$/, '')
    expect(Object.entries(en).filter(([, v]) => norm(v) === norm(detail))).toEqual([])
  })
})

// Closed in web Blok 119: Server 118 (a527bcc7) put the hour before the price in TR; the card draws the key through
// eventQuestion (tests/w-paket-113 Q1).
describe('E2 · events:soru is drawn once its TR order is the Server’s (Blok 119)', () => {
  it('the card reads the question through eventQuestion', () => {
    expect(read(EVENTS)).toMatch(/eventQuestion\(/)
  })
})

describe('S1 · the Strike arcade round reads the Server arcade lines', () => {
  it('the moved keys are gone from strike, in either language, and from tr-pending', () => {
    const pending = JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
    for (const k of Object.keys(MOVED)) {
      for (const lang of LANGS) expect(resources[lang].strike?.[k], `${lang}/strike:${k}`).toBeUndefined()
      expect(pending.strike ?? [], `pending strike:${k}`).not.toContain(k)
    }
  })

  it('no source file names a moved strike key', () => {
    const hits: string[] = []
    for (const f of srcFiles('src')) {
      const src = read(f)
      for (const k of Object.keys(MOVED)) if (src.includes(`strike:${k}'`) || src.includes(`strike:${k}"`)) hits.push(`${f}: strike:${k}`)
      // The result sentence was built from a template key.
      if (/strike:arcade\.\$\{/.test(src) || /`strike:arcade\.(went|wentJackpot)/.test(src)) hits.push(`${f}: template strike:arcade.*`)
    }
    expect(hits).toEqual([])
  })

  it('the stage draws every Server key it took over, and the side word through arcadeSideKey', () => {
    const src = read(STAGE)
    const missing = [...new Set(Object.values(MOVED).filter((k): k is string => k != null))].filter((k) => !src.includes(`'arcade:${k}'`))
    expect(missing).toEqual([])
    // The side word: in "You're in", in the desk's YOU column and in the result sentence.
    expect(src).toContain('side: t(arcadeSideKey(entry.side)), stake:')
    expect(src).toContain('{t(arcadeSideKey(entry.side))} {fmtUsd(entry.stake')
    expect(src).toMatch(/'arcade:gitti\.kucuk' : 'arcade:gitti', \{ p1: t\(arcadeSideKey\(/)
    // The side button is the Arcade screen's: an arrow and the Server word.
    expect(src).toContain("`▲ ${t('arcade:up')}`")
    expect(src).toContain("`▼ ${t('arcade:down')}`")
    // Frames 10-09: at 393 the stage's "▲ YUKARI" broke onto two lines while "▼ AŞAĞI" did not; the label stays on one line.
    expect(src).toMatch(/className="whitespace-nowrap text-xl tracking-\[0\.2em\] sm:tracking-\[0\.25em\]">\{up \? `▲/)
  })
})

describe.skipIf(!PRESENT)(`S1/S2 · one role, one place against the Server arcade group (${SHA})`, () => {
  it('every Server key the map names exists', () => {
    const en = serverGroup('en', 'arcade')
    for (const k of Object.values(MOVED)) if (k) expect(en[k], k).toBeTypeOf('string')
    expect(en.up).toBeTypeOf('string')
  })

  // Placeholder names and letter case do not make a line another line: `pool {{amount}}` and `pool {{p1}}`, `lock` and `LOCK`.
  const norm = (v: string) => v.replace(/<\/?b>/g, '').replace(/\{\{\s*[^}]+\}\}/g, '{{}}').toLowerCase().trim()
  // Only the Arcade round's lines: `strike:board.you` ("YOU" for a row without a handle) is the First Strike board's row
  // (Blok 131: iOS `uyanis.tablo.sen`, w-tr-taslak B1; the Server's `m3:piyasa.board.sen` has its words, another role).
  it.each(LANGS)('%s: the strike arcade round holds no line of the Server arcade group', (lang) => {
    const server = new Map(Object.entries(serverGroup(lang, 'arcade')).map(([k, v]) => [norm(v), k]))
    const dup: string[] = []
    for (const [k, v] of Object.entries(resources[lang].strike ?? {})) if (k.startsWith('arcade.') && typeof v === 'string' && server.has(norm(v))) dup.push(`strike:${k} = arcade:${server.get(norm(v))} "${v}"`)
    expect(dup).toEqual([])
  })

  it.each(LANGS)('%s: the Server lines resolve to the Server text', async (lang) => {
    const s = serverGroup(lang, 'arcade')
    await i18n.changeLanguage(lang)
    for (const k of ['kazaniyor', 'kaybediyor', 'duz', 'jackpot', 'iade.duz', 'kilitFiyati', 'simdi', 'sen']) expect(i18n.t(`arcade:${k}`), k).toBe(s[k])
  })
})
