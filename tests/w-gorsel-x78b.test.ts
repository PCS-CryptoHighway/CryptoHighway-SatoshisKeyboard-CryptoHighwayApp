import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ledgerButX151 } from './helpers/tr-onay'
import { applyServerLines, SERVER_LINES } from '../src/i18n/sunucuSatirlari'
import { boardFailureKey } from '../src/store/crowd'

// X78b (X76-W A3, C4, B4; TR read 262). A line that is true only with a build flag open follows that flag, in one place.
const read = (p: string) => readFileSync(p, 'utf8')
const json = <T>(p: string) => JSON.parse(read(p)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const all = () => {
  const out: Record<'en' | 'tr', Record<string, Record<string, string>>> = { en: {}, tr: {} }
  for (const lang of ['en', 'tr'] as const) for (const ns of ['info', 'leaderboards', 'terminalScreen']) out[lang][ns] = { ...cat(lang, ns) }
  return out
}
const split = (id: string) => [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)] as [string, string]
const SERVER = process.env.SK_SERVER_DIR ?? join(process.cwd(), '..', 'Server')
const REF = json<{ server: { commit: string } }>('src/content/info/source.json').server.commit

describe('X78b · lines follow the build flag', () => {
  it('flag closed: nothing changes; the catalogs keep the line true in that build', () => {
    const r = all()
    applyServerLines(r, { crowd: false, terminal: false })
    expect(r).toEqual(all())
    expect(r.tr.leaderboards!.empty).toMatch(/bu web sürümü/)
    expect(r.en.info!['craft.privacy.connects.here']).toMatch(/saved in this browser/)
  })

  it('flag open: every line takes its open bytes, each behind its own flag', () => {
    const open = all()
    applyServerLines(open, { crowd: true, terminal: true })
    for (const [id, l] of Object.entries(SERVER_LINES)) {
      const [ns, key] = split(id)
      expect(open.en[ns]![key], id).toBe(l.en)
      expect(open.tr[ns]![key], id).toBe(l.tr)
    }
    const crowdOnly = all()
    applyServerLines(crowdOnly, { crowd: true, terminal: false })
    expect(crowdOnly.tr.leaderboards!.empty).toBe('Bu tabloda henüz gerçek oyuncu yok.')
    expect(crowdOnly.en.info!['craft.privacy.connects.here']).toMatch(/saved in this browser/)
    expect(crowdOnly.en.info!['craft.lanes.connects.here']).toBe(cat('en', 'info')['craft.lanes.connects.here'])
  })

  it('no deploy script opens a flag here: opening one stays a production decision', () => {
    expect(read('scripts/deploy.sh')).not.toMatch(/VITE_SK_(CROWD|TERMINAL)/)
  })

  it.skipIf(!existsSync(join(SERVER, '.git')))('the mirrored lines are the Server bytes', () => {
    const show = (p: string) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${p}`], { encoding: 'utf8' })
    const files = execFileSync('git', ['-C', SERVER, 'ls-tree', '-r', '--name-only', REF, 'src/content/sk/'], { encoding: 'utf8' }).split('\n').filter((f) => f.endsWith('.json') && /\/info(-tr)?\//.test(f))
    const text = files.map(show).join('\n')
    const mirrored = Object.entries(lines()).filter(([, l]) => l.kaynak === 'server')
    expect(mirrored).toHaveLength(16)
    for (const [id, l] of mirrored) {
      expect(text, id).toContain(JSON.stringify(l.en))
      expect(text, id).toContain(JSON.stringify(l.tr))
    }
  })
})
const lines = () => json<{ satirlar: Record<string, { kaynak: string; en: string; tr: string }> }>('src/i18n/sunucu-satirlari.json').satirlar

describe('X78b · what ships in every build', () => {
  it('the stale overrides left: the lines true in any build are the Server bytes', () => {
    const ov = json<{ pages: Record<string, unknown> }>('src/content/info/web-overrides.json').pages
    for (const id of ['arcade.page', 'arcade.feed', 'arcade.board', 'craft.team', 'craft.ghost', 'manip.page', 'manip.copies', 'manip.market', 'manip.book', 'manip.whale', 'manip.records', 'manip.board']) expect(ov[id], id).toBeUndefined()
  })

  it('A3 KARAR 93 a: a board the server did not answer is not an empty board', () => {
    expect(boardFailureKey(undefined)).toBeNull()
    expect(boardFailureKey('signed-out')).toBe('account:server.signedOut')
    expect(boardFailureKey('offline')).toBe('account:server.offline')
    expect(boardFailureKey('closed')).toBe('account:server.closed')
    expect(read('src/screens/Leaderboards.tsx')).toMatch(/t\(boardFailureKey\(failure\) \?\? 'empty'\)/)
    expect(read('src/screens/terminal/BoardPanel.tsx')).toMatch(/t\(boardFailureKey\(failure\) \?\? 'board\.empty'\)/)
    expect(read('src/store/crowd.ts')).not.toMatch(/\{ data: r\.ok \? r\.data : null \}/)
  })

  it('C4 the duration units come from the catalog; a day is «gün», never «g» (KARAR 58 d)', () => {
    expect(cat('tr', 'community')['span.dhm']).toBe('{{d}} gün {{h}} sa {{m}} dk')
    expect(cat('en', 'community')['span.dhm']).toBe('{{d}}d {{h}}h {{m}}m')
    for (const f of ['src/screens/Vote.tsx', 'src/screens/Hall.tsx']) expect(read(f)).not.toMatch(/\$\{d\}d /)
  })

  it('B4 the Terminal price card carries VIRTUAL $ beside LIVE, as iOS does', () => {
    expect(read('src/screens/Terminal.tsx')).toMatch(/<SymbolStatusBadge symbol=\{market\.symbol\} \/>\s*<Badge>\{t\('account:game\.usd'\)\}<\/Badge>/)
  })

  it('TR read 262: the record is what ships, the ledger stays empty', () => {
    const r = json<{ satirlar: Array<{ id: string; tr: string; en: string; sha12: string; hukum: string }> }>('karne/web/tr-onay-262/okuma.json')
    expect(r.satirlar).toHaveLength(12)
    for (const x of r.satirlar) {
      expect(createHash('sha256').update(x.tr, 'utf8').digest('hex').slice(0, 12), x.id).toBe(x.sha12)
      const [ns, key] = split(x.id)
      const line = lines()[x.id]
      expect(line?.tr ?? cat('tr', ns)[key], x.id).toBe(x.tr)
      expect(line?.en ?? cat('en', ns)[key], x.id).toBe(x.en)
    }
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})
