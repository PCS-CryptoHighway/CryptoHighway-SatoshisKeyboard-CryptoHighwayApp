// Web Blok 114 (w-ns-ayrim), part 1: the names `arcade`, `events` and `terminal`.
// The Server catalog has groups with these three names (Server 105 sk-keys-hane 67f42daf: 47 · 23 · 129 keys). The web
// had its own namespaces with the same names (54 · 27 · 282 keys) that were not copies: 0 keys in common, and 82 web
// lines that are a Server line of the same group (the same screen line written twice; 12 with other placeholder names). Blok 112's C1 guard held
// the three by name; this block closes them, the way `boards` became `leaderboards` (Blok 112):
//   N1 `arcade`, `events`, `terminal` are verbatim copies of Server 67f42daf (info-tr-al UI_COPIES, i18n-parite
//      SERVER_GROUPS); the web's own screen lines live in `arcadeScreen`, `eventsScreen`, `terminalScreen` (a name that
//      says what the file holds, DERSLER KARAR 22 d; one source of truth per line, KARAR 16)
//   R1 the 82 moved web keys are gone from the screen namespaces; no source file asks for them
//   R2 the screen namespaces hold no line whose English is a line of the Server group (one role, one place)
//   L1 the screens draw the moved lines from the Server keys (EN = Server EN, TR = Server TR), the dynamic ones too:
//      Arcade up/down, Events yes/no, the trade record's close reasons
//   S1 no saved record names one of the three namespaces (the bell's notices are growth/kesimKayit lines): the store
//      needs no key migration for this block
//   C1 a web namespace named like a Server group is a copy: no exception left
//
// The Server is read from git only (`../Server`, ref pinned to 67f42daf). No Server = not measured (skipped), never green.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = 'b8bba9fa' // 67f42daf until web Blok 176; Server 166 (b8bba9fa) made arcade tahta.* i18next plurals
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
// One `git show` per group: R1 asks for a group once per `arcade:` / `events:` / `terminal:` hit in the sources, and a
// process per hit timed out (5 s) under the full suite once Blok 116 added the Strike stage's Server lines (measured 10-09).
const groups = new Map<string, Record<string, string>>()
const serverGroup = (lang: string, g: string) => {
  const key = `${lang}/${g}`
  if (!groups.has(key)) groups.set(key, JSON.parse(show(`src/content/sk/i18n/${key}.json`)) as Record<string, string>)
  return groups.get(key)!
}
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const LANGS = ['en', 'tr'] as const
const COPIES = ['arcade', 'events', 'terminal'] as const
const SCREEN: Record<(typeof COPIES)[number], string> = { arcade: 'arcadeScreen', events: 'eventsScreen', terminal: 'terminalScreen' }

afterAll(() => void i18n.changeLanguage('en'))

const srcFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? srcFiles(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : [],
  )

