// Web Blok 452 (w-en-marka-452) · KARAR 22 (a)(c) + KARAR 90 + plan §0.3 Fun/Ranked — what the EN catalogs still
// said that the TR side and the Server no longer say.
//   M1 Metaplex is a third-party brand on the product surface (three mint toasts). The brand pattern holds it, and
//      the EN line names the role the way its sibling already does (`inventory:toast.scrollMinted` "… minted as a Core
//      NFT"); TR already reads «Zincirde basıldı / basılı eşya» and is untouched.
//   M2 Jupiter: the two info tradeoff lines are the licence sentence (KARAR 22 c "Jupiter feragati — hukuki metin";
//      KARAR 90 «lisans (`dengeler`) satırları bu kararın dışında»): they stay, kept as `legal`, and each still says
//      licence/approval. The token card's "Jupiter verified" was kept as `dataSource`, but KARAR 90 grants that only to
//      a source the build really reads, and the card reads nothing (TokenCard `tokenFacts` → null, OFFLINE): the label
//      goes to the role name (Server vote sheet "verified on the swap router's token list"), and its keep goes too.
//   B1 The battery is named by the mode (plan §0.3: the mode is Fun/Ranked; KARAR C pill FUN | RANKED). TR and the
//      Server (`ajan.json` "A Fun battery … a Ranked battery") say so; six EN lines said "Play"/"Craft". Same role,
//      every place (the rule): EN Fun/Ranked, TR untouched.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NAMESPACES, resources } from '../src/i18n'
import { BRAND_PATTERN, KEEP } from '../src/i18n/surface'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SERVER_REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const en = resources.en
const tr = resources.tr

const all = (lang: 'en' | 'tr') => NAMESPACES.flatMap((ns) => Object.entries(resources[lang][ns] ?? {}).map(([k, v]) => [`${ns}:${k}`, v] as const))

describe('M1 Metaplex', () => {
  it('the brand pattern holds the name', () => {
    expect(BRAND_PATTERN.test('Minted as a Metaplex Core NFT')).toBe(true)
  })
  it('no catalog line, EN or TR, names it', () => {
    for (const lang of ['en', 'tr'] as const) expect(all(lang).filter(([, v]) => /metaplex/i.test(v))).toEqual([])
  })
  it('the three mint toasts say the role, as their sibling does', () => {
    expect(en.inventory!['toast.scrollMinted']).toBe('{{name}} minted as a Core NFT')
    expect(en.fx!['transform.minted']).toBe('Minted as a Core NFT · {{mint}} · {{h2o}} H2O')
    expect(en.inventory!['toast.cosmeticMinted']).toBe('Minted as a Core NFT')
    expect(en.lfk!['toast.minted']).toBe('Minted as a Core NFT')
    expect(tr.fx!['transform.minted']).toBe('Zincirde basıldı · {{mint}} · {{h2o}} H2O')
    expect(tr.lfk!['toast.minted']).toBe('Zincirde basılı eşya olarak basıldı')
  })
})

describe('M2 Jupiter', () => {
  it('the licence sentences stay, kept as legal, and still say licence / approval', () => {
    for (const id of ['info:arcade.page.tradeoffs.2', 'info:launch.page.tradeoffs.1']) {
      expect(KEEP.en[id]?.why, id).toBe('legal')
      expect(KEEP.tr[id]?.why, id).toBe('legal')
    }
    expect(en.info!['arcade.page.tradeoffs.2']).toMatch(/license/)
    expect(en.info!['launch.page.tradeoffs.1']).toMatch(/license items 3\.2 and 3\.3/)
    expect(tr.info!['arcade.page.tradeoffs.2']).toMatch(/lisans/)
    expect(tr.info!['launch.page.tradeoffs.1']).toMatch(/lisans maddeleri 3\.2 ve 3\.3/)
  })
  it('the token card, which reads no Jupiter, names no Jupiter and keeps no exception for it', () => {
    expect(en.terminalScreen!['token.verified']).toBe('Swap-router verified')
    expect(KEEP.en['terminalScreen:token.verified']).toBeUndefined()
    expect(KEEP.tr['terminalScreen:token.verified']).toBeUndefined()
  })
  it('every kept Jupiter phrase is a licence line (no dataSource keep left for a source the build does not read)', () => {
    for (const lang of ['en', 'tr'] as const) {
      for (const [id, k] of Object.entries(KEEP[lang])) if (k.allow.some((p) => /Jupiter/.test(p))) expect(k.why, `${lang} ${id}`).toBe('legal')
    }
  })
})

describe('B1 the battery is named by the mode', () => {
  const PAIRS: Array<[string, string, string]> = [
    ['agent', 'count.playBattery', '{{n}} Fun battery'],
    ['agent', 'count.playBatteries', '{{n}} Fun batteries'],
    ['liveAccount', 'gold.playBattery', 'Fun battery'],
    ['liveAccount', 'gold.craftBattery', 'Ranked battery'],
    ['liveAccount', 'sol.craftFee', 'Ranked battery fee'],
    ['liveTerminal', 'battery.play', 'Fun battery'],
    ['liveTerminal', 'battery.craft', 'Ranked battery'],
  ]
  it.each(PAIRS)('%s:%s EN = %p, the same mode word as TR', (ns, key, want) => {
    expect(en[ns]![key]).toBe(want)
    const mode = want.includes('Fun') ? 'Fun' : 'Ranked'
    expect(tr[ns]![key]).toContain(`${mode} batarya`)
  })
  it('no EN line says Play / Craft battery', () => {
    expect(all('en').filter(([, v]) => /\b(Play|Craft) batter(y|ies)\b/i.test(v))).toEqual([])
  })
  const serverAjan = (() => {
    try {
      return execFileSync('git', ['-C', SERVER, 'show', `${SERVER_REF}:src/content/sk/i18n/en/ajan.json`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    } catch {
      return null
    }
  })()
  it.skipIf(serverAjan === null)(`the Server says the same (${SERVER_REF} ajan.json)`, () => {
    expect(serverAjan).toMatch(/A Fun battery costs 1 gold per 1x of leverage; a Ranked battery adds 1 H2O per 1x\./)
    expect(serverAjan).not.toMatch(/\b(Play|Craft) battery\b/)
  })
})
