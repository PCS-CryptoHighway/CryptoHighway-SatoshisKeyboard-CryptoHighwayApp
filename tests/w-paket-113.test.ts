// Web Blok 119 (w-paket-113): the Server Blok 113 mirror (sk-tr-paket-forge b59befa4) and the copies Blok 116 saw.
//   P1 the `paket` group is Server b59befa4 byte for byte; the Y4 open exception (Blok 107, `paket:blurb.cosmetic`)
//      is gone because the Server line now says "tuş kapakları" (KARAR 77 b, 81)
//   P2 Packs draws a pack's name from `paket:ad.<id>` and an odds row from `paket:oran.<pack>.<row>` (KARAR 82); the
//      DTO's English `name`/`label` stay code names, never drawn
//   P3 the crate header is the catalog name in the capitals of its own language ("KOZMETİK PAKETİ"), and no
//      translated text on a screen goes through the language-blind `toUpperCase()` (the receivers that may are listed)
//   F1 the forge's NO_* refusal has one home, the Server (KARAR 83): the preview's `blockerText`, else the Server
//      catalog `ors:engel.*` by the iOS table (SKOrsEngelMetni); the web's `forge:strike.refused.NO_*` copy is gone and
//      `ors` is a verbatim Server copy
//   F2 the forge refusals the web still words itself are engel.rules › engelMetni byte for byte, in both languages
//   L1 Legend's reason is `GET /sk/legend` › `claim.reasonText` in the page language (KARAR 84); the web copy
//      (`legend:claim.block.*`, `claim.noKeys/noKeyboards`) is gone, and every web line naming the handoff price says
//      the KEYS with four places (0.2100 KEYS, never the old 0.21)
//   A1 one role, one key in the Arcade round (Blok 116 c): First Strike's round and the Arcade desk share the pool
//      side lines, the pick line (Server `arcade:sec` + the web's keys hint) and the entry toasts; the funds toast is
//      the Server's `events:hata.bakiye`. `strike:board.you` stays (same words as the Server's `m3:piyasa.board.sen`,
//      which the web does not copy; Blok 131: that is the Manipulation board's row — the First Strike role is iOS
//      `uyanis.tablo.sen`, w-tr-taslak B1): measured and written
//   K1 the streak flame over the Escape key sits wholly above the key, centred on it, on one line
//   Q1 (Server Blok 118, sk-tr-tek-cumle a527bcc7) `events:soru` TR reads the hour before the price; the web `events`
//      copy is that commit's, and every place that names a crypto event's question (card, open position, resolved row)
//      draws the Server sentence with the line as a price (iOS SKSayi.fiyat): EN "Bitcoin above $81,750.00 at 23:00 UTC?",
//      TR "Bitcoin, 23:00 UTC'de $81.750,00 üstünde mi?"
//
// The Server is read from git only (SK_SERVER_DIR, default ../Server; ref pinned to b59befa4). No Server = not measured
// (skipped), never green.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fmtKeys } from '@ch/sk-core/core/format'
import { i18n, resources } from '../src/i18n'
import { upper } from '../src/i18n/caps'
import { parseLegend } from '../src/api/topluluk'
import { cryptoMarket, type EventMarket } from '@ch/sk-core/rules/events'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = 'b59befa4'
const SONRA_481: Record<string, string> = {
  alt: 'Açık oranlar, doğrulanabilir atışlar, açılışta %85 geri.',
  defterBos: "Açılışların atışı ve nonce'uyla burada görünür.",
  defterBosKapi: 'Atışlar nasıl doğrulanır ›',
  // Server Onay 287 (7a, 4d2b6aaf): the TR store bundles heading names the page «Mağaza» (eski «Store paketleri»).
  magaza: 'Mağaza paketleri',
  // Server #399 (b58e35ad, Onay 231, KARAR 167): the closed-root words drop «sunucu» and take «şu an».
  bos: 'Şu an paket yok.',
  'hata.kapali': 'Paketler şu an kapalı.',
}
// Server #399 (b58e35ad, Onay 231, KARAR 167): the same two rows in English.
const SONRA_399_EN: Record<string, string> = { bos: 'No packs right now.', 'hata.kapali': 'Packs are closed right now.' }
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
const pending = () => JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
const srcFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? srcFiles(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : [],
  )

