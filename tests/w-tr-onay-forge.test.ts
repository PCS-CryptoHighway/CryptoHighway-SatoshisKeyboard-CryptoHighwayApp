// Web Blok 129 (w-tr-onay-forge): the Forge Turkish that an independent reader approved, the Arcade empty-board draft,
// and the First Strike "you're in" line measured against the two iOS lines it could be.
//   O1 Blok 124 (DENETIM-TR-ONAY-2026-10-09 §E, a session that did not write them) approved 9 Forge lines: the seven
//      tier looks, the Satoshi's Keyboard look and the log's "Klavye". KARAR 81 c: approval is the reader's act → the
//      lines leave the draft and the pending list and live in src/i18n/tr/forge.json, word for word as approved.
//      `fairness.override` was asked about (SOR, TR = EN) → it stays pending and in the draft. Blok 141 (Blok 140
//      DENETIM-TR-ONAY-2 §E W1, ÖLÜ: nothing draws it) → removed from EN, pending and the draft (the draft file emptied).
//   O2 `arcadeScreen:board.empty` had no Turkish; 124 §G proposed one. This session wrote it, so it does not approve it
//      (KARAR 23 / 81 c): the web's "awaits approval" ledger is the draft folder + tr-pending.json (the TR bundle may not
//      hold a pending key — i18n-parite) → the proposal sits in the draft, the key stays pending, the page shows EN.
//      Blok 141: Blok 140 (§E W2, a reader who did not write it) approved the proposal word for word → TR bundle.
//   Y1 `strike:arcade.youreIn` is the First Strike entry line. iOS draws the same role from its own wake-up table
//      (`uyanis.arcade.icindesin`, SKUyanisArcadeSahnesi) with the web's words; the Server's `arcade:icindesin` is the
//      Arcade queue line for the NEXT round (iOS SKTurMasasi, web Arcade.tsx). Different roles → not bound; the web
//      line stays equal to the iOS wake-up line in EN and TR (iOS read from git; no iOS = not measured, never green).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T

afterAll(() => void i18n.changeLanguage('en'))

// DENETIM-TR-ONAY-2026-10-09 §E, F1–F9: hüküm ONAY. The Turkish exactly as the reader approved it.
const APPROVED: Record<string, string> = {
  'tier.look.standard': 'Solmuş plastik, ışık yok.',
  'tier.look.paragon': 'Metal bir kenar ve tuşların arasında soluk bir amber ışıltı.',
  'tier.look.ancient': 'Yıpranmış koyu metal, sabit bir ışık.',
  'tier.look.legendary': 'Metale kazınmış kod satırları; ışık satırların içinden okunur.',
  'tier.look.ancient-legendary': 'Aynı satırlar koyu metale işlenmiş; oyuklardan sabit, güçlü bir ışık gelir.',
  'tier.look.primal': 'Çatlaklardan kalp atışı gibi atan bir ışık.',
  'tier.look.pal': 'İçindekini zor tutuyor; her ek yerinden kor sızıyor.',
  'tier.look.legend': 'Yeniden bütün: her tuşun altında altın ışık ve gövdeyi ağır ağır geçen bir ışın.',
  'log.kind.keyboard': 'Klavye',
}
// §E F10: hüküm SOR (TR = EN, "presenter override") → stayed pending; Blok 140 §E W1: ÖLÜ → gone (Blok 141).
const ASKED = 'fairness.override'
// §G: the reader's proposal, written here by this session (not approved); Blok 140 §E W2: ONAY (Blok 141).
const BOARD_EMPTY_TR = 'Henüz kimse sıralanmadı. Tablo oyun sunucusundan gelir.'

describe('O1 · the 9 approved Forge lines are in the TR bundle', () => {
  const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
  const draft = existsSync(join(ROOT, 'karne/web/tr-taslak/forge.json')) ? json<Record<string, { en: string; tr: string }>>('karne/web/tr-taslak/forge.json') : {}
  const trFile = json<Record<string, string>>('src/i18n/tr/forge.json')

  it('each line is the approved Turkish, word for word, and no longer pending', () => {
    for (const [k, tr] of Object.entries(APPROVED)) {
      expect(trFile[k], k).toBe(tr)
      expect(resources.tr.forge?.[k], k).toBe(tr)
      expect(pending.forge ?? [], k).not.toContain(k)
      expect(resources.en.forge?.[k], k).toBeTruthy()
    }
  })

  it('moved, not copied: the draft no longer holds an approved line', () => {
    for (const k of Object.keys(APPROVED)) expect(draft[k], k).toBeUndefined()
  })

  it('the asked line is gone (Blok 140 §E W1 ÖLÜ, Blok 141): not in EN, TR, pending or the draft', () => {
    expect(pending.forge ?? []).not.toContain(ASKED)
    expect(draft[ASKED]).toBeUndefined()
    expect(resources.en.forge?.[ASKED]).toBeUndefined()
    expect(trFile[ASKED]).toBeUndefined()
  })

  it('the TR bundle keeps the EN key order (the line sits where its EN sits)', () => {
    const en = Object.keys(json<Record<string, string>>('src/i18n/en/forge.json')).filter((k) => k in trFile)
    expect(Object.keys(trFile)).toEqual(en)
  })

  it('a TR page draws the approved Turkish (the tier look and the log kind)', async () => {
    const { tierLookLine } = await import('../src/components/keyboard/tierPalette')
    await i18n.changeLanguage('tr')
    expect(tierLookLine('primal')).toBe(APPROVED['tier.look.primal'])
    expect(tierLookLine('standard')).toBe(APPROVED['tier.look.standard'])
    expect(i18n.t('forge:log.kind.keyboard')).toBe('Klavye')
    await i18n.changeLanguage('en')
    expect(tierLookLine('primal')).toBe('Light pulsing like a heartbeat through the cracks.')
  })
})

