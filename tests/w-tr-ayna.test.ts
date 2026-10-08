import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TRIAL_PATH } from '@ch/sk-core/rules/trial'

// W-tr-ayna (2026-10-08): the web's own catalogs use the same Turkish word for a role as the Server and iOS.
//   (a) KARAR 57 e + 59 k: stake (and the old "bankroll") is "yatırılan" in Turkish; "miktar", "sermaye", "bankrol",
//       "bahis" are 0 in that role. Read by role: every key whose English says stake/staked/bankroll.
//   (b) KARAR 57 c: the VESTED badge is VESTED in Turkish too; no Turkish suffix on the English word ("Vesting'li").
//       The web has no TR = EN copy guard (iOS `tr_etiket_kopyasi_guard`): `i18n-parite` counts "TR same as EN on
//       purpose" and stays green, so no exception list is needed here.
//   (c) The SK page at /lfk is named LFK (W0, M0 `'lfk': 'SK LFA, ad LFK (KARAR)'`, iOS "TODAY'S LFK BOARD"):
//       "Laser Focus Again" is CH's LFA, a different game (one letter apart, AD-ROL-TAHTA plan §9). No web-owned text
//       names the page that way. The info sheets are the Server's (`info.json`, `iz.json`, mirrored) and are left out:
//       their LFA titles are a Server slice.
//   (d) Launch (2nd order, 2026-10-08): "by {{creator}}" is "yaratıcı {{creator}}" in Turkish (KARAR 57 b; the draft's
//       "çıkaran" becomes yaratıcı) and a Turkish percent sign stands before the number (%20, KARAR 52 i): no Turkish
//       line writes "{{x}}%". A key missing from both TR and the pending list falls back to English unseen; that is
//       `i18n-parite` "TR keys plus pending keys equal EN keys exactly" (a removed TR key goes red there).
//   (e) KARAR 59 h: launch is "lansman", its verb "piyasaya sür-"; in the launch role "çıkar", "çıkış", "torba" are 0
//       (çıkış is exit elsewhere). Read by role: every key whose English says launch, plus the brand line the Launch
//       intro is built from (`brands:bondingLaunch`) and the intro itself.

const ROOT = resolve(import.meta.dirname, '..')
const SERVER_OWNED = new Set(['info.json', 'iz.json'])
type Catalog = Record<string, unknown>
const read = (lang: string, file: string): Catalog => JSON.parse(readFileSync(resolve(ROOT, 'src/i18n', lang, file), 'utf8'))
const FILES = readdirSync(resolve(ROOT, 'src/i18n/en')).filter((f) => f.endsWith('.json') && !SERVER_OWNED.has(f))

function rows(): { file: string; key: string; en: string; tr: string | undefined }[] {
  const out: { file: string; key: string; en: string; tr: string | undefined }[] = []
  for (const file of FILES) {
    const en = read('en', file)
    let tr: Catalog = {}
    try {
      tr = read('tr', file)
    } catch {
      /* a namespace with no Turkish file: every key pending */
    }
    for (const [key, v] of Object.entries(en)) {
      if (typeof v !== 'string') continue
      const t = tr[key]
      out.push({ file, key, en: v, tr: typeof t === 'string' ? t : undefined })
    }
  }
  return out
}

const STAKE_EN = /\b(stake|staked|stakes|bankroll)\b/i
const STAKE_TR_FORBIDDEN = /miktar|sermaye|bankrol|\bbahis\b|\bbahs[iı]n?\b/i
const VESTED_EN = /\bvested\b/i
const LFA_NAME = /laser focus again/i

