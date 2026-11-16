// Web Blok 362 (KARAR 115 S2; Server Blok 361): every money row of the game ledger gets its source's name.
// Server 361 (origin/sk-server-hasat-359 cdd24ec6) turns GET /sk/wallet `activity` from an SK_* allow list into "every
// EconomyMutation row that moves money" (cuzdan.service.ts etkinlikKosulu; trace kinds named in ETKINLIK_DISI_TURLERI).
// Nineteen unprefixed kinds now reach the list; the web named one (LFA_HARVEST, Web Blok 360), so eighteen would read
// "Game activity". KARAR 115 §4.3: the label is the name of the screen the reward comes from (Daily Op / «Günlük
// Operasyon» KARAR 65, Highway Pass, Live Events, VIP, Convergence, Laser Yield...); "Game activity" stays only for a
// kind nobody named. §6 A-1: one kind, several sources (GENERIC_REWARD = SEFER $ + WHAT REMAINS gold; MINIGAME_REWARD =
// First Strike + Fight Arena + Merge Fall) — the row carries no source, so the label is general but true.
// Before Server 361 lands the rows never come, so the labels are harmless.
//   G1 the nineteen rows as drawn on the wallet page, EN and TR; an unknown kind keeps the fallback.
//   G2 ACTIVITY_KINDS names each once; no label is the fallback; no two new kinds share a label (one name, one kind)
//      except where the product is one (STREAK_DAILY_REWARD = SK_STREAK_REWARD, Daily Streak).
//   G3 one product, one name: the label carries the name the web already uses for that product.
//   G4 the TR rows were listed (KARAR 81) and TR read 65 approved all 27: out of the ledger, not pending, read ONAY.
//   G5 the Server (cdd24ec6): every unprefixed kind the activity shows is one of the nineteen, and the two A-1 kinds
//      really have several writers (the general label is measured, not assumed).
//   G6 live language (KARAR 52): no negative or denial word in the new labels.
//   G7 iOS parity (KARAR 57 + 103 a; iOS 363 `uyanis.cuzdan.hareket.*`, TR read 63): the web names the same 64 kinds as
//      the iOS wallet sheet (Server enum 71 − 7 trace kinds), each with the same EN and TR bytes — iOS 8041f2a3 (TR read
//      63 §B landed; B63_OLD keeps the four pre-§B bytes). The nine SK_* kinds the web had not named (TR read 61 D-2) join here.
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
const answer = vi.hoisted(() => ({ wallet: undefined as unknown }))
vi.mock('../src/store/sunucu/ekonomi', async (orig) => ({ ...(await orig<object>()), useServerWallet: () => answer.wallet }))

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const cat = (lang: 'en' | 'tr', ns: string) => json<Record<string, string>>(`src/i18n/${lang}/${ns}.json`)

