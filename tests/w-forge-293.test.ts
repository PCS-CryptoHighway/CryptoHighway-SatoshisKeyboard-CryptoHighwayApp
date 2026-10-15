// Web Blok 293 (KARAR 57 f): the trial-end cinematic names the mechanic Quantum Reforge, as iOS and RN do.
// Web 221 said "Forge them" / "Go to the forge" on three lines; iOS c0b55249 (`sk.deneme.bitis.*`) and RN 12362b7e
// say "Reforge them" / "Go to Quantum Reforge" (the Server ⓘ mirror says the same), so the web takes the iOS words
// byte for byte (iOS `%d` = web `{{plus}}`).
//   F1 the three EN lines = the iOS EN canon · F2 the three TR lines = the iOS TR canon; `trialEnd.goToForge` ships in
//      Turkish now (no longer pending, its draft row is gone) and is listed unapproved (KARAR 81: the writer does not
//      approve; the same line is in iOS `tools/i18n/deneme269_onaysiz_tr.txt`) · F3 no "Forge them" / "the forge" on
//      the cinematic's lines, EN or TR · F4 the cinematic still draws the three keys · F5 the iOS canon at its pin,
//      byte for byte, when the iOS repo is here.
//   Onay 28 (DENETIM-TR-ONAY-28-2026-10-15.md, another reader): goToForge and aria are approved → out of the
//      unapproved ledger (in it again = red); their TR words stay pinned here.
//   F6 TR read 27 (DENETIM-TR-ONAY-27 §A #1, DÜZELT): the unlock cinematic's VoiceOver line says "{{tier}} deneme
//      klavyesi açıldı" (the qualifier first; "deneme klavyesi" as on the same cinematic and its ⓘ page), = iOS 945ee167
//      `sk.deneme.acilim.aria` (`%@` = `{{tier}}`); EN unchanged; listed unapproved (KARAR 81: this block wrote it).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const fx = (lang: 'en' | 'tr') => json<Record<string, string>>(`src/i18n/${lang}/fx.json`)

// web key → iOS key and the words (iOS c0b55249, `%d` written as the web's `{{plus}}`)
const LINES: Record<string, { ios: string; en: string; tr: string }> = {
  'trialEnd.aiPlus': {
    ios: 'sk.deneme.bitis.aiarti',
    en: 'Want them back? Reforge them. Your Standard is +{{plus}} already.',
    tr: "Geri mi istiyorsun? Reforge et. Standard'ın şimdiden +{{plus}}.",
  },
  'trialEnd.aiZero': {
    ios: 'sk.deneme.bitis.aisifir',
    en: 'Want them back? Reforge them. Your Standard is waiting at +0.',
    tr: "Geri mi istiyorsun? Reforge et. Standard'ın +0'da bekliyor.",
  },
  'trialEnd.goToForge': { ios: 'sk.deneme.bitis.orsagit', en: 'Go to Quantum Reforge', tr: "Quantum Reforge'a git" },
}

