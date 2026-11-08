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
// Web Blok 129 (w-tr-onay-forge), the iOS Blok 122 law (tr_sayi_eki_guard S6/S7) on the web:
//   E1 now reads ac30b063: 163 template lines + 3 plural-path lines = 166 claims (Blok 122 added the 23 live iOS
//      templates, each with ≥ 3 arguments, and daily.claimDay for all 28 days)
//   I1 the probe's "Canlı şablonlar (Blok 122)" section (19 of iOS's 23 live templates; the other 4 were already in the
//      older lines), written the web's way (`{{pN}}'ek`) and put through i18next's own layer (the post-processor, not
//      the Swift-format port), gives the iOS bytes, claim for claim
//   S6 LIVE TEMPLATE: every TR catalog line with `{{x}}'ek` has its own claims here (W_LIVE): the live text to the byte,
//      ≥ 3 claims, ≥ 2 suffix forms, each claim through i18n.t; a template iOS also has carries every iOS claim with the
//      same expected text; an entry whose line is gone is stale (red). Measured 10-09: 0 such lines on the web
//   S7 THE GATE: a line with `{{x}}'ek` is drawn only through t()/i18n.t with its values (the post-processor runs
//      there); a bare key, a call without values, a TR resource read or a `postProcess` override is red unless named
//      in GATE_EXCEPTIONS with its reason; an exception that no longer matches anything is stale (red)
//
// The iOS probe is read from git only (`SK_IOS_DIR`, default ../IOS). No iOS = not measured (skipped), never green.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? resolve(ROOT, '../IOS'))
const IOS_SHA = 'ac30b063' // a97b2142 until web Blok 119 (iOS Blok 106 → 117); 1c68141c until web Blok 129 (iOS 122)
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
type Plural = { metin: string; sablon: string; args: Array<string | number>; want: string }
const probe = () => execFileSync('git', ['-C', IOS, 'show', `${IOS_SHA}:tools/i18n/tr_sayi_eki_probe.swift`], { encoding: 'utf8' })
const arg = (a: string): string | number => (a.trim().startsWith('"') ? a.trim().slice(1, -1) : Number(a.trim().replace(/_/g, '')))
const list = (s: string) => [...s.matchAll(/"[^"]*"|[^,\s][^,]*/g)].map((m) => arg(m[0]))
const BAK = /^\s*bak\("([^"]*)", \[([^\]]*)\], "([^"]*)"(?:, dil: "(en|tr)")?\)\s*$/gm
const bakRows = (src: string): Claim[] =>
  [...src.matchAll(BAK)].map((m) => ({ tmpl: m[1]!, args: list(m[2]!), want: m[3]!, lang: (m[4] ?? 'tr') as 'tr' | 'en' }))

// `bakCogul("<text>", sablon: "<template>", [<args>], "<expected>")` — the plural path, one call per claim (Blok 122).
function claims(): { rows: Claim[]; plurals: Plural[] } {
  const src = probe()
  const plurals = [...src.matchAll(/bakCogul\("([^"]*)", sablon: "([^"]*)",\s*\[([^\]]*)\], "([^"]*)"\)/g)].map((m) => ({
    metin: m[1]!,
    sablon: m[2]!,
    args: list(m[3]!),
    want: m[4]!,
  }))
  return { rows: bakRows(src), plurals }
}

// The probe's "Canlı şablonlar (Blok 122)" section: the 23 live iOS templates, each line under its `// <key>` comment.
function liveIos(): Array<Claim & { key: string }> {
  const src = probe()
  const from = src.indexOf('// Canlı şablonlar (Blok 122)')
  const to = src.indexOf('// İşaret ve sözcük', from)
  if (from < 0 || to < 0) return []
  let key = ''
  const out: Array<Claim & { key: string }> = []
  for (const line of src.slice(from, to).split('\n')) {
    const c = /^\s*\/\/ ([\w.]+)\s*$/.exec(line)
    if (c) key = c[1]!
    const r = bakRows(line)[0]
    if (r && key) out.push({ ...r, key })
  }
  return out
}

