// Web Blok 112 (w-boards-104), part 3: what each keyboard tier looks like, in the player's language.
// The seven tier lines and the Satoshi's Keyboard line ("Faded plastic, no light." …) were English literals in
// components/keyboard/tierPalette.ts › describe, drawn on four surfaces: the Forge ladder, the Inventory card subtitle,
// the trial-unlock ceremony and the keyboard art's accessible name. On a TR page they stayed English.
//   T1 the lines live in the catalog (`forge:tier.look.<tier>`, `forge:tier.look.legend`); EN is the old text to the
//      byte (nothing lost); tierPalette keeps colours and light only
//   T2 TR follows the language gate (KARAR 23: the writer does not approve): every new key is pending, its Turkish
//      waits in karne/web/tr-taslak/forge.json for an independent review; until then the TR page falls back to EN
//   T3 the four surfaces draw the line through one function; the art's accessible name stays English with the SVG's
//      own lang="en" (a US-layout keyboard), from the same catalog line
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

afterAll(() => void i18n.changeLanguage('en'))

// The English the web shipped (674208f tierPalette.ts), kept word for word.
const EN: Record<string, string> = {
  standard: 'Faded plastic, no light.',
  paragon: 'A metal edge and a faint amber glow between the keys.',
  ancient: 'Worn dark metal with a steady light.',
  legendary: 'Lines of code engraved in the metal; the light reads out of the lines.',
  'ancient-legendary': 'The same lines set into dark metal, with steady, strong light from the grooves.',
  primal: 'Light pulsing like a heartbeat through the cracks.',
  pal: 'It can barely hold what is inside; embers leak from every seam.',
  legend: 'Whole again: gold light under every key, and a slow beam crossing the case.',
}

describe('T1 · the tier lines are catalog lines', () => {
  it('EN forge:tier.look.<id> is the shipped English, for all seven tiers and the legend', () => {
    for (const [id, en] of Object.entries(EN)) expect(resources.en.forge?.[`tier.look.${id}`], id).toBe(en)
  })

  it('tierPalette holds no sentence any more (no describe field, no English line)', () => {
    const src = read('src/components/keyboard/tierPalette.ts')
    expect(src).not.toMatch(/describe/)
    for (const en of Object.values(EN)) expect(src, en).not.toContain(en)
  })
})

describe('T2 · TR waits for review (KARAR 23)', () => {
  const pending = JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
  const draft = JSON.parse(read('karne/web/tr-taslak/forge.json')) as Record<string, { en: string; tr: string }>

  it('every new key is pending and has no TR line in the bundle', () => {
    for (const id of Object.keys(EN)) {
      expect(pending.forge, id).toContain(`tier.look.${id}`)
      expect(resources.tr.forge?.[`tier.look.${id}`], id).toBeUndefined()
    }
  })

  it('the Turkish draft waits in tr-taslak with the same English beside it', () => {
    for (const [id, en] of Object.entries(EN)) {
      const d = draft[`tier.look.${id}`]
      expect(d?.en, id).toBe(en)
      expect(d?.tr?.trim(), id).toBeTruthy()
      expect(d?.tr, id).not.toBe(en)
    }
    // The Server's approved info line already says Standard's look in Turkish (info-tr bar: "solmuş plastik, ışık yok").
    expect(draft['tier.look.standard']?.tr).toBe('Solmuş plastik, ışık yok.')
  })
})

describe('T3 · one function, four surfaces', () => {
  const load = () => import('../src/components/keyboard/tierPalette')

  it.each(['en', 'tr'] as const)('%s: tierLookLine reads the catalog (TR falls back to EN while pending)', async (lang) => {
    const { tierLookLine } = await load()
    await i18n.changeLanguage(lang)
    for (const [id, en] of Object.entries(EN)) expect(tierLookLine(id as never), id).toBe(i18n.t(`forge:tier.look.${id}`) || en)
    expect(tierLookLine('primal')).toBe(EN.primal) // pending: the TR page shows the EN line, never a key
  })

  it('an approved Turkish line reaches the surfaces without code', async () => {
    const { tierLookLine } = await load()
    i18n.addResource('tr', 'forge', 'tier.look.paragon', 'TEST-TR')
    await i18n.changeLanguage('tr')
    expect(tierLookLine('paragon')).toBe('TEST-TR')
    delete (i18n.getResourceBundle('tr', 'forge') as Record<string, string>)['tier.look.paragon']
    expect(tierLookLine('paragon')).toBe(EN.paragon)
  })

  it('Forge ladder, Inventory, the trial ceremony and the art draw it through tierLookLine', () => {
    for (const f of ['src/screens/forge/TierLadder.tsx', 'src/screens/Inventory.tsx', 'src/components/fx/TrialUnlockCinematic.tsx', 'src/components/keyboard/KeyboardArt.tsx']) {
      const src = read(f)
      expect(src, f).toContain('tierLookLine(')
      expect(src, f).not.toMatch(/\.describe\b/)
    }
  })

  it('the art’s accessible name is English with its lang="en", from the catalog line', async () => {
    const src = read('src/components/keyboard/KeyboardArt.tsx')
    expect(src).toMatch(/lang="en"/)
    expect(src).toMatch(/tierLookLine\([^)]*'en'\)/)
  })
})