/** KARAR 115 §4.3 — kind → [EN, TR]; the source's name. */
export const LABELS: Readonly<Record<string, readonly [string, string]>> = {
  DAILY_CHALLENGE_REWARD: ['Daily Op reward', 'Günlük Operasyon ödülü'],
  DAILY_RETURN_REWARD: ['Daily Return reward', 'Günlük Dönüş ödülü'],
  STREAK_DAILY_REWARD: ['Daily Streak reward', 'Daily Streak ödülü'],
  QUEST_REWARD: ['Daily Quests reward', 'Günlük Görevler ödülü'],
  GENERIC_REWARD: ['Reward', 'Ödül'],
  IAP_GRANT: ['Store purchase', 'Mağaza alımı'],
  LFA_HARVEST: ['Laser Yield', 'Laser Verimi'],
  LFA_ULTIMATE_GOLD: ['LFA Gold bonus', 'LFA Gold bonusu'],
  AD_REWARD: ['Ad reward', 'Reklam ödülü'],
  MINIGAME_REWARD: ['Game reward', 'Oyun ödülü'],
  SEASON_REWARD: ['Highway Pass reward', 'Highway Pass ödülü'],
  SEASON_PASS_GRANT: ['Premium Pass', 'Premium Pass'],
  EVENT_REWARD: ['Live Events reward', 'Canlı Etkinlikler ödülü'],
  VIP_STIPEND: ['VIP stipend', 'VIP ödeneği'],
  ORDER_REWARD: ['Convergence win', 'Convergence galibiyeti'],
  TRADE_SETTLEMENT: ['Trade settlement', 'İşlem kapanışı'],
  MARKET_FILL: ['Market fill', 'Piyasa dolumu'],
  SUBSCRIPTION_STIPEND: ['Subscription stipend', 'Abonelik ödeneği'],
  ADMIN_ADJUSTMENT: ['Balance correction', 'Bakiye düzeltmesi'],
  // the nine SK_* kinds the web had not named (TR read 61 D-2), in the iOS sheet's words (TR read 63 §B for three)
  SK_LEGEND_SHIELD: ['Daily shield', 'Günlük kalkan'],
  SK_EVENT_PAYOUT: ['Event market payout', 'Olay piyasası ödemesi'],
  SK_LFK_FORGE_COST: ['LFK + and reforge strike', 'LFK + ve Reforge vuruşu'], // TR Onay 256 (X69, KARAR 121 c: name capital)
  SK_M4_COSMETIC: ['Cosmetic reward', 'Kozmetik ödülü'],
  SK_TRAIN_REWARD: ['Train reward', 'Train ödülü'],
  SK_H2O_TOPUP: ['H2O purchase', 'H2O alımı'],
  SK_AD_H2O: ['Ad H2O reward', 'Reklam H2O ödülü'],
  SK_COIN_KASA_BUY: ['Live price desk buy', 'Canlı fiyat masası alımı'],
  SK_COIN_KASA_SELL: ['Live price desk sell', 'Canlı fiyat masası satışı'],
}
/** TR read 63 §B: the four iOS rows rewritten on top of 293dcad6 — [old EN, old TR] at 293dcad6; the new bytes are LABELS. */
const B63_OLD: Readonly<Record<string, readonly [string, string]>> = {
  SK_LFK_FORGE_COST: ['LFK reforge strike', 'LFK reforge vuruşu'],
  SK_M4_COSMETIC: ['Royale cosmetic', 'Royale kozmetiği'],
  EVENT_REWARD: ['Live Event reward', 'Canlı Etkinlik ödülü'],
  SK_LEGEND_SHIELD: ["Satoshi's Keyboard shield", "Satoshi's Keyboard kalkanı"],
}
const KINDS = Object.keys(LABELS)
/** Kinds the Server and iOS gained after the commits this guard pins (Server cdd24ec6, iOS 8041f2a3); w-kalib-435 pins them. */
const LATER_KINDS: readonly string[] = ['SEFER_KALIBRASYON'] // Server 421 + iOS 433, Web Blok 435-W
/** Web Blok 360 named LFA_HARVEST (its TR row approved by TR read 61); the other twenty-seven are this block's. */
const NEW = KINDS.filter((k) => k !== 'LFA_HARVEST')