type Engel = { kod: string; seviye?: number; kademe?: string; gold?: number; usd?: number; keys?: number; haveKeys?: number; keysEarnable?: boolean }
const ENGEL_REF = '6f7d7cb9'
let engelMetni: (e: Engel) => { en: string; tr: string } = () => ({ en: '', tr: '' })
let tmp = ''
beforeAll(async () => {
  if (!PRESENT) return
  tmp = mkdtempSync(join(tmpdir(), 'w-paket-113-'))
  // engelMetni follows the mirror: Server 128 (8ec9b5c8, web Blok 134) — TRIAL / LEGEND_LOST say "klavye" (KARAR 57 d);
  // Server 136 (9a2ed6a2, web Blok 141) carries the same rules file; Server 146 (6e300d8a, web Blok 169): MASTER_TIER TR
  // "<Kademe> klavye" (SOR-2), TRIAL / LEGEND_LOST EN "can't" (Not-3); Server 216 (6f7d7cb9, web Blok 252): KARAR 91
  // straight apostrophe in MATERIAL_NOT_IDENTICAL EN and MASTER_LEVEL TR.
  const tar = execFileSync('git', ['-C', SERVER, 'archive', ENGEL_REF, 'src/features'], { maxBuffer: 1 << 30 })
  execFileSync('tar', ['-x', '-C', tmp], { input: tar })
  engelMetni = ((await import(join(tmp, 'src/features/sk-forge/engel.rules.ts'))) as { engelMetni: typeof engelMetni }).engelMetni
}, 60_000)
afterAll(() => {
  if (tmp) rmSync(tmp, { recursive: true, force: true })
  void i18n.changeLanguage('en')
})

// ── P · packs ─────────────────────────────────────────────────────────────────────────────────────────────────────

describe.skipIf(!PRESENT)(`P1 · the paket group is Server Blok 113 (${SHA})`, () => {
  it('src/i18n/{en,tr}/paket.json are the Server files verbatim (keys, values, order)', () => {
    // Server Blok 481 (fa9206fc; TR read 120 Y-1) moved three TR rows to «atış»: they are the later Server's, named here
    // (w-info-101 P1 checks the whole group against source.json's commit); every other row is still b59befa4's.
    const later: Record<string, Record<string, string>> = { en: SONRA_399_EN, tr: SONRA_481 }
    for (const lang of LANGS)
      expect(Object.entries(resources[lang].paket ?? {}), lang).toEqual(Object.entries(serverGroup(lang, 'paket')).map(([k, v]) => [k, later[lang]?.[k] ?? v]))
  })

  it('the Cosmetic Pack line says tuş kapakları, and the Y4 open exception is gone', () => {
    expect(resources.tr.paket?.['blurb.cosmetic']).toMatch(/^Tuş kapakları/)
    expect(read('tests/w-tr-yatirilan.test.ts')).not.toMatch(/SERVER_COPY_OPEN/)
  })
})

