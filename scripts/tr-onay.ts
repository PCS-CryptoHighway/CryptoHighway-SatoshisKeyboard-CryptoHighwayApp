// Turkish approval for one web namespace. A key gets Turkish only when an approved source
// already ships the same English line, the sources agree on one Turkish line, and that line
// passes the three machine checks (numbers, structure, negation; scripts/lib/tr-denetim.ts).
// Everything else stays in tr-pending.json and falls back to English: nothing is invented.
//
// Approved sources, all read-only (git show, no checkout, no fetch):
//   web     this repo's own src/i18n/tr/*.json (other namespaces, keys not pending)
//   ios2    the 2.0 iOS app, CryptoHighway/Localization/{en,tr}.lproj/*.strings   (SK_IOS_DIR ../IOS, SK_IOS_REF origin/sk)
//           and its *.stringsdict plural forms: each form `<key>_<category>` (one · other …), the only change being the
//           count placeholder `%@` / `%1$@` → i18next `{{count}}` (W-6: `p07.tahminGir`, EN Onay 199)
//   ios13   the shipped 1.3 iOS app, Localizable.strings    (SK_IOS13_DIR ~/Desktop/ch-repos/CryptoHighwayIOS, HEAD)
//   server  the Server SK UI catalog, src/content/sk/i18n    (SK_SERVER_DIR ../Server, SK_SERVER_I18N_REF origin/sk)
// Match: the same English text, or an all-capitals English line that is the capitals of an
// approved line (its Turkish then takes Turkish capitals, İ). Context rejects are listed below
// with their reason, so a reader sees every refusal.
//
// X158: a line already in tr/<ns>.json is never removed or rewritten — the catalog is the record of approval (many
// readings approved lines no source carries; scripts/lib/tr-onay-plan.ts). --write only adds Turkish for keys that
// have none and moves keys out of pending; a line it would remove or change is listed and nothing is written.
//
// Usage:  node scripts/tr-onay.ts <namespace>           report only (a dry run: what --write would add, keep, refuse)
//         node scripts/tr-onay.ts <namespace> --write   add the new lines to tr/<ns>.json, update the ns entry of tr-pending.json
//         node scripts/tr-onay.ts <namespace> --check   write nothing, exit 1 if the files differ from the result
// Exit:   0 ok · 1 stale (--check) or refused (--write would remove/change a line) · 2 not measured (a source is unreadable)

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { audit } from './lib/tr-denetim.ts'
import { plan, readingRecords } from './lib/tr-onay-plan.ts'

type Catalog = Record<string, string>
type Pair = { en: string; tr: string; source: string }

const ROOT = resolve(import.meta.dirname, '..')
const I18N = join(ROOT, 'src/i18n')
const NS = process.argv[2]
const WRITE = process.argv.includes('--write')
const CHECK = process.argv.includes('--check')

const IOS_DIR = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const IOS_REF = process.env.SK_IOS_REF ?? 'origin/sk'
const IOS13_DIR = resolve(process.env.SK_IOS13_DIR ?? join(homedir(), 'Desktop/ch-repos/CryptoHighwayIOS'))
const SERVER_DIR = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
// origin/sk-i18n is gone (the UI catalog lives on the Server's sk branch); X158 points the default at origin/sk.
const SERVER_REF = process.env.SK_SERVER_I18N_REF ?? 'origin/sk'

// Candidates a reader turned down because the source line plays a different role here.
const CONTEXT_REJECT: Record<string, Record<string, string>> = {}

function notMeasured(message: string): never {
  console.error(`tr-onay: NOT MEASURED - ${message}`)
  process.exit(2)
}