const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SERVER_HERE = serverPresent(SERVER)
const S361 = 'cdd24ec6' // Server origin/sk-server-hasat-359, Blok 361
const show = (dir: string, sha: string, path: string): string | null => {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${sha}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

const row = (kind: string) => ({ kind, usdCents: 0, gold: 120, items: [], createdAt: '2026-10-16T06:00:00.000Z' })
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

describe('G1 · the twenty-eight rows as drawn on the wallet page', () => {
  it('G1-1 EN: each kind reads its source name', async () => {
    expect(await drawn('en', KINDS)).toEqual(KINDS.map((k) => LABELS[k]![0]))
  })
  it('G1-2 TR: each kind reads its source name', async () => {
    expect(await drawn('tr', KINDS)).toEqual(KINDS.map((k) => LABELS[k]![1]))
  })
  it('G1-3 an unknown kind still reads "Game activity" / «Oyun hareketi»', async () => {
    expect(await drawn('en', ['SOMETHING_NEW', 'SEASON_REWARD'])).toEqual(['Game activity', 'Highway Pass reward'])
    expect(await drawn('tr', ['SOMETHING_NEW', 'SEASON_REWARD'])).toEqual(['Oyun hareketi', 'Highway Pass ödülü'])
  })
})

describe('G2 · named once, never the fallback', () => {
  it('G2-1 ACTIVITY_KINDS names each of the twenty-eight exactly once', async () => {
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    for (const k of KINDS) expect((ACTIVITY_KINDS as readonly string[]).filter((x) => x === k), k).toHaveLength(1)
  })
  it('G2-2 no label is the fallback, EN or TR', () => {
    for (const lang of ['en', 'tr'] as const) {
      const a = cat(lang, 'account')
      for (const k of KINDS) {
        expect(a[`activity.kind.${k}`], `${lang} ${k}`).toBeTruthy()
        expect(a[`activity.kind.${k}`], `${lang} ${k}`).not.toBe(a['activity.kind.other'])
      }
    }
  })
  it('G2-3 one name, one kind: no new label repeats another activity label, except the one product (Daily Streak)', () => {
    for (const lang of ['en', 'tr'] as const) {
      const a = cat(lang, 'account')
      const labels = Object.entries(a).filter(([k]) => k.startsWith('activity.kind.') && k !== 'activity.kind.other')
      for (const k of NEW) {
        const same = labels.filter(([key, v]) => key !== `activity.kind.${k}` && v === a[`activity.kind.${k}`]).map(([key]) => key)
        expect(same, `${lang} ${k}`).toEqual(k === 'STREAK_DAILY_REWARD' ? ['activity.kind.SK_STREAK_REWARD'] : [])
      }
    }
  })
})

describe('G3 · one product, one name (the web\'s own words)', () => {
  it('G3-1 Daily Op (KARAR 65): the row carries the Daily Op title, EN and TR', () => {
    for (const lang of ['en', 'tr'] as const) expect(cat(lang, 'account')['activity.kind.DAILY_CHALLENGE_REWARD'], lang).toContain(cat(lang, 'info')['ch.activity.dailyop.title'])
  })
  it('G3-2 Daily Streak: the CH streak reward reads as the SK streak reward and carries the Daily Streak title', () => {
    for (const lang of ['en', 'tr'] as const) {
      const a = cat(lang, 'account')
      expect(a['activity.kind.STREAK_DAILY_REWARD'], lang).toBe(a['activity.kind.SK_STREAK_REWARD'])
      expect(a['activity.kind.STREAK_DAILY_REWARD'], lang).toContain(cat(lang, 'info')['ch.activity.streak.title'])
    }
  })
  it('G3-3 the daily quest reward names the quest strip, DAILY QUESTS / GÜNLÜK GÖREVLER (KARAR 65 c; "Günlük Görev" singular is the old Daily Op name, gone)', () => {
    expect(cat('en', 'account')['activity.kind.QUEST_REWARD']).toMatch(/^Daily Quests /)
    expect(cat('tr', 'account')['activity.kind.QUEST_REWARD']).toMatch(/^Günlük Görevler /)
  })
  it('G3-4 KARAR 59 m: «kazanç» is profit only; a Convergence win is a «galibiyet» (TR read 61 §B-2 ii)', () => {
    expect(cat('tr', 'account')['activity.kind.ORDER_REWARD']).toBe('Convergence galibiyeti')
    for (const k of NEW) expect(cat('tr', 'account')[`activity.kind.${k}`], k).not.toMatch(/kazanç/iu)
  })
  it('G3-5 Laser Yield keeps the card title (KARAR 112, Web Blok 360)', () => {
    for (const lang of ['en', 'tr'] as const) expect(cat(lang, 'account')['activity.kind.LFA_HARVEST'], lang).toBe(cat(lang, 'account')['lfa.laser.yieldTitle'])
  })
})

describe('G4 · TR rows listed unapproved (KARAR 81)', () => {
  it('G4-1 TR read 65 approved the twenty-seven new TR rows: none in the ledger, none pending, each read ONAY', () => {
    expect(NEW).toHaveLength(27)
    const ledger = json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').account ?? []
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json').account ?? []
    for (const k of NEW) {
      expect(ledger, k).not.toContain(`activity.kind.${k}`)
      expect(listedOrRead('account', `activity.kind.${k}`), k).toBe(true)
      expect(pending, k).not.toContain(`activity.kind.${k}`)
    }
  })
})

describe.skipIf(!SERVER_HERE || show(SERVER, S361, 'package.json') == null)(`G5 · the Server (${S361})`, () => {
  const enumKinds = () => {
    let body = show(SERVER, S361, 'src/features/memoryCore/economy.service.ts')!.split('export type EconomyMutationKind =')[1]!
    body = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').split(';')[0]!
    return [...body.matchAll(/\|\s*'([A-Z0-9_]+)'/g)].map((m) => m[1]!)
  }
  it('G5-1 the unprefixed kinds the activity shows (enum − ETKINLIK_DISI_TURLERI − SK_*) are exactly the nineteen', () => {
    const service = show(SERVER, S361, 'src/features/sk-cuzdan/cuzdan.service.ts')!
    const m = service.match(/export const ETKINLIK_DISI_TURLERI[^=]*=\s*\[([^\]]*)\]/)
    expect(m, 'ETKINLIK_DISI_TURLERI').not.toBeNull()
    const outside = [...m![1]!.matchAll(/'([A-Z_]+)'/g)].map((x) => x[1]!)
    expect(service).toMatch(/kind: \{ notIn: \[\.\.\.ETKINLIK_DISI_TURLERI\] \}/)
    const shown = enumKinds().filter((k) => !k.startsWith('SK_') && !outside.includes(k))
    expect([...shown].sort()).toEqual(KINDS.filter((k) => !k.startsWith('SK_')).sort())
  })
  it('G5-2 A-1: GENERIC_REWARD and MINIGAME_REWARD each have more than one writer, so their label names no single source', () => {
    const writers = (kind: string) =>
      execFileSync('git', ['-C', SERVER, 'grep', '-l', `kind: '${kind}'`, S361, '--', 'src'], { encoding: 'utf8' })
        .trim()
        .split('\n')
        .filter((f) => !f.endsWith('economy.service.ts'))
    expect(writers('GENERIC_REWARD').length).toBeGreaterThan(1)
    expect(writers('MINIGAME_REWARD').length).toBeGreaterThan(1)
    for (const k of ['GENERIC_REWARD', 'MINIGAME_REWARD']) {
      for (const label of LABELS[k]!) expect(label, k).not.toMatch(/sefer|what remains|defter|strike|fight|arena|merge|fall/i)
    }
  })
})