describe('P2 · a pack’s name and odds rows come from the catalog (KARAR 82)', () => {
  const src = read('src/screens/Packs.tsx')

  it('the card title draws paket:ad.<id>, the odds row paket:oran.<pack>.<row>; the DTO English is not drawn', () => {
    expect(src).toMatch(/packName\(pack\.id\)/)
    expect(src).toMatch(/oddsLabel\(pack\.id, row\.id\)/)
    expect(src).not.toMatch(/\{pack\.name\}|\{row\.label\}|pack\?\.name|pack\.name \?\?/)
  })

  it('every pack and odds row the Server sells has its key in EN and TR, TR not the English except the Scroll names', () => {
    for (const id of ['scroll', 'cosmetic']) {
      expect(resources.en.paket?.[`ad.${id}`], id).toBeTruthy()
      expect(resources.tr.paket?.[`ad.${id}`], id).toBeTruthy()
      expect(resources.tr.paket?.[`ad.${id}`], id).not.toBe(resources.en.paket?.[`ad.${id}`])
    }
    const rows = Object.keys(resources.en.paket ?? {}).filter((k) => k.startsWith('oran.'))
    expect(rows.length).toBe(9)
    for (const k of rows) expect(resources.tr.paket?.[k], k).toBeTruthy()
  })
})