describe('O2 · arcadeScreen:board.empty: written here, approved by Blok 140 (§E W2), in the TR bundle since Blok 141', () => {
  const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
  // Blok 131: the draft file carries its namespace's name (it was the pre-Blok 114 `arcade.json`).
  // 546 web TR (Onay 267): the namespace's last drafts moved, so the file is gone; no file = no proposal held.
  const draft = existsSync(join(ROOT, 'karne/web/tr-taslak/arcadeScreen.json'))
    ? json<Record<string, { en: string; tr: string }>>('karne/web/tr-taslak/arcadeScreen.json')
    : {}

  it('moved, not copied: the draft no longer holds the proposal', () => {
    expect(draft['board.empty']).toBeUndefined()
    expect(resources.en.arcadeScreen?.['board.empty']).toBeTruthy()
  })

  it('the key left pending and the TR bundle holds the proposal word for word', () => {
    expect(pending.arcadeScreen ?? []).not.toContain('board.empty')
    expect(json<Record<string, string>>('src/i18n/tr/arcadeScreen.json')['board.empty']).toBe(BOARD_EMPTY_TR)
  })
})

const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_SHA = 'ac30b063' // iOS Blok 122 (sk-ios-tr-ek-soru)
const iosShow = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${IOS_SHA}:${path}`], { encoding: 'utf8' })
  } catch {
    return null
  }
}
const iosLine = (src: string | null, key: string): string | undefined =>
  src ? new RegExp(`^"${key.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";$`, 'm').exec(src)?.[1] : undefined
// iOS `%@ %@` in order ↔ web `{{side}} {{stake}}`; the apostrophe is the straight ' on both (KARAR 91, Blok 330).
const asWeb = (ios: string) => {
  const names = ['side', 'stake']
  let i = 0
  return ios.replace(/%@/g, () => `{{${names[i++]}}}`)
}
const PRESENT = iosShow('CryptoHighway/Localization/en.lproj/SKUyanis.strings') !== null

describe.skipIf(!PRESENT)(`Y1 · strike:arcade.youreIn is the iOS wake-up line (${IOS_SHA}), not the Arcade queue line`, () => {
  const wake = { en: iosShow('CryptoHighway/Localization/en.lproj/SKUyanis.strings'), tr: iosShow('CryptoHighway/Localization/tr.lproj/SKUyanis.strings') }
  const main = { en: iosShow('CryptoHighway/Localization/en.lproj/Localizable.strings'), tr: iosShow('CryptoHighway/Localization/tr.lproj/Localizable.strings') }

  it.each(['en', 'tr'] as const)('%s: the web line = iOS uyanis.arcade.icindesin', (lang) => {
    const ios = iosLine(wake[lang], 'uyanis.arcade.icindesin')
    expect(ios, 'iOS line').toBeTruthy()
    expect(resources[lang].strike?.['arcade.youreIn']).toBe(asWeb(ios!))
  })

  it('iOS draws the wake-up line in the First Strike Arcade scene; the Server line on the round desk', () => {
    expect(iosShow('CryptoHighway/SK/Uyanis/SKUyanisArcadeSahnesi.swift')).toMatch(/SKUyanisMetin\.t\("uyanis\.arcade\.icindesin"\)/)
    expect(iosShow('CryptoHighway/SK/Ekranlar/Arcade/SKTurMasasi.swift')).toMatch(/AppLocale\.t\("sk\.arcade\.icindesin"/)
  })

  it.each(['en', 'tr'] as const)('%s: the Server queue line is another sentence (next round, no cancel clause) and the web Arcade draws it', (lang) => {
    const server = iosLine(main[lang], 'sk.arcade.icindesin')
    expect(server).toBeTruthy()
    expect(resources[lang].arcade?.icindesin?.replace(/\{\{p\d\}\}/g, '%@')).toBe(server)
    expect(resources[lang].strike?.['arcade.youreIn']).not.toBe(resources[lang].arcade?.icindesin)
    expect(read('src/screens/Arcade.tsx')).toMatch(/t\('arcade:icindesin', \{/)
    expect(read('src/screens/onboarding/ArcadeStage.tsx')).toMatch(/t\('strike:arcade\.youreIn', \{/)
  })
})