describe('F · the trial-end cinematic says Quantum Reforge (KARAR 57 f)', () => {
  it('F1 the three EN lines are the iOS words', () => {
    for (const [k, want] of Object.entries(LINES)) expect(fx('en')[k], `en fx:${k}`).toBe(want.en)
  })
  it('F2 the three TR lines are the iOS words; goToForge ships in Turkish, approved by TR read 28 (not in the ledger)', () => {
    for (const [k, want] of Object.entries(LINES)) expect(fx('tr')[k], `tr fx:${k}`).toBe(want.tr)
    const pending = json<Record<string, string[]>>('src/i18n/tr-pending.json')
    expect(pending.fx ?? []).not.toContain('trialEnd.goToForge')
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').fx ?? []).not.toContain('trialEnd.goToForge')
    const draft = join(ROOT, 'karne/web/tr-taslak/fx.json')
    if (existsSync(draft)) expect(Object.keys(json<Record<string, unknown>>('karne/web/tr-taslak/fx.json'))).not.toContain('trialEnd.goToForge')
  })
  it('F3 no "Forge them" / "the forge" on the cinematic, EN or TR', () => {
    for (const lang of ['en', 'tr'] as const) {
      const cine = Object.entries(fx(lang)).filter(([k]) => k.startsWith('trialEnd.'))
      expect(cine.length, lang).toBeGreaterThanOrEqual(3)
      for (const [k, v] of cine) {
        expect(v, `${lang} fx:${k}`).not.toMatch(/\bForge them\b/)
        expect(v, `${lang} fx:${k}`).not.toMatch(/\bthe forge\b/i)
        expect(v, `${lang} fx:${k}`).not.toMatch(/(^|[^Ee])[Ff]orge/u)
      }
    }
  })
  it('F4 the cinematic still draws the three keys', () => {
    const src = read('src/components/fx/TrialEndCinematic.tsx')
    expect(src).toMatch(/t\('trialEnd\.aiPlus'/)
    expect(src).toMatch(/t\('trialEnd\.aiZero'\)/)
    expect(src).toMatch(/t\('trialEnd\.goToForge'\)/)
  })
})

const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_REF = 'c0b55249' // sk-ios-deneme-269, the trial cinematics (Blok 269)
const IOS_PRESENT = (() => {
  if (!existsSync(join(IOS, '.git'))) return false
  try {
    execFileSync('git', ['-C', IOS, 'cat-file', '-e', `${IOS_REF}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const iosStrings = (lang: string) => {
  const src = execFileSync('git', ['-C', IOS, 'show', `${IOS_REF}:CryptoHighway/Localization/${lang}.lproj/Localizable.strings`], { encoding: 'utf8' })
  return Object.fromEntries([...src.matchAll(/^"([^"]+)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)].map((m) => [m[1], m[2]!.replace(/\\"/g, '"')]))
}

describe.skipIf(!IOS_PRESENT)(`F5 · the iOS canon at ${IOS_REF}`, () => {
  it('each line is the iOS line byte for byte (EN and TR; %d = {{plus}})', () => {
    for (const lang of ['en', 'tr'] as const) {
      const ios = iosStrings(lang)
      for (const [k, want] of Object.entries(LINES)) {
        expect(ios[want.ios]?.replace('%d', '{{plus}}'), `${lang} ${want.ios}`).toBe(want[lang])
        expect(fx(lang)[k], `${lang} fx:${k}`).toBe(ios[want.ios]!.replace('%d', '{{plus}}'))
      }
    }
  })
})

const IOS_ARIA_REF = '945ee167' // sk-ios-deneme-269, TR read 27 #1
const ariaPresent = (() => {
  if (!existsSync(join(IOS, '.git'))) return false
  try {
    execFileSync('git', ['-C', IOS, 'cat-file', '-e', `${IOS_ARIA_REF}^{commit}`])
    return true
  } catch {
    return false
  }
})()

describe('F6 · the unlock VoiceOver line (TR read 27 #1)', () => {
  it('TR says the tier first, then "deneme klavyesi açıldı"; EN unchanged; approved by TR read 28 (not in the ledger)', () => {
    expect(fx('tr')['trialUnlock.aria']).toBe('{{tier}} deneme klavyesi açıldı')
    expect(fx('en')['trialUnlock.aria']).toBe('Trial {{tier}} unlocked')
    expect(json<Record<string, string[]>>('src/i18n/tr-onaysiz.json').fx ?? []).not.toContain('trialUnlock.aria')
    expect(read('src/components/fx/TrialUnlockCinematic.tsx')).toMatch(/t\('trialUnlock\.aria', \{ tier:/)
  })
  it.skipIf(!ariaPresent)(`= iOS ${IOS_ARIA_REF} byte for byte (%@ = {{tier}})`, () => {
    const src = execFileSync('git', ['-C', IOS, 'show', `${IOS_ARIA_REF}:CryptoHighway/Localization/tr.lproj/Localizable.strings`], { encoding: 'utf8' })
    const ios = /^"sk\.deneme\.acilim\.aria"\s*=\s*"([^"]*)";/m.exec(src)?.[1]
    expect(ios?.replace('%@', '{{tier}}')).toBe(fx('tr')['trialUnlock.aria'])
  })
})