describe('P3 · capitals by the text’s own language', () => {
  it('the crate header reads the catalog name through upper(): KOZMETİK PAKETİ in TR, COSMETIC PACK in EN', () => {
    const src = read('src/screens/Packs.tsx')
    expect(src).not.toMatch(/\.toUpperCase\(\)/)
    expect(src).toMatch(/upper\(packName\(/)
    expect(upper(resources.tr.paket!['ad.cosmetic']!, 'tr')).toBe('KOZMETİK PAKETİ')
    expect(upper(resources.en.paket!['ad.cosmetic']!, 'en')).toBe('COSMETIC PACK')
  })

  // Every language-blind `toUpperCase()` on a screen, by what it upper-cases. Each one is English by nature: a side or
  // ticker code, a market, tier, league or item name (game data, drawn in English on every page), or a key code.
  // A translated text is not on this list: it goes through `upper()` (src/i18n/caps.ts).
  const ENGLISH_BY_NATURE = new Set([
    'r.topic', 'p.topic', 'e.side', 'side', 'p.side', 'held.side', 'c.side', 'tr.side', 'trade.side', 'batteryFor', 'c.then',
    'inst.name', 'market.name', 'm.name', 'leagueOf(elo).name', 'active.name', 'it.activeName', 'tierName(item.tier)', 'tierName(tier)',
    '(m?.name ?? duel.market)', '(m?.name ?? royale.market)', 'e.key', 'e.target.value', 'names', 'ticker.trim()',
  ])
  it('no other text goes through toUpperCase() (receivers measured 10-09)', () => {
    // The receiver: walk back from `.toUpperCase()` over names, dots, `?.` and balanced brackets.
    const receiver = (text: string, end: number) => {
      let i = end
      while (i > 0) {
        const c = text[i - 1]!
        if (c === ')' || c === ']') {
          const open = c === ')' ? '(' : '['
          let depth = 0
          do {
            i -= 1
            if (text[i] === c) depth += 1
            else if (text[i] === open) depth -= 1
          } while (i > 0 && depth > 0)
        } else if (/[\w.?$]/.test(c)) i -= 1
        else break
      }
      return text.slice(i, end)
    }
    const found: string[] = []
    for (const f of srcFiles('src')) {
      if (f.includes('/src/i18n/')) continue
      const text = readFileSync(f, 'utf8')
      for (const m of text.matchAll(/\.toUpperCase\(\)/g)) {
        const recv = receiver(text, m.index)
        if (!ENGLISH_BY_NATURE.has(recv)) found.push(`${f}: ${recv}`)
      }
    }
    expect(found).toEqual([])
  })
})

// ── F · forge refusals ────────────────────────────────────────────────────────────────────────────────────────────

const NO_CODES = ['NO_GOLD', 'NO_FUNDS', 'NO_COPY_SCROLL', 'NO_BOOST_SCROLL', 'NO_KEYS'] as const
// The iOS table (SKOrsServisi.swift › SKOrsEngelMetni.anahtar), the same keys on the web.
const IOS_TABLE: Record<string, string> = {
  MASTER_MISSING: 'engel.masteryok', MASTER_LEVEL: 'engel.masterseviye', MASTER_TIER: 'engel.masterkademe', KEYS_REQUIRED: 'engel.standardbitti',
  MATERIAL_REQUIRED: 'engel.malzeme', NO_COPY_SCROLL: 'engel.copyyok', NO_BOOST_SCROLL: 'engel.boostyok', NO_GOLD: 'engel.goldyok',
  NO_FUNDS: 'hata.yetersiz', KEYBOARD_NOT_FOUND: 'engel.esyayok', LEGEND_LOST: 'engel.kayip', TRIAL: 'engel.trial', MAX: 'engel.tepe',
}

describe.skipIf(!PRESENT)('F1 · the NO_* refusal is the Server’s (KARAR 83)', () => {
  it('the web forge catalog keeps no strike.refused.NO_* line, in either language or in pending', () => {
    for (const code of NO_CODES) {
      for (const lang of LANGS) expect(resources[lang].forge?.[`strike.refused.${code}`], `${lang} ${code}`).toBeUndefined()
      expect(pending().forge ?? [], code).not.toContain(`strike.refused.${code}`)
    }
  })

  it('`ors` is a Server copy: info-tr-al copies it, the parity test checks it, the files are the Server’s', () => {
    expect(/const UI_COPIES = \[([^\]]*)\]/.exec(read('scripts/info-tr-al.ts'))?.[1]).toContain(`'ors'`)
    expect(/const SERVER_GROUPS = \[([^\]]*)\]/.exec(read('tests/i18n-parite.test.ts'))?.[1]).toContain(`'ors'`)
    // The copy follows the mirror: Server 128 (8ec9b5c8, web Blok 134) rewrote 9 TR lines (item "klavye", KARAR 57 d);
    // Server 136 (9a2ed6a2, web Blok 141) carries them unchanged; Server 146 (6e300d8a, web Blok 169) TR secici.trial "edilemez"; Server 166 (b8bba9fa, web Blok 176) the _one/_other plurals;
    // Server 374 (a79230ba, web Blok 386) TR defter.bos «oranı» (KARAR 59 e). Read at the mirrored commit (source.json).
    const mirror = JSON.parse(read('src/content/info/source.json')).server.commit as string
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', 'b8bba9fa', mirror])).not.toThrow()
    const at128 = (lang: string) => JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${mirror}:src/content/sk/i18n/${lang}/ors.json`], { encoding: 'utf8' })) as Record<string, string>
    for (const lang of LANGS) expect(Object.entries(resources[lang].ors ?? {}), lang).toEqual(Object.entries(at128(lang)))
    // Same keys as 113's, a plural pair (Server 166 `_one/_other`) counting as its bare key.
    expect([...new Set(Object.keys(at128('en')).map((k) => k.replace(/_(one|other)$/, '')))].sort()).toEqual(Object.keys(serverGroup('en', 'ors')).sort())
  })

  it('the code → key table is the iOS one, and every NO_* code has a line in both languages', async () => {
    const { orsEngelKey } = await import('../src/screens/forge/orsEngel')
    for (const [code, key] of Object.entries(IOS_TABLE)) expect(orsEngelKey(code), code).toBe(`ors:${key}`)
    expect(orsEngelKey('SOMETHING_NEW')).toBe('ors:engel.genel')
    expect(orsEngelKey('NO_KEYS')).toBe('ors:engel.genel')
    for (const code of NO_CODES) for (const lang of LANGS) expect(String(i18n.t(orsEngelKey(code), { lng: lang })), `${lang} ${code}`).not.toMatch(/^ors:/)
  })

  it('a refused strike: the preview’s Server sentence when the code is the preview’s, else the Server catalog', async () => {
    const { strikeRefusal } = await import('../src/screens/forge/Anvil')
    const refused = (code: string) => ({ ok: false as const, reason: 'refused' as never, code })
    const nogold = engelMetni({ kod: 'NO_GOLD', gold: 1500 })
    const pre = { blocker: 'NO_GOLD', blockerText: nogold } as never
    for (const lang of LANGS) {
      expect(strikeRefusal(refused('NO_GOLD'), pre, lang)).toBe(nogold[lang])
      expect(strikeRefusal(refused('NO_COPY_SCROLL'), null, lang)).toBe(engelMetni({ kod: 'NO_COPY_SCROLL' })[lang])
      expect(strikeRefusal(refused('NO_BOOST_SCROLL'), null, lang)).toBe(engelMetni({ kod: 'NO_BOOST_SCROLL' })[lang])
      expect(strikeRefusal(refused('NO_GOLD'), null, lang)).toBe(serverGroup(lang, 'ors')['engel.goldyok'])
      expect(strikeRefusal(refused('NO_FUNDS'), null, lang)).toBe(serverGroup(lang, 'ors')['hata.yetersiz'])
      expect(strikeRefusal(refused('NO_KEYS'), null, lang)).toBe(serverGroup(lang, 'ors')['engel.genel'])
    }
    expect(read('src/screens/forge/Anvil.tsx')).not.toMatch(/strike\.refused\.\$\{r\.code\}`\)[^\n]*NO_/)
  })

  it('a preview without the Server sentence names the code from the catalog, never the bare code', async () => {
    const { blockerLine } = await import('../src/screens/forge/Recipe')
    for (const lang of LANGS) {
      expect(blockerLine({ blocker: 'NO_GOLD', blockerText: null } as never, lang)).toBe(serverGroup(lang, 'ors')['engel.goldyok'])
      expect(blockerLine({ blocker: null, blockerText: null } as never, lang)).toBeNull()
    }
  })

  it('the local preview (store/forgeRules.ts) words NO_* from the same Server catalog', () => {
    const src = read('src/store/forgeRules.ts')
    expect(src).not.toMatch(/strike\.refused\.NO_/)
    expect(src).toMatch(/orsEngelKey\(/)
  })
})

