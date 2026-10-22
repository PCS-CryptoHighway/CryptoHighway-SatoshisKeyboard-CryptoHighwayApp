// W-tr-lfk-odul (2026-10-08, Blok 85) part 1: no English line left on the Turkish LFK page (role rule: every page that
// draws the same LFK pieces — the item shelf, the focus session, the reflex run, Merge Fall and Royale's m4 lines,
// and the rarity word wherever an item or cosmetic shows it).
//   L1 the LFK families (`lfk`, `m4`) have no pending key: nothing falls back to English there.
//   L2 Turkish comes from the iOS / Server Turkish byte for byte where one exists (iOS `SKLfk.strings`, Server
//      `paket.json` + info-tr "varsayılan yuva"); lines with no iOS / Server twin are the reviewed `w-tr` drafts.
//   L3 item text (passive / secondary labels, power sentence, rarity) is read from the catalog, never from sk-core's
//      English tables: a Turkish page shows the Turkish line for every base, affix and rarity, also for the server's
//      items (whose `label` is English).
//   L4 no LFK-drawing file renders sk-core's English text tables directly.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { LFA_AFFIXES, LFA_BASES, type LfaAffixId, type LfaBaseId } from '@ch/sk-core/rules/lfa'
import { RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'
import { PENDING, resources, setLang } from '../src/i18n'
import { activeDescribe, affixLabel, passiveLabel, rarityLabel, serverPassiveText, serverSecondaryText } from '../src/screens/lfa/lfaText'
import { affixText, passiveText } from '../src/screens/lfa/LfaItems'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const IOS_REF = process.env.SK_IOS_REF ?? 'origin/sk'
const SERVER_REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const gitShow = (dir: string, ref: string, path: string) => execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8' })
const IOS_PRESENT = existsSync(resolve(IOS, '.git'))
const SERVER_PRESENT = existsSync(resolve(SERVER, '.git'))

// `"key" = "value";` lines of a .strings file.
const strings = (src: string) =>
  new Map([...src.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1]!, m[2]!.replace(/\\"/g, '"')]))

const BASES = LFA_BASES.map((b) => b.id) as LfaBaseId[]
const AFFIXES = Object.keys(LFA_AFFIXES) as LfaAffixId[]

// L2: the 13 keys that were pending in `lfk` + `m4`, and where their Turkish comes from.
const FILLED: Record<string, { tr: string; from: string }> = {
  'lfk:focus.stakeLabel': { tr: 'Bakiyenden yatırılan', from: 'KARAR 59 k (stake = yatırılan; iOS lsa.stake still says bankrol) + w-tr draft' },
  'lfk:focus.lockOnButton': { tr: '{{coin}} ÜZERİNE KİLİTLEN · {{min}} DK', from: 'iOS SKLfk lsa.start' },
  'lfk:focus.error.noFunds': { tr: 'Seans için {{stake}} yatırmak gerekir', from: 'KARAR 59 k (iOS lsa.error.funds still says bankrol) + w-tr draft' },
  'm4:royale.server.seatDefault': { tr: '· varsayılan yuva · {{leverage}}', from: 'Server info-tr terminal "varsayılan yuva"' },
  'm4:focus.keyboardValue': { tr: '{{name}} · {{leverage}}', from: 'symbols only, KARAR 23 b' },
  'm4:board.keyboard': { tr: '· {{tier}} +{{plus}}', from: 'symbols only, KARAR 23 b' },
  'm4:board.leaderKeyboard': { tr: '· {{handle}}: {{tier}} +{{plus}}', from: 'symbols only, KARAR 23 b' },
  'm4:royale.server.seatKeyboard': { tr: '· {{tier}} +{{plus}} · {{leverage}}', from: 'symbols only, KARAR 23 b' },
  'm4:source.local': { tr: 'Bu sayfada henüz oyun hesabı yok: bu koşu yalnız bu tarayıcıda sayılır ve hiçbir tabloya ulaşmaz.', from: 'w-tr draft' },
  'm4:code.FORGE_NOT_OPEN': { tr: "bunun için Quantum Reforge'un doğrulanabilir zarı gerekir", from: 'w-tr draft' },
  'm4:preview': { tr: 'Oyun sırasındaki sayılar yalnız bir önizleme; sonuç oyun sunucusunun.', from: 'w-tr draft, TDK "önizleme"' },
  'm4:mf.dropsPending': { tr: 'Kaydedilen kozmetik düşüşler: {{n}}. Quantum Reforge açılınca envanterine ulaşırlar.', from: 'w-tr draft' },
  'm4:items.log.title': { tr: 'QUANTUM REFORGE KAYDI', from: 'w-tr draft' },
}
const value = (lang: 'en' | 'tr', id: string) => {
  const [ns, key] = id.split(':') as [string, string]
  return resources[lang][ns]?.[key]
}

describe('L1 · the LFK families fall back to English nowhere', () => {
  it('lfk and m4 have no pending key', () => {
    expect(PENDING.lfk ?? []).toEqual([])
    expect(PENDING.m4 ?? []).toEqual([])
  })
})

describe('L2 · Turkish from the iOS / Server Turkish, or the reviewed draft', () => {
  it('each filled key carries its source text', () => {
    for (const [id, { tr }] of Object.entries(FILLED)) expect(value('tr', id), id).toBe(tr)
    expect(Object.keys(FILLED)).toHaveLength(13)
  })

  it('a line with words is Turkish, a line of symbols is kept as is', () => {
    for (const [id, { from }] of Object.entries(FILLED)) {
      if (from.startsWith('symbols')) expect(value('tr', id), id).toBe(value('en', id))
      else expect(value('tr', id), id).not.toBe(value('en', id))
    }
  })

  it.skipIf(!IOS_PRESENT)('the lock-on button is iOS SKLfk byte for byte (placeholders renamed)', () => {
    const tr = strings(gitShow(IOS, IOS_REF, 'CryptoHighway/Localization/tr.lproj/SKLfk.strings'))
    const ph = (s: string, names: string[]) => names.reduce((acc, n) => acc.replace(/%@|%d/, `{{${n}}}`), s)
    expect(value('tr', 'lfk:focus.lockOnButton')).toBe(ph(tr.get('lsa.start')!, ['coin', 'min']))
  })

  it('the stake lines follow KARAR 59 k, not the older iOS word', () => {
    for (const id of ['lfk:focus.stakeLabel', 'lfk:focus.error.noFunds']) {
      expect(value('tr', id), id).toMatch(/yatır/)
      expect(value('tr', id)!.toLocaleLowerCase('tr'), id).not.toMatch(/bankrol|sermaye|bahis|miktar/)
    }
  })
})

describe('L3 · item text from the catalog, Turkish on a Turkish page', () => {
  afterAll(() => setLang('en'))

  it('every base, affix and rarity has an EN key equal to sk-core and a Turkish key that differs', () => {
    for (const b of LFA_BASES) {
      expect(value('en', `lfk:base.${b.id}.passive`), b.id).toBe(b.passive.label)
      expect(value('en', `lfk:base.${b.id}.describe`), b.id).toBe(b.active.describe)
      expect(value('tr', `lfk:base.${b.id}.passive`), b.id).not.toBe(b.passive.label)
      expect(value('tr', `lfk:base.${b.id}.describe`), b.id).not.toBe(b.active.describe)
    }
    for (const a of AFFIXES) {
      expect(value('en', `lfk:affix.${a}`), a).toBe(LFA_AFFIXES[a].label)
      expect(value('tr', `lfk:affix.${a}`), a).not.toBe(LFA_AFFIXES[a].label)
    }
    for (const [r, en] of Object.entries(RARITY_LABEL)) {
      expect(value('en', `common:rarity.${r}`), r).toBe(en)
      expect(value('tr', `common:rarity.${r}`), r).not.toBe(en)
    }
  })

  it.skipIf(!IOS_PRESENT)('base and affix Turkish = iOS SKLfk byte for byte', () => {
    const en = strings(gitShow(IOS, IOS_REF, 'CryptoHighway/Localization/en.lproj/SKLfk.strings'))
    const tr = strings(gitShow(IOS, IOS_REF, 'CryptoHighway/Localization/tr.lproj/SKLfk.strings'))
    for (const b of BASES) {
      expect(value('en', `lfk:base.${b}.passive`), b).toBe(en.get(`lfk.base.${b}.passive`))
      expect(value('tr', `lfk:base.${b}.passive`), b).toBe(tr.get(`lfk.base.${b}.passive`))
      expect(value('en', `lfk:base.${b}.describe`), b).toBe(en.get(`lfk.base.${b}.active.describe`))
      expect(value('tr', `lfk:base.${b}.describe`), b).toBe(tr.get(`lfk.base.${b}.active.describe`))
    }
    for (const a of AFFIXES) {
      expect(value('en', `lfk:affix.${a}`), a).toBe(en.get(`lfk.affix.${a}`))
      expect(value('tr', `lfk:affix.${a}`), a).toBe(tr.get(`lfk.affix.${a}`))
    }
  })

  it.skipIf(!SERVER_PRESENT)('rarity Turkish = Server paket.json byte for byte (the same words as the LFK ⓘ)', () => {
    const en = JSON.parse(gitShow(SERVER, SERVER_REF, 'src/content/sk/i18n/en/paket.json')) as Record<string, string>
    const tr = JSON.parse(gitShow(SERVER, SERVER_REF, 'src/content/sk/i18n/tr/paket.json')) as Record<string, string>
    for (const r of Object.keys(RARITY_LABEL)) {
      expect(value('en', `common:rarity.${r}`), r).toBe(en[`nadirlik.${r}`])
      expect(value('tr', `common:rarity.${r}`), r).toBe(tr[`nadirlik.${r}`])
    }
  })

  it('the shelf lines read the catalog in each language', () => {
    for (const lang of ['en', 'tr'] as const) {
      setLang(lang)
      for (const baseId of BASES) {
        const item = { baseId, rarity: 'rare' as const, plus: 1, roll: 0.5, affix: 'drop' as const, affixRoll: 0.5 }
        expect(passiveText(item), `${lang} ${baseId}`).toContain(value(lang, `lfk:base.${baseId}.passive`)!)
        expect(passiveLabel(baseId, 'x'), `${lang} ${baseId}`).toBe(value(lang, `lfk:base.${baseId}.passive`))
        expect(activeDescribe(baseId), `${lang} ${baseId}`).toBe(value(lang, `lfk:base.${baseId}.describe`))
      }
      for (const affix of AFFIXES) {
        const item = { baseId: 'sigil' as const, rarity: 'common' as const, plus: 0, roll: 0, affix, affixRoll: 0 }
        expect(affixText(item), `${lang} ${affix}`).toContain(value(lang, `lfk:affix.${affix}`)!)
        expect(affixLabel(affix, 'x'), `${lang} ${affix}`).toBe(value(lang, `lfk:affix.${affix}`))
      }
      for (const r of Object.keys(RARITY_LABEL) as (keyof typeof RARITY_LABEL)[]) expect(rarityLabel(r)).toBe(value(lang, `common:rarity.${r}`))
    }
  })

  it("a server item's English label is shown in the page language; an unknown id keeps the server's text", () => {
    setLang('tr')
    const server = { baseId: 'sigil', affix: 'gold', passive: { label: 'drop chance', unit: '%', value: 6 }, secondary: { label: 'run gold', unit: '%', value: 9 } }
    expect(serverPassiveText(server)).toContain('düşüş oranı') // iOS SKLfk «oran» since KARAR 118 d (web Blok 386)
    expect(serverPassiveText(server)).not.toContain('drop chance')
    expect(serverSecondaryText(server)).toContain("koşu gold'u")
    expect(serverSecondaryText(server)).not.toContain('run gold')
    const future = { ...server, baseId: 'prism', affix: 'luck', passive: { label: 'prism glow', unit: '%', value: 6 }, secondary: { label: 'luck', unit: '%', value: 3 } }
    expect(serverPassiveText(future)).toContain('prism glow')
    expect(serverSecondaryText(future)).toContain('luck')
  })
})

describe('L4 · no LFK-drawing file renders sk-core English text tables', () => {
  const FILES = [
    'src/screens/lfa/LfaItems.tsx',
    'src/screens/lfa/ServerLfk.tsx',
    'src/screens/lfa/FocusSession.tsx',
    'src/screens/lfa/ReflexGame.tsx',
    'src/screens/Lfa.tsx',
    'src/screens/MergeFall.tsx',
    'src/screens/Inventory.tsx',
    'src/screens/Packs.tsx',
    'src/content/info/live/play.ts',
  ]
  // sk-core's English: the rarity table, a base's passive label / power sentence, an affix label, a server stat's label.
  const ENGLISH = /RARITY_LABEL|\.passive\.label|active\.describe|LFA_AFFIXES\[[^\]]+\]\.label|\b[aps]\.label\b/

  it('the files exist (no green by deletion)', () => {
    for (const f of FILES) expect(existsSync(resolve(ROOT, f)), f).toBe(true)
  })

  it('none of them reads the English tables', () => {
    const bad = FILES.flatMap((f) =>
      readFileSync(resolve(ROOT, f), 'utf8')
        .split('\n')
        .map((l, i) => [`${f}:${i + 1}`, l] as const)
        .filter(([, l]) => !/^\s*(\/\/|\*)/.test(l) && ENGLISH.test(l))
        .map(([at]) => at),
    )
    expect(bad).toEqual([])
  })
})