// iOS `%d` / `%@` / `%n$d` / `%%` → the web's `{{pN}}` (N = the argument's position), `%%` → `%`.
export const webForm = (tmpl: string): string => {
  let i = 0
  return tmpl.replace(/%(?:(\d+)\$)?(l{0,2}d|@|%)/g, (_, at: string | undefined, kind: string) => (kind === '%' ? '%' : `{{p${at ? Number(at) : ++i}}}`))
}
const values = (args: Array<string | number>) => Object.fromEntries(args.map((a, i) => [`p${i + 1}`, a]))

describe.skipIf(!PRESENT)(`E1 · the iOS claim table (${IOS_SHA}) holds for the web helper`, () => {
  it('the probe has 163 template lines + 3 plural-path lines = 166 claims (every call parsed)', () => {
    const { rows, plurals } = claims()
    expect(rows.length).toBe(163)
    expect(probe().match(/^\s*bak\(/gm)!.length).toBe(163)
    expect(plurals.length).toBe(3)
    expect(probe().match(/^\s*bakCogul\(/gm)!.length).toBe(3)
  })

  it('every claim, line for line', async () => {
    const { sayiEkiBicimle } = await load()
    const wrong = claims().rows.filter((c) => sayiEkiBicimle(c.tmpl, c.args, c.lang) !== c.want).map((c) => `${c.tmpl} ${JSON.stringify(c.args)} → ${sayiEkiBicimle(c.tmpl, c.args, c.lang)} (want ${c.want})`)
    expect(wrong).toEqual([])
  })

  it('the plural path (the text is fixed, not the template), every claim', async () => {
    const { ciktiyiDuzelt } = await load()
    const wrong = claims().plurals.filter((p) => ciktiyiDuzelt(p.metin, p.sablon, p.args, 'tr') !== p.want).map((p) => `${p.metin} → ${ciktiyiDuzelt(p.metin, p.sablon, p.args, 'tr')} (want ${p.want})`)
    expect(wrong).toEqual([])
  })
})

describe.skipIf(!PRESENT)(`I1 · the live iOS templates of the Blok 122 section (${IOS_SHA}), written the web's way, through i18next`, () => {
  const NS = 'w-sayi-eki-live'
  it('the section names 19 templates (iOS counts 23 live ones; the other 4 sit in the older lines E1 runs), each with ≥ 3 claims in the whole probe; daily.claimDay all 28 days', () => {
    const live = liveIos()
    const all = claims().rows
    const tmpls = new Map(live.map((c) => [c.key, c.tmpl]))
    expect(tmpls.size).toBe(19)
    for (const [k, tmpl] of tmpls) expect(all.filter((r) => r.tmpl === tmpl).length, k).toBeGreaterThanOrEqual(3)
    const days = new Set(all.filter((r) => r.tmpl === tmpls.get('daily.claimDay')).map((r) => r.args[0]))
    for (let d = 1; d <= 28; d++) expect(days.has(d), `claimDay ${d}`).toBe(true)
  })

  it('every claim gives the iOS bytes through the post-processor', () => {
    const wrong: string[] = []
    for (const [i, c] of liveIos().entries()) {
      const id = `l${i}`
      i18n.addResource('tr', NS, id, webForm(c.tmpl))
      i18n.addResource('en', NS, id, webForm(c.tmpl))
      const got = i18n.t(`${NS}:${id}`, { ...values(c.args), lng: 'tr' })
      if (got !== c.want) wrong.push(`${c.key}: ${webForm(c.tmpl)} ${JSON.stringify(c.args)} → ${got} (want ${c.want})`)
    }
    expect(wrong).toEqual([])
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

  // 10-08 and 10-09: no such line. Since Blok 129 a new one is allowed only with its own claims (S6 · W_LIVE).
  it('a TR catalog line with a suffix after a placeholder is one the S6 table holds', () => {
    const held = new Set(Object.keys(W_LIVE).map((k) => `${k.slice(0, k.indexOf(':'))}.json:${k.slice(k.indexOf(':') + 1)}`))
    expect(lines.filter((l) => /\}\}['’]\p{L}/u.test(l.v) && !held.has(l.at)).map((l) => l.at)).toEqual([])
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

// ── Blok 129: S6 · S7 ─────────────────────────────────────────────────────────────────────────────────────────────

const TR_DIR = join(ROOT, 'src/i18n/tr')
const PLACE_SUFFIX = /\{\{[^}]+\}\}['’]\p{L}/u

// Every TR catalog line with `{{x}}'ek`, as `ns:key` → the live text.
function liveWeb(): Map<string, string> {
  const out = new Map<string, string>()
  const walk = (ns: string, o: unknown, at: string) => {
    if (typeof o === 'string') {
      if (PLACE_SUFFIX.test(o)) out.set(`${ns}:${at}`, o)
    } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(ns, v, at ? `${at}.${k}` : k)
  }
  for (const f of readdirSync(TR_DIR).filter((x) => x.endsWith('.json'))) walk(f.replace(/\.json$/, ''), JSON.parse(readFileSync(join(TR_DIR, f), 'utf8')), '')
  return out
}

// S6 table: a live web TR template with a suffix after a placeholder → the template to the byte + its claims
// (values → the text the player reads). Measured 10-09: the web has none; a new one is red until it lands here.
type LiveClaim = [values: Record<string, string | number>, want: string]
export const W_LIVE: Record<string, { tmpl: string; claims: LiveClaim[] }> = {
  // Web X73-W: the ⓘ/i18n mirror (Server c0aa922c) brought the Server `train` group's P12 loss-mirror line (Server
  // S-P12-1, Onay 226 A-7). {{p3}} takes TP / SL or a price; the claims are iOS's (tr_sayi_eki_probe.swift I-P12a-1,
  // iOS ae7af61e), same bytes: the helper keeps «TP'ye · SL'ye» and rebuilds the suffix after a number.
  'train:p12.sonraVardi': {
    tmpl: "Tur {{p1}}: {{p2}} fiyatından elle kapandı; fiyat {{p4}} sonra {{p3}}'ye vardı.",
    claims: [
      [{ p1: '3', p2: '76.006,11', p3: 'TP', p4: '12 dk' }, "Tur 3: 76.006,11 fiyatından elle kapandı; fiyat 12 dk sonra TP'ye vardı."],
      [{ p1: '7', p2: '75.910,02', p3: 'SL', p4: '4 dk' }, "Tur 7: 75.910,02 fiyatından elle kapandı; fiyat 4 dk sonra SL'ye vardı."],
      [{ p1: '3', p2: '76.006,11', p3: '76.425,79', p4: '12 dk' }, "Tur 3: 76.006,11 fiyatından elle kapandı; fiyat 12 dk sonra 76.425,79'a vardı."],
    ],
  },
}

const suffixForms = (s: string) => [...s.matchAll(/[\d)]['’](\p{L}+)/gu)].map((m) => m[1]!.toLocaleLowerCase('tr')).join('|')

describe('S6 · every live TR template with a suffix has its own claims', () => {
  const live = liveWeb()

  it(`measured: every TR catalog line with {{x}}’ek is in W_LIVE (10-09: ${live.size})`, () => {
    console.info(`S6 live TR templates with a suffix: ${live.size}${live.size ? ` (${[...live.keys()].join(', ')})` : ''}`)
    expect([...live.keys()].filter((k) => !W_LIVE[k])).toEqual([])
  })

  it('to the byte, ≥ 3 claims, ≥ 2 suffix forms', () => {
    for (const [k, e] of Object.entries(W_LIVE)) {
      expect(e.tmpl, k).toBe(live.get(k))
      expect(e.claims.length, k).toBeGreaterThanOrEqual(3)
      expect(new Set(e.claims.map(([, want]) => suffixForms(want))).size, k).toBeGreaterThanOrEqual(2)
    }
  })

  it('each claim is what the TR page reads (i18n.t, the post-processor included)', () => {
    const wrong: string[] = []
    for (const [k, e] of Object.entries(W_LIVE))
      for (const [v, want] of e.claims) {
        const got = i18n.t(k, { ...v, lng: 'tr' })
        if (got !== want) wrong.push(`${k} ${JSON.stringify(v)} → ${got} (want ${want})`)
      }
    expect(wrong).toEqual([])
  })

  it('no stale entry: every W_LIVE key is a live line', () => {
    expect(Object.keys(W_LIVE).filter((k) => !live.has(k))).toEqual([])
  })

  it.skipIf(!PRESENT)('a template iOS also has carries every iOS claim with the same expected bytes', () => {
    const ios = claims().rows.filter((r) => r.lang === 'tr')
    const missing: string[] = []
    for (const [k, e] of Object.entries(W_LIVE))
      for (const r of ios.filter((x) => webForm(x.tmpl) === e.tmpl))
        if (!e.claims.some(([v, want]) => want === r.want && JSON.stringify(v) === JSON.stringify(values(r.args)))) missing.push(`${k}: ${JSON.stringify(r.args)} → ${r.want}`)
    expect(missing).toEqual([])
  })
})

// S7 named exceptions: `<file>` (a TR resource read) or `<ns:key>@<file>` (a key drawn outside the gate) → why.
export const GATE_EXCEPTIONS: Record<string, string> = {
  'src/i18n/caps.ts': 'reads resources.tr only to tell which language a drawn text is in (capitals); it draws nothing',
}

function sources(dir = join(ROOT, 'src')): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? sources(join(dir, d.name)) : /\.tsx?$/.test(d.name) && !/\.test\.tsx?$/.test(d.name) ? [join(dir, d.name)] : [],
  )
}
const rel = (f: string) => f.slice(ROOT.length + 1)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Every way a line can reach the page without the post-processor (or without its values), by name.
export function gateViolations(live: ReadonlyMap<string, string>, files: ReadonlyArray<string>, readFile: (f: string) => string): string[] {
  const out: string[] = []
  for (const f of files) {
    const src = readFile(f)
    const r = rel(f)
    if (r !== 'src/i18n/index.ts' && /resources\s*(?:\.\s*tr\b|\[\s*['"`]tr['"`]\s*\])|\bgetResource(?:Bundle)?\s*\(|\bgetDataByLanguage\s*\(|\bgetFixedT\s*\(/.test(src)) out.push(r)
    if (!['src/i18n/index.ts', 'src/i18n/sayiEki.ts'].includes(r) && /\bpostProcess\b/.test(src)) out.push(`postProcess@${r}`)
    for (const id of live.keys()) {
      const [ns, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)]
      for (const m of src.matchAll(new RegExp(`(['"\`])(?:${esc(ns)}:)?${esc(key)}\\1`, 'g'))) {
        const before = src.slice(Math.max(0, m.index - 40), m.index)
        const after = src.slice(m.index + m[0].length, m.index + m[0].length + 400)
        const call = /\b(?:t|i18n\.t|msg)\(\s*$/.test(before) && /^\s*,\s*\S/.test(after)
        const trans = /i18nKey=\s*\{?\s*$/.test(before) && /^[^>]*?\bvalues=\{/.test(after)
        if (!call && !trans) out.push(`${id}@${r}`)
      }
    }
  }
  return out
}

describe('S7 · a line with a suffix reaches the page only through the gate', () => {
  const files = sources()
  const found = gateViolations(liveWeb(), files, (f) => readFileSync(f, 'utf8'))

  it('every way around the post-processor is named (TR resource reads, postProcess overrides, bare keys, calls without values)', () => {
    expect(found.filter((v) => !GATE_EXCEPTIONS[v])).toEqual([])
  })

  it('no stale exception: each named one still matches what the code does', () => {
    expect(Object.keys(GATE_EXCEPTIONS).filter((e) => !found.includes(e))).toEqual([])
  })

  it('the guard bites (synthetic): a bare key, a call without values and a resource read are found; t(key, values) is not', () => {
    const live = new Map([['w:k', "{{n}}'e"]])
    const fake = (s: string) => () => s
    const at = (s: string) => gateViolations(live, [join(ROOT, 'src/x.tsx')], fake(s))
    expect(at("t('w:k', { n })")).toEqual([])
    expect(at('<Trans t={t} i18nKey="k" values={{ n }} />')).toEqual([])
    expect(at("msg('w:k', { n: 3 })")).toEqual([])
    expect(at("t('w:k')")).toEqual(['w:k@src/x.tsx'])
    expect(at("const K = 'k'")).toEqual(['w:k@src/x.tsx'])
    expect(at('resources.tr.w')).toEqual(['src/x.tsx'])
    expect(at("i18n.t('a', { postProcess: [] })")).toEqual(['postProcess@src/x.tsx'])
  })
})