// Web Blok 141 (Blok 140 SOR-2, KARAR 57 d) had a narrow exception here: the web's TR MASTER_TIER said "<Tier> klavye"
// one step before the Server. Web Blok 169: the pin moved to Server 146 (6e300d8a, its SOR-2 slice ce06611b), the
// exception turned red as written and is gone — every refusal is engelMetni byte for byte again.

// Web Blok 330 (KARAR 91) had a named exception here: the pinned Server's engel.rules.ts still wrote the curly ’, so F2
// compared with the apostrophe made straight and a "debt" check named it. Web birlesim 1022: w-kesme-252 moved the pin to
// Server 216 (6f7d7cb9), whose engel.rules says ', the debt check turned red as written and is gone with `straight` —
// every refusal is engelMetni byte for byte again.
describe.skipIf(!PRESENT)('F2 · the refusals the web still words are engelMetni byte for byte', () => {
  const CASES: Array<[string, Engel, Record<string, unknown>]> = [
    ['TRIAL', { kod: 'TRIAL' }, {}],
    ['MAX', { kod: 'MAX' }, {}],
    ['MASTER_MISSING', { kod: 'MASTER_MISSING' }, {}],
    ['LEGEND_LOST', { kod: 'LEGEND_LOST' }, {}],
    ['MATERIAL_REQUIRED', { kod: 'MATERIAL_REQUIRED' }, {}],
    ['MATERIAL_NOT_IDENTICAL', { kod: 'MATERIAL_NOT_IDENTICAL' }, {}],
    ['MATERIAL_IN_USE', { kod: 'MATERIAL_IN_USE' }, {}],
    ['MASTER_LEVEL', { kod: 'MASTER_LEVEL', seviye: 7 }, { level: 7 }],
    ['MASTER_TIER', { kod: 'MASTER_TIER', kademe: 'paragon' }, { tier: 'Paragon' }],
  ]
  for (const lang of LANGS)
    for (const [code, e, params] of CASES)
      it(`${lang} · ${code}`, () => expect(String(i18n.t(`forge:strike.refused.${code}`, { lng: lang, ...params }))).toBe(engelMetni(e)[lang]))
})