// Old web key (in the old same-name namespace) → the Server key of that group. Measured 10-08 against 67f42daf: 70 lines
// with the same English, 12 more that differ only in placeholder names. The Turkish is the same too, except
// `order.row.size` / `position.size` (web "Boyut", Server "Büyüklük"), `market.closesIn` (web "{{time}} içinde kapanır",
// Server "kapanış {{p1}}") and `token.title` (web "TOKEN RAPORU", Server "TOKEN KARNESİ"): the Server's line is drawn now.
const MOVED: Record<(typeof COPIES)[number], Record<string, string>> = {
  arcade: {
    'side.up': 'up', 'side.down': 'down', 'desk.lastRounds': 'sonTurlar', 'jackpot.title': 'jackpot', 'jackpot.body': 'jackpot.alt',
    'history.title': 'turlar', 'history.running': 'kosuyor', 'history.waiting': 'bekliyor', 'board.title': 'tahta',
    // The same line with other placeholder names ({{n}} ↔ {{p1}}).
    'unit.minutes': 'filtre.dk', 'strip.streak': 'serix', 'pool.locks': 'kilit', 'desk.ifWins': 'kat', 'desk.pool': 'havuz', 'desk.inNext': 'icindesin',
  },
  events: { 'side.yes': 'evet', 'side.no': 'hayir', 'toast.noFunds': 'hata.bakiye', 'positions.title': 'pozisyonlar', 'resolved.title': 'cozulen',
    'market.closesIn': 'kapanis', 'positions.now': 'simdi' },
  terminal: {
    'markets.title': 'markets',
    'board.title': 'tahta.baslik', 'board.hint': 'tahta.ipucu', 'board.loading': 'tahta.bekliyor', 'board.flat': 'tahta.flat',
    'board.follow': 'tahta.takip', 'board.copy': 'tahta.kopyala', 'board.noPosition': 'tahta.pozisyonYok',
    'ranked.title': 'kulvar.baslik', 'ranked.lane.tradeAvg': 'kulvar.islemOrt', 'ranked.lane.account': 'kulvar.hesap',
    'ranked.noTrade': 'kulvar.islemYok', 'ranked.hideLive': 'kulvar.canliGizle', 'ranked.blockCopy': 'kulvar.kopyaEngelle',
    'ranked.leaderboards': 'kulvar.tahtalar', 'dock.title': 'klavye.baslik',
    'order.side': 'taraf', 'order.margin': 'marjin', 'order.max': 'max', 'order.takeProfit': 'tp', 'order.stopLoss': 'sl',
    'order.trailingStop': 'trail', 'order.pricePlaceholder': 'fiyat', 'order.distancePlaceholder': 'mesafe',
    'order.row.size': 'k.size', 'order.row.entry': 'k.entry', 'order.row.openFee': 'k.openFee', 'order.row.impact': 'k.impact',
    'order.row.slippage': 'k.slippage', 'order.row.closeFee': 'k.closeFee', 'order.row.borrow': 'k.borrow',
    'order.row.liquidation': 'k.liq', 'order.row.battery': 'k.battery', 'order.row.networkFee': 'k.networkFee',
    'position.entry': 'poz.entry', 'position.mark': 'poz.mark', 'position.size': 'poz.size', 'position.liq': 'poz.liq',
    'position.costsPaid': 'poz.odenen', 'position.borrowSoFar': 'poz.odunc', 'position.trailingAt': 'poz.trail',
    'position.trail': 'poz.trailPct', 'position.close': 'poz.kapat', 'position.title': 'poz.baslik', 'position.none': 'poz.bos',
    'history.title': 'kayit.baslik', 'history.empty': 'kayit.bos', 'history.verify': 'kayit.dogrula', 'history.invalid': 'kayit.gecersiz',
    'history.reason.manual': 'sebep.manual', 'history.reason.liquidation': 'sebep.liquidation', 'history.reason.stop-loss': 'sebep.sl',
    'history.reason.take-profit': 'sebep.tp', 'history.reason.trailing-stop': 'sebep.trail', 'history.reason.trial-ended': 'sebep.trialEnded',
    'history.reason.legend-lost': 'sebep.legendLost',
    'chart.pair': 'grafik.baslik', 'board.players': 'tahta.oyuncuCok', 'order.title': 'yeniPozisyon', 'token.title': 'jeton.baslik',
  },
}

