// Web Blok 112 (w-boards-104), part 2: the Turkish number suffix follows the spoken number.
// iOS Blok 106 (IOS-paket-blurb a97b2142, CryptoHighway/Utils/TurkceSayiEki.swift) and RN Blok 109 (sk-rn-sayi-eki,
// src/sk/sayi/turkceSayiEki.ts) rebuild the suffix after a number from how the number is read: "GÜN %d'İ AL" with 3 is
// "GÜN 3'Ü AL", not "3'İ". The written suffix only names its family; templates and EN never change.
//   E1 the iOS claim table, read from the iOS probe itself (tools/i18n/tr_sayi_eki_probe.swift), holds for the web helper
//      (src/i18n/sayiEki.ts), line for line. a97b2142 (Blok 106): 63 lines + the plural path = 64 claims; 1c68141c
//      (iOS Blok 117, web Blok 119): 85 lines + the plural path = 86 — decimals read after the comma as their own
//      number ("1,00" → sıfır → 'dan), -ki outside vowel harmony ("6'daki", "2'ninki"), the fight bout line positional
//   E2 the translation layer: a TR catalog line `{{n}}'ek` reads with the suffix the number takes; EN and the catalog
//      text stay as written; a value the helper cannot read leaves the suffix alone
//   E3 measured 10-08: the web's TR catalogs hold no `{{x}}'ek` line today, so E2 is the layer's guard; every literal
//      number with a suffix in a TR catalog (outside $ amounts, read "dolar") already agrees with the helper
//
// The iOS probe is read from git only (`SK_IOS_DIR`, default ../IOS). No iOS = not measured (skipped), never green.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_SHA = '1c68141c' // a97b2142 until web Blok 119 (iOS Blok 106 → 117)
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', IOS, 'cat-file', '-e', `${IOS_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const load = () => import('../src/i18n/sayiEki')

afterAll(() => void i18n.changeLanguage('en'))

type Claim = { tmpl: string; args: Array<string | number>; want: string; lang: 'tr' | 'en' }

// `bak("<template>", [<args>], "<expected>"[, dil: "en"])` — Swift literals without escapes; ints may carry `_`.
function claims(): { rows: Claim[]; plural: { metin: string; sablon: string; args: Array<string | number>; want: string } } {
  const src = execFileSync('git', ['-C', IOS, 'show', `${IOS_SHA}:tools/i18n/tr_sayi_eki_probe.swift`], { encoding: 'utf8' })
  const arg = (a: string): string | number => (a.trim().startsWith('"') ? a.trim().slice(1, -1) : Number(a.trim().replace(/_/g, '')))
  const list = (s: string) => [...s.matchAll(/"[^"]*"|[^,\s][^,]*/g)].map((m) => arg(m[0]))
  const rows = [...src.matchAll(/^\s*bak\("([^"]*)", \[([^\]]*)\], "([^"]*)"(?:, dil: "(en|tr)")?\)\s*$/gm)].map((m) => ({
    tmpl: m[1]!,
    args: list(m[2]!),
    want: m[3]!,
    lang: (m[4] ?? 'tr') as 'tr' | 'en',
  }))
  const p = /ciktiyiDuzelt\("([^"]*)",\s*sablon: "([^"]*)",\s*\[([^\]]*)\], dil: "tr"\)\s*if cikti != "([^"]*)"/s.exec(src)!
  return { rows, plural: { metin: p[1]!, sablon: p[2]!, args: list(p[3]!), want: p[4]! } }
}

