// Web Blok 435-W (KARAR 115 + 128; Server 421 33ee0e40, iOS 433): the wallet activity names the Sefer calibration.
// Server 421 adds the ledger kind SEFER_KALIBRASYON (the calibration fee, `deltaP1x: -bedelP1x`): a money row, not a
// trace kind, so GET /sk/wallet `activity` shows it (KARAR 115) and the web read "Game activity" for it. iOS 433 named it
// in the wallet sheet and TR read 97 approved the bytes (DENETIM-TR-ONAY-97-KALIB §L 3: an RN/web mirror copies them,
// never rewrites). RN 432-R lands the same bytes: one kind, one name, three clients.
//   K1 the row as drawn on the wallet page, EN and TR.
//   K2 ACTIVITY_KINDS names it once; the label is not the fallback and no other kind shares it.
//   K3 iOS parity: the label is the iOS 433 byte (sha pinned by TR read 97) and the iOS sheet names the same 65 kinds.
//   K4 the Server (33ee0e40): the kind moves money and every kind the activity shows is named.
//   K5 TR: the iOS twin's read (TR read 97) approved the byte; it never waits in the ledger (Blok 401 pattern).
//   K6 live language (KARAR 52).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setLang } from '../src/i18n'
import { serverPresent } from './helpers/server'
import { listedOrRead } from './helpers/tr-onay'

vi.mock('../src/components/layout/AppBar', () => ({ AppBar: () => null }))
const answer = vi.hoisted(() => ({ wallet: undefined as unknown }))
vi.mock('../src/store/sunucu/ekonomi', async (orig) => ({ ...(await orig<object>()), useServerWallet: () => answer.wallet }))

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)
const sha12 = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12)
const show = (dir: string, sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

const KIND = 'SEFER_KALIBRASYON'
const KEY = `activity.kind.${KIND}`
/** TR read 97 (DENETIM-TR-ONAY-97-KALIB): [EN, TR] and their sha256 prefixes. Onay 293 item 4 (X387, KARAR 44 b; the
 *  Outbound's shown name): TR «Sefer kalibrasyonu» f83249979990 → «Gidiş kalibrasyonu» 21f87d7074ae; EN unchanged. */
const LABEL = ['Outbound calibration', 'Gidiş kalibrasyonu'] as const
const SHA = ['6bca84a2f82e', '21f87d7074ae'] as const

const row = (kind: string) => ({ kind, usdCents: -500000, gold: 0, items: [], createdAt: '2026-10-23T06:00:00.000Z' })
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
  return [...html.matchAll(/<span class="min-w-0 truncate text-amber">([^<]*)<\/span>/g)].map((m) => m[1]!)
}

afterEach(() => setLang('en'))

describe('K1 · the calibration row as drawn on the wallet page', () => {
  it('K1-1 EN and TR: the row reads the calibration, not "Game activity"', async () => {
    expect(await drawn('en', [KIND])).toEqual([LABEL[0]])
    expect(await drawn('tr', [KIND])).toEqual([LABEL[1]])
  })
})

describe('K2 · named once, never the fallback', () => {
  it('K2-1 ACTIVITY_KINDS names SEFER_KALIBRASYON exactly once', async () => {
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    expect((ACTIVITY_KINDS as readonly string[]).filter((x) => x === KIND)).toHaveLength(1)
  })
  it('K2-2 the label is not the fallback and no other activity kind carries it (one name, one kind)', () => {
    for (const lang of ['en', 'tr'] as const) {
      const a = cat(lang, 'account')
      expect(a[KEY], lang).toBeTruthy()
      expect(a[KEY], lang).not.toBe(a['activity.kind.other'])
      const same = Object.entries(a).filter(([k, v]) => k.startsWith('activity.kind.') && k !== KEY && v === a[KEY])
      expect(same, lang).toEqual([])
    }
  })
})

const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = process.env.SK_IOS_KALIB_REF ?? 'd15911bd' // iOS origin/sk-ios-kalib-433 (TR read 97)
/** TR Onay 256 (X69, KARAR 121 c): rows the iOS sheet rewrote after the commit this test pins — TR byte now; the pinned
 *  iOS byte must differ from it by the capital R of the name only (iOS 45d34093). */
const HARF_256: Readonly<Record<string, string>> = { SK_LFK_FORGE_COST: 'LFK + ve Reforge vuruşu' }
/** TR Onay 289 (4, NOT-11 b): the store purchase row reads Mağaza alımı (iOS sk-onay-287-288-soz 1b9313f0); the pinned
 *  iOS byte must be the one it replaced. */
const SONRA_289: Readonly<Record<string, readonly [string, string]>> = { IAP_GRANT: ['Store alımı', 'Mağaza alımı'] }
/** TR Onay 293 (item 4, X387; KARAR 44 b): the calibration row names the Outbound GİDİŞ (iOS sk-x387-ad-dilimi 97bf6bc8);
 *  the pinned iOS byte must be the one it replaced. */
