// Web Blok 360 (KARAR 112 + 113 b; Server Blok 359): the Laser passive harvest in the wallet's activity list.
// Server 359 (origin/sk-server-hasat-359 78a644fd) adds `LFA_HARVEST` to GET /sk/wallet `activity` beside the `SK_*`
// rows (cuzdan.service.ts ETKINLIK_EK_TURLERI). The web named only `SK_*` kinds, so that row would read "Game activity".
// One product, one name (KARAR 112, KARAR 113 b): the row says what the card says — `lfa.laser.yieldTitle`
// "Laser Yield" / «Laser Verimi» (iOS lfa.laser.yieldTitle, RN the same). Before Server 359 lands the row never comes,
// so the label is harmless; an unknown kind still reads "Game activity" / «Oyun hareketi».
//   H1 the row as drawn on the wallet page, EN and TR; an unknown kind keeps the fallback.
//   H2 one name: activity.kind.LFA_HARVEST = lfa.laser.yieldTitle, EN and TR; the TR line listed unapproved (KARAR 81),
//      TR read 61 approved it (karne/web/tr-onay-61): out of the ledger, not pending.
//   H3 the Server (78a644fd): every kind it adds beside SK_* is one the web names.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setLang } from '../src/i18n'
import { serverPresent } from './helpers/server'
import { listedOrRead } from './helpers/tr-onay'

vi.mock('../src/components/layout/AppBar', () => ({ AppBar: () => null }))
// SSR reads a zustand store's initial state (useSyncExternalStore server snapshot): the wallet answer is handed in here.
const answer = vi.hoisted(() => ({ wallet: undefined as unknown }))
vi.mock('../src/store/sunucu/ekonomi', async (orig) => ({ ...(await orig<object>()), useServerWallet: () => answer.wallet }))

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SERVER_HERE = serverPresent(SERVER)
const S359 = '78a644fd' // Server origin/sk-server-hasat-359
const show = (dir: string, sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

const row = (kind: string) => ({ kind, usdCents: 4500000, gold: 0, items: [], createdAt: '2026-10-16T06:00:00.000Z' })
const WALLET = (kinds: string[]) => ({
  connected: true,
  provider: 'GOOGLE' as const,
  account: { guest: false, linked: true },
  balances: { usdCents: 1000000, gold: 300, h2oCenti: 0, keyUnits: 0 },
  equipped: null,
  activity: kinds.map(row),
  connectPrompt: null,
})

async function drawn(lang: 'en' | 'tr', kinds: string[]): Promise<string[]> {
  setLang(lang)
  answer.wallet = { data: WALLET(kinds), failure: null }
  const { Wallet } = await import('../src/screens/Wallet')
  const html = renderToStaticMarkup(createElement(Wallet))
  // the activity rows: <li class="grid grid-cols-[1fr_auto] ..."><span class="min-w-0 truncate text-amber">NAME</span>
  return [...html.matchAll(/<span class="min-w-0 truncate text-amber">([^<]*)<\/span>/g)].map((m) => m[1]!)
}

afterEach(() => setLang('en'))

describe('H1 · the harvest row as drawn on the wallet page', () => {
  it('H1-1 LFA_HARVEST reads "Laser Yield" / «Laser Verimi»', async () => {
    expect(await drawn('en', ['LFA_HARVEST'])).toEqual(['Laser Yield'])
    expect(await drawn('tr', ['LFA_HARVEST'])).toEqual(['Laser Verimi'])
  })
  it('H1-2 an unknown kind still reads "Game activity" / «Oyun hareketi»; a known SK_ kind keeps its name', async () => {
    expect(await drawn('en', ['LFA_SOMETHING_NEW', 'SK_GIFT_SEND'])).toEqual(['Game activity', 'Gift sent'])
    expect(await drawn('tr', ['LFA_SOMETHING_NEW', 'SK_GIFT_SEND'])).toEqual(['Oyun hareketi', 'Hediye gönderildi'])
  })
  it('H1-3 ACTIVITY_KINDS names LFA_HARVEST once', async () => {
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    expect((ACTIVITY_KINDS as readonly string[]).filter((k) => k === 'LFA_HARVEST')).toHaveLength(1)
  })
})

describe('H2 · one name (KARAR 112, 113 b)', () => {
  it('H2-1 activity.kind.LFA_HARVEST = lfa.laser.yieldTitle, EN and TR', () => {
    for (const lang of ['en', 'tr'] as const) {
      const a = cat(lang, 'account')
      expect(a['activity.kind.LFA_HARVEST'], lang).toBe(a['lfa.laser.yieldTitle'])
    }
    expect(cat('en', 'account')['activity.kind.LFA_HARVEST']).toBe('Laser Yield')
    expect(cat('tr', 'account')['activity.kind.LFA_HARVEST']).toBe('Laser Verimi')
  })
  it('H2-2 the TR row was listed (KARAR 81) and TR read 61 approved it: out of the ledger, not pending, read ONAY', () => {
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').account ?? []).not.toContain('activity.kind.LFA_HARVEST')
    expect(listedOrRead('account', 'activity.kind.LFA_HARVEST')).toBe(true)
    expect(json<Record<string, string[]>>('src/i18n/tr-pending.json').account ?? []).not.toContain('activity.kind.LFA_HARVEST')
  })
})

describe.skipIf(!SERVER_HERE || show(SERVER, S359, 'package.json') == null)(`H3 · the Server (${S359})`, () => {
  it('H3-1 every kind the wallet activity adds beside SK_* is one the web names', async () => {
    const service = show(SERVER, S359, 'src/features/sk-cuzdan/cuzdan.service.ts')!
    const m = service.match(/export const ETKINLIK_EK_TURLERI[^=]*=\s*\[([^\]]*)\]/)
    expect(m, 'ETKINLIK_EK_TURLERI').not.toBeNull()
    const extra = [...m![1]!.matchAll(/'([A-Z_]+)'/g)].map((x) => x[1]!)
    expect(extra).toEqual(['LFA_HARVEST'])
    expect(service).toMatch(/kind: \{ startsWith: 'SK_' \} \}, \{ kind: \{ in: \[\.\.\.ETKINLIK_EK_TURLERI\] \} \}/)
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    for (const k of extra) expect(ACTIVITY_KINDS as readonly string[], k).toContain(k)
  })
})