describe.skipIf(!PRESENT)(`E1 · the iOS claim table (${IOS_SHA}) holds for the web helper`, () => {
  it('the probe has 85 template lines + the plural path = 86 claims', () => {
    const { rows } = claims()
    expect(rows.length).toBe(85)
    expect(execFileSync('git', ['-C', IOS, 'show', `${IOS_SHA}:tools/i18n/tr_sayi_eki_probe.swift`], { encoding: 'utf8' }).match(/^\s*bak\(/gm)!.length).toBe(85)
  })

  it('every claim, line for line', async () => {
    const { sayiEkiBicimle } = await load()
    const wrong = claims().rows.filter((c) => sayiEkiBicimle(c.tmpl, c.args, c.lang) !== c.want).map((c) => `${c.tmpl} ${JSON.stringify(c.args)} → ${sayiEkiBicimle(c.tmpl, c.args, c.lang)} (want ${c.want})`)
    expect(wrong).toEqual([])
  })

  it('the plural path (the text is fixed, not the template)', async () => {
    const { ciktiyiDuzelt } = await load()
    const { plural } = claims()
    expect(ciktiyiDuzelt(plural.metin, plural.sablon, plural.args, 'tr')).toBe(plural.want)
  })
})

describe('E2 · the translation layer rebuilds `{{x}}’ek` in TR, nothing else', () => {
  const NS = 'w-sayi-eki-probe'
  const LINES: Record<string, { en: string; tr: string }> = {
    claim: { en: 'CLAIM DAY {{n}}', tr: "GÜN {{n}}'İ AL" },
    tier: { en: 'Reach tier {{n}}', tr: "Kademe {{n}}'ye ulaştın" },
    at: { en: 'closes at {{time}}', tr: "Gün {{time}}'te kapanır" },
    from: { en: 'from day {{n}}', tr: "{{n}}'den devam" },
    fraction: { en: '{{part}} of {{total}} built', tr: "{{total}} parçanın {{part}}'i kuruldu" },
    curly: { en: '{{n}} in', tr: '{{n}}’e girince' },
    unknown: { en: '{{n}}', tr: "{{n}}'xyz" },
    plain: { en: 'Close {{n}} trades', tr: '{{n}} işlem kapat' },
  }
  for (const [k, v] of Object.entries(LINES)) {
    i18n.addResource('en', NS, k, v.en)
    i18n.addResource('tr', NS, k, v.tr)
  }
  const tr = (k: string, o: Record<string, unknown>) => i18n.t(`${NS}:${k}`, { ...o, lng: 'tr' })
  const en = (k: string, o: Record<string, unknown>) => i18n.t(`${NS}:${k}`, { ...o, lng: 'en' })

  it('number arguments', () => {
    expect(tr('claim', { n: 3 })).toBe("GÜN 3'Ü AL")
    expect(tr('claim', { n: 2 })).toBe("GÜN 2'Yİ AL")
    expect(tr('claim', { n: 5 })).toBe("GÜN 5'İ AL")
    expect(tr('tier', { n: 3 })).toBe("Kademe 3'e ulaştın")
    expect(tr('tier', { n: 6 })).toBe("Kademe 6'ya ulaştın")
    expect(tr('from', { n: 4 })).toBe("4'ten devam")
    expect(tr('from', { n: 30 })).toBe("30'dan devam")
    expect(tr('curly', { n: 10 })).toBe('10’a girince')
  })

  it('text arguments (a formatted number, a time) and the fraction structure', () => {
    expect(tr('at', { time: '21:00' })).toBe("Gün 21:00'de kapanır")
    expect(tr('at', { time: '22:30' })).toBe("Gün 22:30'da kapanır")
    expect(tr('from', { n: '1.000' })).toBe("1.000'den devam")
    expect(tr('fraction', { part: 6, total: 9 })).toBe("9 parçanın 6'sı kuruldu")
    expect(tr('fraction', { part: 3, total: 5 })).toBe("5 parçanın 3'ü kuruldu")
  })

  it('EN, an unknown suffix and a line without one are left as written; the catalog keeps its text', () => {
    expect(en('claim', { n: 3 })).toBe('CLAIM DAY 3')
    expect(tr('unknown', { n: 3 })).toBe("3'xyz")
    expect(tr('plain', { n: 3 })).toBe('3 işlem kapat')
    expect(resources.tr[NS]?.claim ?? i18n.getResource('tr', NS, 'claim')).toBe("GÜN {{n}}'İ AL")
  })

  it('the layer is i18next’s own: one post-processor, registered where i18n starts', () => {
    const src = readFileSync(join(ROOT, 'src/i18n/index.ts'), 'utf8')
    expect(src).toMatch(/\.use\(sayiEkiPostProcessor\)/)
    expect(src).toMatch(/postProcess: \[SAYI_EKI\]/)
    expect(src).toMatch(/postProcessPassResolved: true/)
  })
})

describe('E3 · the TR catalogs, measured', () => {
  const files = readdirSync(join(ROOT, 'src/i18n/tr')).filter((f) => f.endsWith('.json'))
  const lines = files.flatMap((f) => Object.entries(JSON.parse(readFileSync(join(ROOT, 'src/i18n/tr', f), 'utf8')) as Record<string, string>).map(([k, v]) => ({ at: `${f}:${k}`, v })))

  it('no TR catalog line writes a suffix after a placeholder today (10-08: 0)', () => {
    expect(lines.filter((l) => /\}\}['’]\p{L}/u.test(l.v)).map((l) => l.at)).toEqual([])
  })

  it('every literal number with a suffix already agrees with the helper (outside $ amounts)', async () => {
    const { okunus, ekYaz } = await load()
    const seen: string[] = []
    const wrong: string[] = []
    for (const l of lines) {
      for (const m of l.v.matchAll(/(\$?)(\d[\d.,]*)(['’])(\p{L}+)/gu)) {
        if (m[1]) continue // "$1.000'ı" is read "bin doları": the suffix follows "dolar", not the number
        // Not the helper's case, reported (iOS/RN helper is the same): a TR decimal "1,00'dan" (the helper drops the
        // comma and reads "yüz"; "bir virgül sıfır sıfır" ends on "sıfır") and the -ki that never harmonizes ("0'daki").
        if (/,\d+$/.test(m[2]!) || /^(d|t)[ae]ki$/.test(m[4]!)) continue
        seen.push(`${m[2]}${m[3]}${m[4]}`)
        // "M X'in N'i": a number, a word in the genitive, then this number → possessive (iOS kesirOnu)
        const want = ekYaz(m[4]!, okunus(m[2]!), /\d[\d.,]*\s+\p{L}*[aeıioöuü]n\s+$/u.test(l.v.slice(0, m.index)))
        if (want !== undefined && want !== m[4]) wrong.push(`${l.at}: ${m[2]}${m[3]}${m[4]} → ${m[2]}${m[3]}${want}`)
      }
    }
    expect(seen.length).toBeGreaterThan(40)
    expect(wrong).toEqual([])
  })
})
