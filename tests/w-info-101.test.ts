// Web Blok 107 (w-info-101): the Server Blok 101 mirror (sk-tr-info-3 75524aee) and three places where the web still
// wrote one language whatever the player chose.
//   I1 the ⓘ mirror (src/i18n/{en,tr}/info.json, info-tr-al.ts) is Server 75524aee: TR TP/SL names, Arena stake
//      "yatırılan" (KARAR 57 e), player market "pazar" (KARAR 78), legend-lost close on the manip sheet (KARAR 75 b)
//   P1 a pack's line under its name comes from the Server catalog key `paket:blurb.<id>` (EN = PACKS, TR approved);
//      the `paket` group is a verbatim copy, and the English the pack DTO carries is not kept or drawn
//   F1 the local forge preview (store/forgeRules.ts) speaks the language it is asked for, with the Server's sentences
//      (engel.rules engelMetni) for the rule codes and the anvil's own catalog for the rest; no 'en' literal left
//   A1 the anvil words every Server blocker code it can be refused with from the catalog (no "refused CODE" line for
//      TRIAL · MAX · MASTER_* · LEGEND_LOST)
//   C1 the cutoff record keeps the Server's English `summary` (open exception, Server Blok 105 owns it) and every lane
//      label it builds is drawn from the catalog in both languages
//   T1 Transparency, a weak day in the history: the USDC shortfall is said once, the KEYS left in circulation is its own
//      number through fmtKeysNumber (DERSLER KARAR 80; twin of today.weak)
//
// The Server is read from git only (`SK_SERVER_DIR`, default ../Server; ref pinned to 75524aee). No Server = not
// measured (skipped), never green.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fmtAmount } from '@ch/sk-core/core/format'
import { i18n, resources } from '../src/i18n'
import { parsePacks } from '../src/api/ekonomi'
import { previewForge, type ForgeArgs } from '../src/store/forgeRules'
import type { Balances, Keyboard, Master, Scrolls } from '../src/store/store'
import { serverWords } from '../src/screens/forge/Anvil'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = '75524aee'
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const LANGS = ['en', 'tr'] as const

type Engel = { kod: string; seviye?: number; kademe?: string }
const ENGEL_REF = '6f7d7cb9' // Server 216 (web Blok 252): KARAR 91 straight apostrophe in MASTER_LEVEL TR · MATERIAL_NOT_IDENTICAL EN
let engelMetni: (e: Engel) => { en: string; tr: string } = () => ({ en: '', tr: '' })
let tmp = ''
beforeAll(async () => {
  if (!PRESENT) return
  tmp = mkdtempSync(join(tmpdir(), 'w-info-101-'))
  // engelMetni follows the mirror: Server 128 (8ec9b5c8, web Blok 134) — TRIAL / LEGEND_LOST say "klavye" (KARAR 57 d);
  // Server 136 (9a2ed6a2, web Blok 141) carries the same rules file; Server 146 (6e300d8a, web Blok 169): MASTER_TIER TR
  // "<Kademe> klavye" (SOR-2), TRIAL / LEGEND_LOST EN "can't" (Not-3).
  const tar = execFileSync('git', ['-C', SERVER, 'archive', ENGEL_REF, 'src/features'], { maxBuffer: 1 << 30 })
  execFileSync('tar', ['-x', '-C', tmp], { input: tar })
  engelMetni = ((await import(join(tmp, 'src/features/sk-forge/engel.rules.ts'))) as { engelMetni: typeof engelMetni }).engelMetni
}, 60_000)
afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true })
  void i18n.changeLanguage('en')
})

describe.skipIf(!PRESENT)(`I1 · the ⓘ mirror is Server Blok 101 (${SHA})`, () => {
  const en = JSON.parse(read('src/i18n/en/info.json')) as Record<string, string>
  const tr = JSON.parse(read('src/i18n/tr/info.json')) as Record<string, string>

  it('source.json names the Server commit, or a later one that holds it (Blok 112: 4636f503 ⊇ 75524aee; --check moved there)', () => {
    const commit = JSON.parse(read('src/content/info/source.json')).server.commit as string
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SHA, commit]), `${commit} does not hold ${SHA}`).not.toThrow()
  })

  it('Arena and the balance call the $1,000 stake yatırılan (KARAR 57 e)', () => {
    for (const k of ['arena.page.how.0', 'arena.page.tradeoffs.0', 'arena.duel.how.0', 'arena.duel.how.5', 'bar.usd.what']) expect(tr[k], k).toMatch(/yatır/i)
    expect(tr['arena.page.how.0']).not.toMatch(/sanal bakiyeyle/)
  })

  it('the player market is pazar, never "oyuncu piyasası"/"pazar yeri"; the trading market stays piyasa (KARAR 78)', () => {
    expect(tr['ch.item.item.what']).toMatch(/pazar/)
    for (const [k, v] of Object.entries(tr)) {
      expect(v, k).not.toMatch(/oyuncu piyasas|pazar yeri/i)
    }
    expect(tr['perps.flow.how.0']).toMatch(/piyasa, yön/)
  })

  it('the manip position sheet says a legend-lost keyboard closes its position (KARAR 75 b)', () => {
    expect(en['manip.position.how.0']).toMatch(/Satoshi's Keyboard follows the same rule/)
    expect(tr['manip.position.how.0']).toMatch(/sonraki koruyucu/)
  })
})