describe.skipIf(!SERVER_HERE || show(SERVER, S361, 'package.json') == null)(`G5' · every shown kind is named (${S361})`, () => {
  it("G5-3 enum 71 − 7 trace kinds = 64 = ACTIVITY_KINDS: no kind the activity shows reads Game activity", async () => {
    let body = show(SERVER, S361, 'src/features/memoryCore/economy.service.ts')!.split('export type EconomyMutationKind =')[1]!
    body = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').split(';')[0]!
    const all = [...body.matchAll(/\|\s*'([A-Z0-9_]+)'/g)].map((m) => m[1]!)
    const service = show(SERVER, S361, 'src/features/sk-cuzdan/cuzdan.service.ts')!
    const outside = [...service.match(/export const ETKINLIK_DISI_TURLERI[^=]*=\s*\[([^\]]*)\]/)![1]!.matchAll(/'([A-Z_]+)'/g)].map((x) => x[1]!)
    expect([all.length, outside.length]).toEqual([71, 7])
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    expect([...ACTIVITY_KINDS].filter((k) => !LATER_KINDS.includes(k)).sort()).toEqual(all.filter((k) => !outside.includes(k)).sort())
  })
})

const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = process.env.SK_IOS_GECMIS_REF ?? '8041f2a3' // iOS origin/sk-ios-gecmis-363 (TR read 63 §B landed)
const iosSheet = (lang: 'en' | 'tr'): Record<string, string> | null => {
  const t = show(IOS, IOS_REF, `CryptoHighway/Localization/${lang}.lproj/SKUyanis.strings`)
  if (t == null) return null
  return Object.fromEntries([...t.matchAll(/^"uyanis\.cuzdan\.hareket\.([A-Za-z0-9_]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1]!, m[2]!.replace(/\\"/g, '"')]))
}

/** TR Onay 256 (X69, KARAR 121 c): rows the iOS sheet rewrote after the commit this test pins — TR byte now; the pinned
 *  iOS byte must differ from it by the capital R of the name only (iOS 45d34093). */
const HARF_256: Readonly<Record<string, string>> = { SK_LFK_FORGE_COST: 'LFK + ve Reforge vuruşu' }
/** TR Onay 289 (4, NOT-11 b): the store purchase row reads Mağaza alımı (iOS sk-onay-287-288-soz 1b9313f0); the pinned
 *  iOS byte must be the one it replaced. */
const SONRA_289: Readonly<Record<string, readonly [string, string]>> = { IAP_GRANT: ['Store alımı', 'Mağaza alımı'] }
const trAfter = (k: string, pinned: string): string => {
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
describe.skipIf(iosSheet('en') == null)(`G7 · iOS parity (${IOS_REF})`, () => {
  const KIND = /^[A-Z0-9_]+$/
  it('G7-1 the iOS sheet names the same 64 kinds as ACTIVITY_KINDS', async () => {
    const { ACTIVITY_KINDS } = await import('../src/screens/Wallet')
    expect(Object.keys(iosSheet('en')!).filter((k) => KIND.test(k)).sort()).toEqual([...ACTIVITY_KINDS].filter((k) => !LATER_KINDS.includes(k)).sort())
    expect(ACTIVITY_KINDS.length - LATER_KINDS.length).toBe(64)
  })
  it('G7-2 every label = the iOS byte, EN and TR (TR read 63 §B rows included); none is the pre-§B byte', () => {
    for (const [i, lang] of (['en', 'tr'] as const).entries()) {
      const ios = iosSheet(lang)!
      const web = cat(lang, 'account')
      for (const k of Object.keys(ios).filter((x) => KIND.test(x)))
        expect(web[`activity.kind.${k}`], `${lang} ${k}`).toBe(lang === 'tr' ? trAfter(k, ios[k]!) : ios[k])
      for (const [k, old] of Object.entries(B63_OLD)) expect(web[`activity.kind.${k}`], `${lang} ${k}`).not.toBe(old[i])
      expect(web['activity.kind.other'], `${lang} fallback`).toBe(ios['diger'])
    }
  })
})

describe('G6 · live language (KARAR 52)', () => {
  it('G6-1 no negative or denial word in the new labels', () => {
    for (const lang of ['en', 'tr'] as const) {
      const a = cat(lang, 'account')
      for (const k of NEW) expect(a[`activity.kind.${k}`], `${lang} ${k}`).not.toMatch(/simulat|stale|fake|mock|bayat|sahte|simüle|not |yok|değil/i)
    }
  })
})