const SONRA_293: Readonly<Record<string, readonly [string, string]>> = { [KIND]: ['Sefer kalibrasyonu', 'Gidiş kalibrasyonu'] }
const trAfter = (k: string, pinned: string): string => {
  const o293 = SONRA_293[k]
  if (o293 != null) {
    expect(pinned, `pinned ${k}`).toBe(o293[0])
    return o293[1]
  }
  const o289 = SONRA_289[k]
  if (o289 != null) {
    expect(pinned, `pinned ${k}`).toBe(o289[0])
    return o289[1]
  }
  const now = HARF_256[k]
  if (now == null) return pinned
  expect(pinned.replace('reforge', 'Reforge'), `pinned ${k}`).toBe(now)
  return now
}
const iosSheet = (lang: 'en' | 'tr'): Record<string, string> | null => {
  const t = show(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/SKUyanis.strings`)
  if (t == null) return null
  return Object.fromEntries([...t.matchAll(/^"uyanis\.cuzdan\.hareket\.([A-Za-z0-9_]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1]!, m[2]!.replace(/\\"/g, '"')]))
}

describe('K3 · the iOS 433 bytes', () => {
  it('K3-1 the web label is the byte TR read 97 approved (sha pinned)', () => {
    for (const [i, lang] of (['en', 'tr'] as const).entries()) {
      expect(cat(lang, 'account')[KEY], lang).toBe(LABEL[i])
      expect(sha12(cat(lang, 'account')[KEY] ?? ''), lang).toBe(SHA[i])
    }
  })
  describe.skipIf(iosSheet('en') == null)(`iOS ${IOS_REF}`, () => {
    it('K3-2 the iOS sheet carries the same bytes, EN and TR', () => {
      for (const lang of ['en', 'tr'] as const) {
        const pinned = iosSheet(lang)![KIND]!
        expect(cat(lang, 'account')[KEY], lang).toBe(lang === 'tr' ? trAfter(KIND, pinned) : pinned)
      }
    })
    it('K3-3 the iOS sheet names the same 65 kinds as ACTIVITY_KINDS, each with the same bytes', async () => {
      const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
      const kinds = Object.keys(iosSheet('en')!).filter((k) => /^[A-Z0-9_]+$/.test(k))
      expect(kinds.sort()).toEqual([...ACTIVITY_KINDS].sort())
      expect(ACTIVITY_KINDS).toHaveLength(65)
      for (const lang of ['en', 'tr'] as const) {
        const sheet = iosSheet(lang)!
        for (const k of kinds) {
          const pinned = sheet[k]!
          expect(cat(lang, 'account')[`activity.kind.${k}`], `${lang} ${k}`).toBe(lang === 'tr' ? trAfter(k, pinned) : pinned)
        }
      }
    })
  })
})

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const S421 = '33ee0e40' // Server origin/sk, Blok 421 (SEFER_KALIBRASYON)
describe.skipIf(!serverPresent(SERVER) || show(SERVER, S421, 'package.json') == null)(`K4 · the Server (${S421})`, () => {
  it('K4-1 the kind is a money row: its writer passes a P1X delta, and it is not a trace kind', () => {
    const writers = execFileSync('git', ['-C', SERVER, 'grep', '-l', `kind: '${KIND}'`, S421, '--', 'src'], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .map((l) => l.replace(`${S421}:`, ''))
    expect(writers.length).toBeGreaterThan(0)
    const body = show(SERVER, S421, writers[0]!)!
    const at = body.indexOf(`kind: '${KIND}'`)
    expect(body.slice(at, at + 400)).toMatch(/deltaP1x:/)
    const service = show(SERVER, S421, 'src/features/sk-cuzdan/cuzdan.service.ts')!
    const outside = [...service.match(/export const ETKINLIK_DISI_TURLERI[^=]*=\s*\[([^\]]*)\]/)![1]!.matchAll(/'([A-Z_]+)'/g)].map((x) => x[1]!)
    expect(outside).not.toContain(KIND)
  })
  it('K4-2 enum − trace kinds = ACTIVITY_KINDS: no kind the activity shows reads Game activity', async () => {
    let body = show(SERVER, S421, 'src/features/memoryCore/economy.service.ts')!.split('export type EconomyMutationKind =')[1]!
    body = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').split(';')[0]!
    const all = [...body.matchAll(/\|\s*'([A-Z0-9_]+)'/g)].map((m) => m[1]!)
    const service = show(SERVER, S421, 'src/features/sk-cuzdan/cuzdan.service.ts')!
    const outside = [...service.match(/export const ETKINLIK_DISI_TURLERI[^=]*=\s*\[([^\]]*)\]/)![1]!.matchAll(/'([A-Z_]+)'/g)].map((x) => x[1]!)
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    expect([...ACTIVITY_KINDS].sort()).toEqual(all.filter((k) => !outside.includes(k)).sort())
  })
})

describe('K5 · TR (KARAR 81)', () => {
  it('K5-1 the iOS twin\'s read approved the byte: read ONAY, not in the ledger, not pending', () => {
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').account ?? []
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json').account ?? []
    expect(listedOrRead('account', KEY)).toBe(true)
    expect(ledger).not.toContain(KEY)
    expect(pending).not.toContain(KEY)
  })
})

describe('K6 · live language (KARAR 52)', () => {
  it('K6-1 no negative or denial word in the label', () => {
    for (const lang of ['en', 'tr'] as const) expect(cat(lang, 'account')[KEY] ?? '', lang).not.toMatch(/simulat|stale|fake|mock|bayat|sahte|simüle|not |yok|değil/i)
  })
})