// The ⓘ now says yatırılan for the duel's $1,000 (Server 101, KARAR 57 e); the Arena screen's own lines in that role follow.
// The live duel/royale balance (flat line, liquidation toast) is another role and keeps "bakiye".
describe('I2 · the Arena screen calls the $1,000 stake yatırılan, like its ⓘ (KARAR 57 e)', () => {
  it('stake lines say yatırılan, never bakiye; the live balance lines keep bakiye', () => {
    const arena = resources.tr.arena!
    for (const k of ['header.lead', 'duel.newDuel', 'duel.balanceLabel', 'duel.rule.balance']) {
      expect(arena[k], k).toMatch(/[Yy]atırılan|YATIRILAN/)
      expect(arena[k], k).not.toMatch(/bakiye|BAKİYE/i)
    }
    for (const k of ['duel.flatOne', 'royale.flat', 'duel.toast.liquidatedBody']) expect(arena[k], k).toMatch(/bakiye/i)
  })
})

describe.skipIf(!PRESENT)('P1 · a pack line is the Server catalog key paket:blurb.<id>', () => {
  // At the Server commit the copy was taken from (source.json; I1 checks it holds 75524aee). Blok 119 moved it to
  // b59befa4 (Server 113: pack names, odds labels, the Cosmetic Pack line).
  it('the web `paket` group is the Server’s, byte for byte, in both languages', () => {
    const commit = JSON.parse(read('src/content/info/source.json')).server.commit as string
    for (const lang of LANGS) {
      const server = JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${commit}:src/content/sk/i18n/${lang}/paket.json`], { encoding: 'utf8' })) as Record<string, string>
      expect(resources[lang].paket, `${lang}/paket`).toEqual(server)
    }
  })

  it('info-tr-al keeps copying the group (a re-run cannot drop it)', () => {
    expect(read('scripts/info-tr-al.ts')).toMatch(/const UI_COPIES = \[[^\]]*'paket'/)
  })

  it('every pack the web reads has its blurb key in EN and TR, and TR is not the English', () => {
    for (const id of ['scroll', 'cosmetic']) {
      expect(resources.en.paket?.[`blurb.${id}`], id).toBeTruthy()
      expect(resources.tr.paket?.[`blurb.${id}`], id).toBeTruthy()
      expect(resources.tr.paket?.[`blurb.${id}`], id).not.toBe(resources.en.paket?.[`blurb.${id}`])
    }
  })

  it('the Packs card draws the key, not the DTO’s English; the parsed pack carries no blurb', () => {
    const src = read('src/screens/Packs.tsx')
    // The drawn text is the key itself (not only the existence check beside it).
    expect(src).toMatch(/>\{tGlobal\(`paket:blurb\.\$\{pack\.id\}`\)\}</)
    expect(src).not.toMatch(/pack\.blurb/)
    const money = { gold: 1, h2o: 1 }
    const packs = parsePacks([{ id: 'scroll', name: 'Scroll Pack', blurb: 'Quantum Reforge materials: Copy Scrolls and Boost Scrolls.', price: money, chainFee: money, buyback: money, odds: [{ id: 'a', label: 'A', weightBps: 10000, rarity: 'common' }], gift: null }])
    expect(packs).not.toBeNull()
    expect(packs![0]).not.toHaveProperty('blurb')
  })
})

// A small local world for the preview: a keyboard, an optional Master, enough of everything unless a case takes it away.
const kb = (over: Partial<Keyboard> = {}): Keyboard =>
  ({ id: 'k1', tier: 'standard', plus: 0, season: 1, serial: 1, batteries: 0, craftBatteries: 0, trialEndsAt: null, nft: null, keysSpent: 0, positions: 0, bestRank: null, ...over }) as Keyboard
const master = (over: Partial<Master> = {}): Master => ({ id: 'm1', tier: 'ancient', plus: 0, season: 1, serial: 1, nft: null, keysSpent: 0, ...over })
const rich: Balances = { usd: 1e9, gold: 1e9, h2o: 1e9, key: 1e18 }
const scrolls: Scrolls = { copy: 5, boost: 5, copyNft: 0, boostNft: 0 }
type World = { keyboards: Keyboard[]; masters: Master[]; scrolls: Scrolls; balances: Balances; positions: { keyboardId: string }[] }
const world = (over: Partial<World> = {}): World => ({ keyboards: [kb()], masters: [master()], scrolls, balances: rich, positions: [], ...over })
const args: ForgeArgs = { kind: 'keyboard', id: 'k1', boost: false, material: 'copy', solUsd: 150 }
const preview = (w: World, a: Partial<ForgeArgs>, lang: 'en' | 'tr') => previewForge(w as never, { ...args, ...a }, lang).problem
const cat = (lang: 'en' | 'tr', key: string, params: Record<string, unknown> = {}) => String(i18n.t(key, { lng: lang, ...params }))

// Web Blok 141 (Blok 140 SOR-2, KARAR 57 d) had a narrow exception here: the web's TR MASTER_TIER said "<Tier> klavye"
// one step before the Server. Web Blok 169: the pin moved to Server 146 (6e300d8a, its SOR-2 slice ce06611b), the
// exception turned red as written and is gone — every refusal is engelMetni byte for byte again.

// Web Blok 330 (KARAR 91): the Server's engel.rules.ts still writes the curly ’; the web's catalogs say ' — compared with
// the apostrophe made straight (named exception, w-paket-113 F2 holds the debt check).
const straight = (s: string) => s.replaceAll('’', "'")
describe.skipIf(!PRESENT)('F1 · the local forge preview speaks the language it is asked for', () => {
  // The Server's rule codes: the same sentence as engel.rules › engelMetni, in each language.
  const SERVER_CASES: Array<[string, World, Partial<ForgeArgs>, Engel]> = [
    ['TRIAL', world({ keyboards: [kb({ trialEndsAt: Date.now() + 1e6 })] }), {}, { kod: 'TRIAL' }],
    ['MAX', world({ keyboards: [kb({ tier: 'pal' })] }), {}, { kod: 'MAX' }],
    ['MASTER_MISSING', world({ masters: [] }), {}, { kod: 'MASTER_MISSING' }],
    ['MASTER_LEVEL', world({ masters: [master({ tier: 'standard', plus: 0 })] }), {}, { kod: 'MASTER_LEVEL', seviye: 0 }],
    ['MASTER_TIER', world({ keyboards: [kb({ plus: 10 })], masters: [master({ tier: 'standard', plus: 10 })] }), {}, { kod: 'MASTER_TIER', kademe: 'paragon' }],
  ]
  for (const lang of LANGS) {
    for (const [name, w, a, e] of SERVER_CASES) {
      it(`${lang} · ${name} = Server engelMetni`, () => {
        expect(engelMetni(e)[lang]).toBeTruthy()
        expect(preview(w, a, lang)).toBe(straight(engelMetni(e)[lang]))
      })
    }
  }

  // The rest: the anvil's own catalog lines (the sentence the anvil shows when the Server refuses with that code). The
  // NO_* codes read the Server catalog `ors` since Blok 119 (KARAR 83 e; tests/w-paket-113 F1).
  const CATALOG_CASES: Array<[string, World, Partial<ForgeArgs>]> = [
    ['forge:anvil.empty', world({ keyboards: [] }), {}],
    ['ors:engel.boostyok', world({ scrolls: { ...scrolls, boost: 0 } }), { boost: true }],
    ['ors:engel.copyyok', world({ scrolls: { ...scrolls, copy: 0 } }), {}],
    ['forge:strike.refused.MATERIAL_NOT_IDENTICAL', world(), { material: 'nope' }],
    ['forge:strike.refused.MATERIAL_IN_USE', world({ keyboards: [kb(), kb({ id: 'k2' })], positions: [{ keyboardId: 'k2' }] }), { material: 'k2' }],
    ['ors:engel.goldyok', world({ balances: { ...rich, gold: 0 } }), {}],
  ]
  for (const lang of LANGS) {
    for (const [key, w, a] of CATALOG_CASES) {
      it(`${lang} · ${key} from the catalog`, () => {
        expect(preview(w, a, lang)).toBe(cat(lang, key))
      })
    }
    it(`${lang} · minting the Core NFT names the H2O in the language’s numbers`, () => {
      const w = world({ keyboards: [kb({ plus: 10 })], masters: [master({ tier: 'paragon' })], balances: { ...rich, h2o: 0 } })
      const p = previewForge(w as never, args, lang)
      expect(p.minting).toBe(true)
      expect(p.problem).toBe(cat(lang, 'forge:mint.needH2o', { h2o: fmtAmount(p.mintH2O, lang, 1) }))
    })
  }

  it('TR never answers with the English sentence, and the catalog keys exist in both languages', () => {
    for (const key of ['strike.refused.TRIAL', 'strike.refused.MAX', 'strike.refused.MASTER_MISSING', 'strike.refused.MASTER_LEVEL', 'strike.refused.MASTER_TIER', 'strike.refused.LEGEND_LOST', 'mint.needH2o']) {
      expect(resources.en.forge?.[key], `en ${key}`).toBeTruthy()
      expect(resources.tr.forge?.[key], `tr ${key}`).toBeTruthy()
    }
    for (const [, w, a] of [...SERVER_CASES, ...CATALOG_CASES]) expect(preview(w, a, 'tr')).not.toBe(preview(w, a, 'en'))
  })

  it('store/forgeRules.ts has no fixed language left', () => {
    expect(read('src/store/forgeRules.ts')).not.toMatch(/'en'/)
  })
})

describe('A1 · the anvil words every Server blocker code from the catalog', () => {
  it('TRIAL · MAX · MASTER_* · LEGEND_LOST have their own line, not "refused CODE"', () => {
    const src = read('src/screens/forge/Anvil.tsx')
    for (const code of ['TRIAL', 'MAX', 'MASTER_MISSING', 'MASTER_LEVEL', 'MASTER_TIER', 'LEGEND_LOST']) expect(src, code).toMatch(new RegExp(`'${code}'`))
  })

  it('a refusal that carries the Server’s own words is read in the page language, and only for its own code', () => {
    const r = { ok: false as const, reason: 'refused' as never, code: 'MASTER_LEVEL', details: { blocker: 'MASTER_LEVEL', en: 'Your Master is at level 7.', tr: 'Master’ın seviyesi 7.' } }
    expect(serverWords(r, 'tr')).toBe('Master’ın seviyesi 7.')
    expect(serverWords(r, 'en')).toBe('Your Master is at level 7.')
    expect(serverWords({ ...r, code: 'MASTER_TIER' }, 'tr')).toBeNull()
    expect(serverWords({ ...r, details: { blocker: 'MASTER_LEVEL', en: 'x' } }, 'tr')).toBeNull()
  })
})

describe('C1 · the cutoff record: Server English kept apart, every lane label from the catalog', () => {
  it('each lane the record builds has kesimKayit:kulvar.<id> in EN and TR (fx:cutoff.lane.<id> until Blok 112)', () => {
    const src = read('src/store/cutoff.ts')
    const lanes = new Set([...src.matchAll(/lane(?:: |\()'([a-zA-Z]+)'/g)].map((m) => m[1]!))
    expect(lanes.size).toBeGreaterThanOrEqual(13)
    for (const id of lanes) for (const lang of LANGS) expect(resources[lang].kesimKayit?.[`kulvar.${id}`], `${lang} ${id}`).toBeTruthy()
  })

  it("the only 'en' in cutoff.ts is the record's English summary, as the Server stores it (Blok 105; copy closed Blok 112)", () => {
    const src = read('src/store/cutoff.ts')
    const lines = src.split('\n').filter((l) => /'en'/.test(l))
    expect(lines.every((l) => /const parts = /.test(l)), lines.join('\n')).toBe(true)
  })
})

describe('T1 · Transparency, a weak day in the history (KARAR 80)', () => {
  it('EN and TR say the USDC shortfall once and the KEYS left as their own number', () => {
    for (const lang of LANGS) {
      const s = resources[lang].transparency!['history.short']!
      expect(s.match(/\{\{short\}\}/g)?.length, lang).toBe(1)
      expect(s, lang).toMatch(/\{\{left\}\}/)
    }
  })

  it('the screen passes left through fmtKeysNumber', () => {
    expect(read('src/screens/Transparency.tsx')).toMatch(/t\('history\.short', \{[^}]*left: fmtKeysNumber\(/)
  })
})