function show(dir: string, ref: string, path: string): string {
  try {
    return execFileSync('git', ['-C', dir, 'show', `${ref}:${path}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
  } catch {
    notMeasured(`${dir} ${ref}:${path} is unreadable`)
  }
}

function lsTree(dir: string, ref: string, path: string): string[] {
  try {
    return execFileSync('git', ['-C', dir, 'ls-tree', '--name-only', ref, path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      .split('\n')
      .filter(Boolean)
  } catch {
    notMeasured(`${dir} ${ref}:${path} is unreadable`)
  }
}

function strings(text: string): Catalog {
  const out: Catalog = {}
  for (const m of text.matchAll(/^"((?:[^"\\]|\\.)*)"\s*=\s*"((?:[^"\\]|\\.)*)";/gm)) out[m[1]!] = m[2]!.replace(/\\"/g, '"').replace(/\\n/g, '\n')
  return out
}

// A .stringsdict plist → its plural forms as a flat catalog `<key>_<category>`, `%@` / `%N$@` → `{{count}}` (nothing else
// changes). A key whose format carries more than one plural variable is skipped (its forms do not map to one i18next key).
const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other']
type Plist = string | { [k: string]: Plist }
function plist(text: string): Plist {
  const tokens = [...text.matchAll(/<key>([\s\S]*?)<\/key>|<string>([\s\S]*?)<\/string>|<string\/>|<dict>|<\/dict>/g)]
  let i = 0
  const unxml = (v: string) => v.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  const dict = (): { [k: string]: Plist } => {
    const out: { [k: string]: Plist } = {}
    while (i < tokens.length) {
      const t = tokens[i++]!
      if (t[0] === '</dict>') return out
      if (t[1] === undefined) continue
      const v = tokens[i++]!
      out[unxml(t[1])] = v[0] === '<dict>' ? dict() : unxml(v[2] ?? '')
    }
    return out
  }
  while (i < tokens.length && tokens[i]![0] !== '<dict>') i++
  i++
  return dict()
}
function stringsdict(text: string): Catalog {
  const out: Catalog = {}
  const root = plist(text)
  if (typeof root === 'string') return out
  for (const [key, entry] of Object.entries(root)) {
    if (typeof entry === 'string') continue
    const vars = Object.values(entry).filter((v): v is { [k: string]: Plist } => typeof v !== 'string' && v.NSStringFormatSpecTypeKey === 'NSStringPluralRuleType')
    if (vars.length !== 1) continue
    for (const c of PLURAL_CATEGORIES) {
      const form = vars[0]![c]
      if (typeof form === 'string') out[`${key}_${c}`] = form.replace(/%(?:\d+\$)?@/g, '{{count}}')
    }
  }
  return out
}

function flat(value: unknown, prefix = '', out: Catalog = {}): Catalog {
  if (typeof value === 'string') out[prefix] = value
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) flat(v, prefix ? `${prefix}.${k}` : k, out)
  return out
}

function pairsOf(en: Catalog, tr: Catalog, source: string): Pair[] {
  return Object.entries(en).flatMap(([key, text]) => (tr[key] === undefined ? [] : [{ en: text, tr: tr[key]!, source: `${source}:${key}` }]))
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

function sources(pending: Record<string, string[]>): Pair[] {
  const out: Pair[] = []
  for (const file of lsTree(ROOT, 'HEAD', 'src/i18n/tr/')) {
    const ns = file.split('/').pop()!.replace(/\.json$/, '')
    if (ns === NS) continue
    const en = readJson<Catalog>(join(I18N, 'en', `${ns}.json`))
    const tr = { ...readJson<Catalog>(join(I18N, 'tr', `${ns}.json`)) }
    for (const key of pending[ns] ?? []) delete tr[key]
    out.push(...pairsOf(en, tr, `web ${ns}`))
  }
  for (const path of lsTree(IOS_DIR, IOS_REF, 'CryptoHighway/Localization/en.lproj/')) {
    if (!path.endsWith('.strings')) continue
    const name = path.split('/').pop()!
    out.push(...pairsOf(strings(show(IOS_DIR, IOS_REF, path)), strings(show(IOS_DIR, IOS_REF, path.replace('en.lproj', 'tr.lproj'))), `ios2 ${name}`))
  }
  for (const path of lsTree(IOS_DIR, IOS_REF, 'CryptoHighway/Localization/en.lproj/')) {
    if (!path.endsWith('.stringsdict')) continue
    const name = path.split('/').pop()!
    out.push(...pairsOf(stringsdict(show(IOS_DIR, IOS_REF, path)), stringsdict(show(IOS_DIR, IOS_REF, path.replace('en.lproj', 'tr.lproj'))), `ios2 ${name}`))
  }
  const ios13 = 'CryptoHighway/Localization/%s.lproj/Localizable.strings'
  out.push(...pairsOf(strings(show(IOS13_DIR, 'HEAD', ios13.replace('%s', 'en'))), strings(show(IOS13_DIR, 'HEAD', ios13.replace('%s', 'tr'))), 'ios13'))
  for (const path of lsTree(SERVER_DIR, SERVER_REF, 'src/content/sk/i18n/en/')) {
    const group = path.split('/').pop()!.replace(/\.json$/, '')
    if (group === 'pending') continue
    const en = flat(JSON.parse(show(SERVER_DIR, SERVER_REF, path)))
    const tr = flat(JSON.parse(show(SERVER_DIR, SERVER_REF, path.replace('/en/', '/tr/'))))
    out.push(...pairsOf(en, tr, `server ${group}`))
  }
  return out
}

type Row = { key: string; en: string; tr?: string; why: string; from: string[] }

function decide(en: Catalog, pairs: Pair[]): Row[] {
  const exact = new Map<string, Pair[]>()
  const caps = new Map<string, Pair[]>()
  for (const p of pairs) {
    exact.set(p.en, [...(exact.get(p.en) ?? []), p])
    const upper = p.en.toLocaleUpperCase('en')
    const capital: Pair = { en: upper, tr: p.tr.toLocaleUpperCase('tr'), source: `${p.source} (capitals)` }
    caps.set(upper, [...(caps.get(upper) ?? []), capital])
  }
  return Object.entries(en).map(([key, text]) => {
    const isCaps = /\p{L}/u.test(text) && text === text.toLocaleUpperCase('en')
    const found = exact.get(text) ?? (isCaps ? caps.get(text) : undefined) ?? []
    const from = found.map((p) => p.source)
    const candidates = [...new Set(found.map((p) => p.tr))]
    if (candidates.length === 0) return { key, en: text, why: 'no approved source', from }
    if (candidates.length > 1) return { key, en: text, why: `${candidates.length} candidates: ${candidates.join(' | ')}`, from }
    const tr = candidates[0]!
    const rejected = CONTEXT_REJECT[NS!]?.[key]
    if (rejected) return { key, en: text, why: `context: ${rejected}`, from }
    const verdict = audit(text, tr)
    if (!verdict.ok) return { key, en: text, why: `audit: ${verdict.reason}`, from }
    return { key, en: text, tr, why: 'approved', from }
  })
}

if (!NS) notMeasured('usage: node scripts/tr-onay.ts <namespace> [--write|--check]')
const enFile = join(I18N, 'en', `${NS}.json`)
if (!existsSync(enFile)) notMeasured(`${enFile} not found`)

const pendingPath = join(I18N, 'tr-pending.json')
const pending = readJson<Record<string, string[]>>(pendingPath)
const en = readJson<Catalog>(enFile)
const rows = decide(en, sources(pending))

for (const r of rows) {
  const tag = r.tr ? 'OK ' : '-- '
  console.log(`${tag}${r.key.padEnd(26)} ${JSON.stringify(r.en).slice(0, 48).padEnd(48)} ${r.tr ? `→ ${r.tr}` : r.why}`)
  if (r.from.length) console.log(`     from ${[...new Set(r.from)].slice(0, 6).join(' · ')}${r.from.length > 6 ? ` · +${r.from.length - 6}` : ''}`)
}
const approved = rows.filter((r) => r.tr)
console.log(`tr-onay ${NS}: ${rows.length} EN keys, ${approved.length} approved, ${rows.length - approved.length} pending`)

const trPath = join(I18N, 'tr', `${NS}.json`)
const existing = existsSync(trPath) ? readJson<Catalog>(trPath) : {}
const KARNE = join(ROOT, 'karne/web')
const records = readingRecords(
  (existsSync(KARNE) ? readdirSync(KARNE) : [])
    .filter((d) => existsSync(join(KARNE, d, 'okuma.json')))
    .map((d) => ({ name: d, text: readFileSync(join(KARNE, d, 'okuma.json'), 'utf8') })),
)
const ledgerPath = join(I18N, 'tr-onaysiz.json')
const ledger = existsSync(ledgerPath) ? (readJson<Record<string, string[]>>(ledgerPath)[NS] ?? []) : []
const p = plan(existing, rows, records, NS, ledger)

for (const k of p.kept) console.log(`KEEP ${k.key.padEnd(26)} ${JSON.stringify(k.tr).slice(0, 48).padEnd(48)} ${k.note}`)
for (const a of p.added) console.log(`ADD  ${a.key.padEnd(26)} → ${a.tr}`)
for (const d of p.drops) console.log(`DROP ${d.key.padEnd(26)} ${JSON.stringify(d.tr).slice(0, 48).padEnd(48)} ${d.why}`)
for (const c of p.changes) console.log(`CHANGE ${c.key.padEnd(24)} ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`)
console.log(`tr-onay ${NS} --write would: add ${p.added.length} · keep ${Object.keys(existing).length - p.drops.length} (of them ${p.kept.length} not from a matcher source) · remove ${p.drops.length} · change ${p.changes.length} · leave pending ${p.pending.length}`)

// An emptied namespace keeps its `[]` entry (tr-pending.json lists every namespace that ever waited; tests read it).
const pendingOut = { ...pending }
if (p.pending.length || NS in pending) pendingOut[NS] = p.pending

// Unchanged lines keep their file byte for byte (some catalogs keep a hand-made order or layout).
const trText = p.added.length || !existsSync(trPath) ? `${JSON.stringify(p.tr, null, 2)}\n` : readFileSync(trPath, 'utf8')
const pendingText = `${JSON.stringify(pendingOut, null, 2)}\n`

if (CHECK) {
  const stale = [trPath, pendingPath].filter((f, i) => (existsSync(f) ? readFileSync(f, 'utf8') : '') !== [trText, pendingText][i])
  if (stale.length) {
    console.error(`tr-onay: stale ${stale.join(', ')}`)
    process.exit(1)
  }
} else if (WRITE) {
  if (p.drops.length || p.changes.length) {
    console.error(`tr-onay: REFUSED - --write would remove ${p.drops.length} and change ${p.changes.length} approved line(s) in tr/${NS}.json (listed above as DROP / CHANGE). Nothing written; edit those lines by hand.`)
    process.exit(1)
  }
  if (trText !== (existsSync(trPath) ? readFileSync(trPath, 'utf8') : '')) writeFileSync(trPath, trText)
  if (pendingText !== readFileSync(pendingPath, 'utf8')) writeFileSync(pendingPath, pendingText)
  console.log(`wrote ${trPath} (+${p.added.length}) and ${pendingPath}`)
}