describe.skipIf(!PRESENT)(`N1 · arcade, events and terminal are Server copies (${SHA})`, () => {
  // At the Server commit the copy was taken from (source.json), which holds 67f42daf: Blok 119 moved it to Server 118
  // a527bcc7 (events:soru TR order).
  it('the three groups are the Server files verbatim (every key, value and order), in EN and TR', () => {
    const commit = JSON.parse(read('src/content/info/source.json')).server.commit as string
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SHA, commit])).not.toThrow()
    const atCopy = (lang: string, g: string) => JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${commit}:src/content/sk/i18n/${lang}/${g}.json`], { encoding: 'utf8' })) as Record<string, string>
    for (const g of COPIES) {
      for (const lang of LANGS) {
        const web = JSON.parse(read(`src/i18n/${lang}/${g}.json`)) as Record<string, string>
        expect(Object.entries(web), `${lang}/${g}`).toEqual(Object.entries(atCopy(lang, g)))
      }
    }
  })

  it('info-tr-al copies them (UI_COPIES) and the parity test checks them (SERVER_GROUPS)', () => {
    const uiCopies = /const UI_COPIES = \[([^\]]*)\]/.exec(read('scripts/info-tr-al.ts'))?.[1] ?? ''
    const groups = /const SERVER_GROUPS = \[([^\]]*)\]/.exec(read('tests/i18n-parite.test.ts'))?.[1] ?? ''
    for (const g of COPIES) {
      expect(uiCopies, 'UI_COPIES').toContain(`'${g}'`)
      expect(groups, 'SERVER_GROUPS').toContain(`'${g}'`)
    }
  })

  it('the web screen lines are their own namespaces, and none of the three holds a web line', () => {
    expect(resources.en.arcadeScreen?.['header.title']).toBeDefined()
    expect(resources.en.terminalScreen?.['order.optional']).toBeDefined()
    expect(resources.en.eventsScreen?.['ticket.buy']).toBeDefined()
    // The key set is the mirrored commit's (source.json): Web Blok 386 (Server a79230ba) brought terminal
    // grafik.sonGorulen + sonGorulenOnce; a key set frozen at b8bba9fa would read a newer Server copy as a web line.
    const commit = JSON.parse(read('src/content/info/source.json')).server.commit as string
    const atCopy = (g: string) => JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${commit}:src/content/sk/i18n/en/${g}.json`], { encoding: 'utf8' })) as Record<string, string>
    for (const g of COPIES) expect(Object.keys(resources.en[g] ?? {}).sort(), g).toEqual(Object.keys(atCopy(g)).sort())
  })

  it('every screen reads its own lines from the screen namespace', () => {
    const files = srcFiles('src').filter((f) => /useTranslation\(/.test(read(f)))
    const hits = files.filter((f) => /useTranslation\(\[?'(arcade|events|terminal)'/.test(read(f)))
    expect(hits).toEqual([])
    expect(read('src/screens/Arcade.tsx')).toMatch(/useTranslation\('arcadeScreen'\)/)
    expect(read('src/screens/Events.tsx')).toMatch(/useTranslation\('eventsScreen'\)/)
    expect(read('src/screens/terminal/OrderPanel.tsx')).toMatch(/useTranslation\('terminalScreen'\)/)
  })
})

describe('R1 · the moved web keys are gone and nothing asks for them', () => {
  it('no screen namespace keeps them, in either language; tr-pending names only real namespaces', () => {
    const pending = JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
    for (const g of COPIES) {
      for (const k of Object.keys(MOVED[g])) {
        for (const lang of LANGS) expect(resources[lang][SCREEN[g]]?.[k], `${lang}/${SCREEN[g]}:${k}`).toBeUndefined()
        expect(pending[SCREEN[g]] ?? [], `pending ${SCREEN[g]}:${k}`).not.toContain(k)
      }
      // A Server group is copied with its TR; the web keeps no pending list for it.
      expect(Object.keys(pending), g).not.toContain(g)
    }
  })

  it('no source file names an old web key of the three namespaces', () => {
    const hits: string[] = []
    for (const f of srcFiles('src')) {
      const src = read(f)
      for (const g of COPIES) {
        // `ns:key` addressed from anywhere: only Server keys may follow `arcade:` / `events:` / `terminal:`.
        for (const m of src.matchAll(new RegExp(`['\`]${g}:([A-Za-z0-9.\\-]+)`, 'g'))) {
          if (!PRESENT) continue
          if (!(m[1]! in serverGroup('en', g)) && !m[1]!.endsWith('.')) hits.push(`${f}: ${g}:${m[1]}`)
        }
      }
    }
    expect(hits).toEqual([])
  })
})

describe.skipIf(!PRESENT)('R2 · one role, one place: no screen line repeats its Server group', () => {
  // Placeholder names do not make a line another line: `{{n}} MIN` and `{{p1}} MIN` are one role.
  const norm = (v: string) => v.replace(/\{\{\s*[^}]+\}\}/g, '{{}}')
  it.each(LANGS)('%s: the screen namespaces hold no line of the same-name Server group', (lang) => {
    const dup: string[] = []
    for (const g of COPIES) {
      const server = new Map(Object.entries(serverGroup(lang, g)).map(([k, v]) => [norm(v), k]))
      for (const [k, v] of Object.entries(resources[lang][SCREEN[g]] ?? {})) if (server.has(norm(v))) dup.push(`${SCREEN[g]}:${k} = ${g}:${server.get(norm(v))} "${v}"`)
    }
    expect(dup).toEqual([])
  })
})