// ── L · Legend ────────────────────────────────────────────────────────────────────────────────────────────────────

const legendBody = (claim: Record<string, unknown>) => ({
  keeper: null,
  price: { keyUnits: 21_000_000, keys: 0.21 },
  shield: { maxKeyUnits: 1 },
  nextCutoffAt: '2026-10-10T00:00:00.000Z',
  record: [],
  claim: { requirements: { pal: false, keys: false, shieldDown: true, wallet: true }, block: 'NO_KEYS', canClaim: false, haveKeyUnits: 0, needKeyUnits: 21_000_000, ...claim },
  sources: { keys: true, keyboards: true },
})

describe('L1 · the Legend reason is the Server’s claim.reasonText (KARAR 84)', () => {
  it('parseLegend keeps reasonText {en, tr}; an older Server without it gives its English reason', () => {
    const text = { en: 'Not enough KEYS: the handoff costs 21,000,000 key (0.2100 KEYS).', tr: 'KEYS yetmiyor: devir 21.000.000 key (0,2100 KEYS) tutar.' }
    expect(parseLegend(legendBody({ reason: text.en, reasonText: text }))?.claim.reasonText).toEqual(text)
    expect(parseLegend(legendBody({ reason: text.en }))?.claim.reasonText).toEqual({ en: text.en, tr: text.en })
    expect(parseLegend(legendBody({ block: null, canClaim: true, reason: null, reasonText: null }))?.claim.reasonText).toBeNull()
    expect(parseLegend(legendBody({ reasonText: { en: 'x' } }))).toBeNull()
  })

  it('the screen draws reasonText in the page language; the web copy of the reasons is gone', async () => {
    const { reasonLine } = await import('../src/screens/Legend')
    const legend = parseLegend(legendBody({ reasonText: { en: 'You already hold it.', tr: 'Zaten senin elinde.' } }))!
    expect(reasonLine(legend, 'tr')).toBe('Zaten senin elinde.')
    expect(reasonLine(legend, 'en')).toBe('You already hold it.')
    expect(reasonLine(parseLegend(legendBody({ block: null, canClaim: true, reasonText: null }))!, 'tr')).toBeNull()
    const src = read('src/screens/Legend.tsx')
    expect(src).toMatch(/claim\.reasonText/)
    expect(src).not.toMatch(/claim\.noKeys|claim\.noKeyboards|`claim\.block\.\$\{/)
    for (const lang of LANGS) {
      for (const k of ['claim.noKeys', 'claim.noKeyboards', 'claim.block.ALREADY_KEEPER', 'claim.block.WALLET_REQUIRED', 'claim.block.KEEPER_PROTECTED', 'claim.block.NOT_PAL_OWNER', 'claim.block.NO_KEYS'])
        expect(resources[lang].legend?.[k], `${lang} legend:${k}`).toBeUndefined()
    }
  })

  it('every web line naming the handoff price says it with four KEYS places', () => {
    const lines = LANGS.flatMap((lang) => Object.entries(resources[lang]).filter(([ns]) => ns !== 'info').flatMap(([ns, c]) => Object.entries(c).map(([k, v]) => ({ lang, at: `${lang} ${ns}:${k}`, v }))))
    // "21,000,000 key" alone is the key count; where the KEYS it makes is said beside it, that is the role.
    const price = lines.filter((l) => /21[.,]000[.,]000 key \(/.test(l.v))
    expect(price.length).toBeGreaterThanOrEqual(5)
    for (const l of price) expect(l.v, l.at).toContain(`(${fmtKeys(21_000_000, l.lang)})`)
    for (const l of lines) expect(l.v, l.at).not.toMatch(/\b\d+[.,]\d{1,3} KEYS\)/)
  })
})

// ── A · one key per role in the Arcade round ──────────────────────────────────────────────────────────────────────

describe('A1 · First Strike’s round and the Arcade desk share their lines (Blok 116 c)', () => {
  // Since W-5 (Blok 467) the Arcade's refusal toasts are the store's refusalLine (store/sunucu/arcade.ts); since 467f
  // the onboarding beat's too (arcadeFlow.ts → refusalLine).
  const STAGE = read('src/screens/onboarding/ArcadeStage.tsx') + read('src/store/sunucu/arcade.ts')
  const ARCADE = read('src/screens/Arcade.tsx') + read('src/store/sunucu/arcade.ts')

  it('the strike copies are gone (EN, TR, pending)', () => {
    for (const k of ['arcade.pick', 'arcade.toast.already', 'arcade.toast.noFunds', 'arcade.toast.noGold', 'arcade.pool.up', 'arcade.pool.down']) {
      for (const lang of LANGS) expect(resources[lang].strike?.[k], `${lang} strike:${k}`).toBeUndefined()
      expect(pending().strike ?? [], k).not.toContain(k)
    }
    for (const k of ['desk.pick', 'toast.noFunds']) for (const lang of LANGS) expect(resources[lang].arcadeScreen?.[k], `${lang} arcadeScreen:${k}`).toBeUndefined()
  })

  it('both surfaces draw the same keys', () => {
    for (const src of [STAGE, ARCADE]) {
      expect(src).toMatch(/arcadeScreen:desk\.poolUp|'desk\.poolUp'/)
      expect(src).toMatch(/arcadeScreen:desk\.poolDown|'desk\.poolDown'/)
      expect(src).toMatch(/'arcade:sec'/)
      expect(src).toMatch(/arcadeScreen:desk\.keysHint|'desk\.keysHint'/)
      expect(src).toMatch(/'arcadeScreen:toast\.alreadyIn'/)
      expect(src).toMatch(/'arcadeScreen:toast\.noGold'/)
      expect(src).toMatch(/'events:hata\.bakiye'/)
    }
  })

  it('the pick line is the Server sentence plus the keys hint; TR reads "↑ ve ↓ da" (aşağı → -da)', () => {
    expect(`${resources.en.arcade!.sec} ${resources.en.arcadeScreen!['desk.keysHint']}`).toBe('Pick a side before the lock. ↑ and ↓ work too.')
    expect(`${resources.tr.arcade!.sec} ${resources.tr.arcadeScreen!['desk.keysHint']}`).toBe('Kilitten önce bir taraf seç. ↑ ve ↓ da çalışır.')
  })

  it.skipIf(!PRESENT)('strike:board.you has the words of the Server m3 line (another role, Blok 131 B1), which the web does not copy', () => {
    const m3 = (lang: string) => serverGroup(lang, 'm3')['piyasa.board.sen']
    expect(/const UI_COPIES = \[([^\]]*)\]/.exec(read('scripts/info-tr-al.ts'))?.[1]).not.toContain(`'m3'`)
    for (const lang of LANGS) expect(resources[lang].strike?.['board.you'], lang).toBe(m3(lang))
  })
})

// ── K · the flame over Escape ─────────────────────────────────────────────────────────────────────────────────────

describe('K1 · the streak flame sits above the Escape key, on one line', () => {
  it('the box is centred on the key and ends where the key begins', async () => {
    const { flameAnchor } = await import('../src/screens/onboarding/flameAnchor')
    for (const key of [{ left: 12, top: 600, width: 24, height: 24 }, { left: 40, top: 500, width: 52, height: 48 }]) {
      const a = flameAnchor(key)
      expect(a.x).toBe(key.left + key.width / 2)
      expect(a.bottom).toBe(key.top)
    }
    const src = read('src/screens/onboarding/ArcadeStage.tsx')
    // The day line itself (another nowrap in the file is the side button's).
    expect(src).toMatch(/className="[^"]*\bwhitespace-nowrap\b[^"]*">\{t\('appbar:day'/)
    expect(src).toMatch(/flameAnchor\(/)
  })
})

// ── Q · the crypto event question (Server 118) ─────────────────────────────────────────────────────────────────────

const SHA118 = 'a527bcc7'
const PRESENT118 = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA118}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe.skipIf(!PRESENT118)(`Q1 · events:soru is the Server's question (${SHA118})`, () => {
  const group118 = (lang: string) => JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${SHA118}:src/content/sk/i18n/${lang}/events.json`], { encoding: 'utf8' })) as Record<string, string>

  it('the web events group is Server 118 byte for byte (TR: the hour before the price)', () => {
    // Web X73-W: the copy is the mirror's Server commit (source.json, info-tr-al), which holds 118; since Server Blok 166
    // its plural map splits events:acikSayisi into _one / _other (w-ayna-166 A2). Every other key is still the 118 byte.
    const mirror = (JSON.parse(readFileSync(join(ROOT, 'src/content/info/source.json'), 'utf8')) as { server: { commit: string } }).server.commit
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SHA118, mirror], { stdio: 'ignore' }), `mirror ${mirror.slice(0, 8)} holds ${SHA118}`).not.toThrow()
    const atMirror = (lang: string) => JSON.parse(execFileSync('git', ['-C', SERVER, 'show', `${mirror}:src/content/sk/i18n/${lang}/events.json`], { encoding: 'utf8' })) as Record<string, string>
    for (const lang of LANGS) {
      expect(Object.entries(resources[lang].events ?? {}), lang).toEqual(Object.entries(atMirror(lang)))
      const was = group118(lang)
      for (const [k, v] of Object.entries(was)) if (k !== 'acikSayisi') expect(resources[lang].events?.[k], `${lang} ${k}`).toBe(v)
      expect(resources[lang].events?.acikSayisi_other, lang).toBe(was.acikSayisi)
    }
    expect(resources.tr.events!.soru).toBe("{{p1}}, {{p3}} UTC'de {{p2}} üstünde mi?")
  })

  it('eventQuestion: the Server sentence with the line as a price; a market without a line keeps its title', async () => {
    const { eventQuestion } = await import('../src/screens/eventQuestion')
    const at = Date.UTC(2026, 9, 9, 21, 10)
    // Web Blok 200: a crypto line resolves at the Server day's end (00:00 UTC), not on the web's old hourly close.
    const btc = cryptoMarket('BTCUSDT', 81_700, at)
    expect(eventQuestion(btc, 'en')).toBe('Bitcoin above $81,750.00 at 00:00 UTC?')
    expect(eventQuestion(btc, 'tr')).toBe("Bitcoin, 00:00 UTC'de $81.750,00 üstünde mi?")
    const sol = cryptoMarket('SOLUSDT', 141.2, at, { openAt: at, lockAt: at + 3_600_000, resolvesAt: at + 2 * 3_600_000 + 50 * 60_000 })
    expect(eventQuestion(sol, 'en')).toBe('Solana above $142.00 at 00:00 UTC?')
    expect(eventQuestion(sol, 'tr')).toBe("Solana, 00:00 UTC'de $142,00 üstünde mi?")
    const other: EventMarket = { ...btc, line: null, title: 'Generated rate decision: rates held?' }
    expect(eventQuestion(other, 'tr')).toBe(other.title)
  })

  it('every place that names a crypto event draws eventQuestion, never the bare title', () => {
    const src = read('src/screens/Events.tsx')
    expect(src.match(/eventQuestion\(/g)?.length ?? 0).toBeGreaterThanOrEqual(3)
    expect(src).not.toMatch(/\{m\??\.title\b/)
    expect(read('tests/w-events-strike.test.ts')).not.toMatch(/not\.toContain\('events:soru'\)/)
  })
})