describe('W-tr-ayna: one role, one Turkish word (KARAR 57, 59)', () => {
  it('(a) stake: no Turkish line in that role says miktar, sermaye, bankrol or bahis', () => {
    const stake = rows().filter((r) => STAKE_EN.test(r.en) && r.tr !== undefined)
    expect(stake.length).toBeGreaterThan(5)
    const bad = stake.filter((r) => STAKE_TR_FORBIDDEN.test(r.tr!.toLocaleLowerCase('tr'))).map((r) => `${r.file} ${r.key}: ${r.tr}`)
    expect(bad).toEqual([])
  })

  it('(b) VESTED: the Turkish of every "vested" line keeps the English word, with no Turkish suffix on it', () => {
    const vested = rows().filter((r) => VESTED_EN.test(r.en) && r.tr !== undefined)
    expect(vested.length).toBeGreaterThan(0)
    const bad = vested.filter((r) => !/\bvested\b/i.test(r.tr!) || /vest(ing|ed)'/i.test(r.tr!)).map((r) => `${r.file} ${r.key}: ${r.tr}`)
    expect(bad).toEqual([])
  })

  it('(c) the /lfk page is LFK everywhere the web writes its own name, in both languages', () => {
    const bad = rows()
      .flatMap((r) => [r.en, r.tr ?? ''].filter((v) => LFA_NAME.test(v)).map((v) => `${r.file} ${r.key}: ${v}`))
    expect(bad).toEqual([])
    for (const lang of ['en', 'tr']) {
      expect(read(lang, 'boards.json')['kulvar.lfa']).toBe('LFK') // Server boards copy since Blok 112
      expect(read(lang, 'kesimKayit.json')['kulvar.lfa']).toBe('Fun · LFK')
      expect(read(lang, 'agent.json')['route.lfk']).toBe('LFK')
      expect(read(lang, 'appbar.json')['nav.lfk']).toBe('LFK')
      expect(read(lang, 'lfk.json')['page.title']).toBe('LFK')
      expect(read(lang, 'appbar.json')['guide.step.lfa.title']).toBe('LFK')
    }
    expect(TRIAL_PATH.find((s) => s.id === 'lfa')?.title).toBe('LFK')
    const presenter = readFileSync(resolve(ROOT, 'src/presenter/PresenterPanel.tsx'), 'utf8')
    expect(presenter.split('\n').filter((l) => LFA_NAME.test(l) && !l.trim().startsWith('//'))).toEqual([])
  })

  it('(d) Launch: the creator is yaratıcı, the percent sign leads in Turkish, and the four lines are no longer pending', () => {
    const by = rows().filter((r) => /\bby \{\{creator\}\}/.test(r.en))
    expect(by.length).toBeGreaterThanOrEqual(2)
    expect(by.filter((r) => !r.tr?.includes('yaratıcı {{creator}}')).map((r) => `${r.file} ${r.key}: ${r.tr ?? '<no TR>'}`)).toEqual([])
    const postfix = rows().filter((r) => r.tr !== undefined && /\}\}%/.test(r.tr)).map((r) => `${r.file} ${r.key}: ${r.tr}`)
    expect(postfix).toEqual([])
    const pending: Record<string, string[]> = JSON.parse(readFileSync(resolve(ROOT, 'src/i18n/tr-pending.json'), 'utf8'))
    for (const key of ['feed.by', 'detail.by', 'feed.vested', 'detail.vested']) {
      expect(pending.launch ?? []).not.toContain(key)
      expect(read('tr', 'launch.json')[key], key).toBeTypeOf('string')
    }
    expect(read('tr', 'launch.json')['feed.vested']).toBe('VESTED %{{pct}}')
  })

  it('(e) launch: no Turkish line in the launch role says çıkar, çıkış or torba', () => {
    const launch = rows().filter((r) => r.tr !== undefined && (/launch/i.test(r.en) || (r.file === 'brands.json' && r.key === 'bondingLaunch') || (r.file === 'launch.json' && r.key === 'page.intro')))
    expect(launch.length).toBeGreaterThan(10)
    // JS /i does not fold Turkish I/ı ("ÇIKAR" slips past /çıkar/i): lower-case in Turkish first.
    expect(launch.filter((r) => /çıkar|çıkış|torba/.test(r.tr!.toLocaleLowerCase('tr'))).map((r) => `${r.file} ${r.key}: ${r.tr}`)).toEqual([])
  })
})