describe.skipIf(!PRESENT)('L1 · the screens draw the Server lines', () => {
  it('every moved line is drawn by its Server key somewhere in the screens', () => {
    const all = srcFiles('src').map(read).join('\n')
    const missing: string[] = []
    const dynamic = new Set(['up', 'down', 'evet', 'hayir', 'sebep.manual', 'sebep.liquidation', 'sebep.sl', 'sebep.tp', 'sebep.trail', 'sebep.trialEnded', 'sebep.legendLost'])
    for (const g of COPIES) for (const sk of Object.values(MOVED[g])) if (!dynamic.has(sk) && !all.includes(`'${g}:${sk}'`)) missing.push(`${g}:${sk}`)
    expect(missing).toEqual([])
  })

  it.each(LANGS)('%s: Arcade up/down and Events yes/no are the Server words', async (lang) => {
    const { arcadeSideKey, eventSideKey } = await import('../src/screens/serverLabels')
    const a = serverGroup(lang, 'arcade')
    const e = serverGroup(lang, 'events')
    await i18n.changeLanguage(lang)
    expect(i18n.t(arcadeSideKey('up'))).toBe(a.up)
    expect(i18n.t(arcadeSideKey('down'))).toBe(a.down)
    expect(i18n.t(eventSideKey('yes'))).toBe(e.evet)
    expect(i18n.t(eventSideKey('no'))).toBe(e.hayir)
  })

  it.each(LANGS)('%s: every close reason the record draws is the Server sebep line (strike-timer stays the web line)', async (lang) => {
    const { closeReasonKey } = await import('../src/screens/serverLabels')
    const s = serverGroup(lang, 'terminal')
    await i18n.changeLanguage(lang)
    const want: Record<string, string> = {
      manual: 'manual', liquidation: 'liquidation', 'stop-loss': 'sl', 'take-profit': 'tp', 'trailing-stop': 'trail', 'trial-ended': 'trialEnded', 'legend-lost': 'legendLost',
    }
    for (const [r, k] of Object.entries(want)) expect(i18n.t(closeReasonKey(r as never)), r).toBe(s[`sebep.${k}`])
    expect(closeReasonKey('strike-timer')).toBe('terminalScreen:history.reason.strike-timer')
    expect(i18n.exists(closeReasonKey('strike-timer'))).toBe(true)
    // The position panel's closed-trade title uses the same map.
    expect(read('src/screens/terminal/PositionPanel.tsx')).toContain('closeReasonKey(')
  })

  // Found in the frames (10-09): the crypto card's header was two web lines (`category.crypto` · `category.crypto.note`)
  // drawn as the Server's one `events:kategori` line ("CRYPTO · RESOLVES WITH THE BINANCE PRICE"). The question line
  // (`events:soru`) is the same role too, but its TR places swap the price and the hour (iOS `sk.events.soru` uses
  // unordered %@): wiring it would draw a wrong sentence, so it stays the Server's to fix (reported).
  it('the crypto card header is events:kategori, not two web lines', () => {
    const src = read('src/screens/Events.tsx')
    expect(src).toContain("'events:kategori'")
    for (const lang of LANGS) {
      expect(resources[lang].eventsScreen?.['category.crypto'], lang).toBeUndefined()
      expect(resources[lang].eventsScreen?.['category.crypto.note'], lang).toBeUndefined()
    }
  })

  it.each(LANGS)('%s: the terminal order rows are the Server cost rows', async (lang) => {
    const s = serverGroup(lang, 'terminal')
    await i18n.changeLanguage(lang)
    for (const k of ['k.size', 'k.entry', 'k.openFee', 'k.impact', 'k.slippage', 'k.closeFee', 'k.liq', 'k.battery']) expect(i18n.t(`terminal:${k}`), k).toBe(s[k])
    const src = read('src/screens/terminal/OrderPanel.tsx')
    for (const k of ['k.size', 'k.entry', 'k.openFee', 'k.impact', 'k.slippage', 'k.closeFee', 'k.liq', 'k.battery', 'taraf', 'marjin']) expect(src, k).toContain(`'terminal:${k}'`)
  })
})

describe('S1 · no saved record names the three namespaces', () => {
  it('the bell notices are built from growth / kesimKayit lines only', () => {
    const src = read('src/store/noticeText.ts')
    const keys = [...src.matchAll(/msg\(['`]([a-zA-Z]+):/g)].map((m) => m[1]!)
    expect(keys.length).toBeGreaterThan(0)
    expect([...new Set(keys)].filter((ns) => (COPIES as readonly string[]).includes(ns) || Object.values(SCREEN).includes(ns))).toEqual([])
    // The persisted state holds Msg only in `notices` (store.ts Notice type); the toasts are not saved.
    expect(read('src/components/fx/toastStore.ts')).not.toMatch(/persist\(/)
  })
})

describe.skipIf(!PRESENT)('C1 · a web namespace named like a Server group is a copy (no exception)', () => {
  it('every web namespace that is a Server group name is in SERVER_GROUPS', () => {
    const serverGroups = execFileSync('git', ['-C', SERVER, 'ls-tree', '--name-only', `${SHA}:src/content/sk/i18n/en`], { encoding: 'utf8' })
      .split('\n').filter(Boolean).map((f) => f.replace(/\.json$/, ''))
    const listed = (/const SERVER_GROUPS = \[([^\]]*)\]/.exec(read('tests/i18n-parite.test.ts'))?.[1] ?? '').match(/'[^']+'/g)?.map((s) => s.slice(1, -1)) ?? []
    const clash = Object.keys(resources.en).filter((ns) => serverGroups.includes(ns) && !listed.includes(ns))
    expect(clash).toEqual([])
  })
})
