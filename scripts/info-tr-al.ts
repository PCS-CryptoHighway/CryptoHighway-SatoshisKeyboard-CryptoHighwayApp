// Info sheets from the server, the one home of their text (WEB-MIMARI-NOTU §5.3, §9 D1).
//
// Reads the server SK content catalog READ-ONLY, straight from git (`git show <ref>:<path>`,
// no checkout, no fetch, nothing written in the server repo), and writes:
//   src/i18n/en/info.json          every sheet's text, flat keys `<id>.<field>`, + `sheet.*` labels
//   src/i18n/tr/info.json          approved Turkish only (server `info-tr/`, status `onayli`)
//   src/i18n/tr-pending.json       the `info` entry: English keys with no approved Turkish (counted, never hidden)
//   src/content/info/structure.json  id -> { group, chain, decisionRef } (types the ids, drives the sheet)
//   src/content/info/source.json   where it came from: server commit, manifest, counts, pending by reason
//
// Idempotent: the output depends only on the server commit and the two web input files
// (web-overrides.json, sheet-labels.json). Re-run it whenever the server catalog moves
// (e.g. after the M2 content branch merges); a second run changes nothing.
//
// Usage:  node scripts/info-tr-al.ts            write
//         node scripts/info-tr-al.ts --check    write nothing, exit 1 if the files are stale
// Env:    SK_SERVER_DIR (default ../Server) · SK_SERVER_REF (default origin/sk)
// Exit:   0 ok · 1 stale (--check) or inconsistent server data · 2 not measured (server unreadable)
//
// The server's UI-string manifest (src/content/sk/index.json, S-A2) is used when the ref has it:
// the sheet labels take their Turkish from the group it names. Without it those labels stay pending.

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

type Chain = 'on-chain' | 'off-chain' | 'both'
type ServerPage = {
  baslik: string
  zincir: Chain
  nedir: string
  nasil: string[]
  prototip: string
  urun: string
  urunKarari?: boolean
  kararRef: string
  dengeler?: string[]
}
type ServerPageTr = { baslik?: string; nedir?: string; nasil?: string[]; prototip?: string; dengeler?: string[] }
type Field = 'title' | 'what' | 'how' | 'connects.product' | 'connects.here' | 'tradeoffs'
type WebText = Partial<Record<Field, string | string[]>>

const ROOT = resolve(import.meta.dirname, '..')
const SERVER_DIR = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SERVER_REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const CHECK = process.argv.includes('--check')

const INFO_DIR = 'src/content/sk/info'
const INFO_TR_DIR = 'src/content/sk/info-tr'
const MANIFEST = 'src/content/sk/index.json'

function notMeasured(message: string): never {
  console.error(`info-tr-al: NOT MEASURED - ${message}`)
  process.exit(2)
}

function git(args: string[]): string {
  return execFileSync('git', ['-C', SERVER_DIR, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] })
}

function show<T>(path: string): T {
  return JSON.parse(git(['show', `${commit}:${path}`])) as T
}

function has(path: string): boolean {
  try {
    git(['cat-file', '-e', `${commit}:${path}`])
    return true
  } catch {
    return false
  }
}

function list(dir: string): string[] {
  return git(['ls-tree', '--name-only', `${commit}`, `${dir}/`])
    .split('\n')
    .filter(Boolean)
    .map((p) => p.slice(dir.length + 1))
    .sort()
}

if (!existsSync(join(SERVER_DIR, '.git'))) notMeasured(`no server repo at SK_SERVER_DIR (${process.env.SK_SERVER_DIR ? 'set' : 'default ../Server'})`)
let commit: string
try {
  commit = git(['rev-parse', '--verify', `${SERVER_REF}^{commit}`]).trim()
} catch {
  notMeasured(`server ref ${SERVER_REF} not found (fetch it in the server repo first; this script never fetches)`)
}
const commitDate = git(['show', '-s', '--format=%cI', commit]).trim()

// ---- server catalog --------------------------------------------------------------------------

type InfoIndex = {
  sayfa: number
  grup: number
  dil: string
  elYazisi?: { grup: string[]; sayfa: number }
  tr?: { durum: string; onayli: string[]; bekleyen: string[] }
}
const index = show<InfoIndex>(`${INFO_DIR}/index.json`)
if (index.dil !== 'en') notMeasured(`${INFO_DIR}/index.json says dil=${index.dil}, expected en`)

// The server index counts what its extractor writes (`sayfa`, `grup`) and names hand-written groups
// apart (`elYazisi`). A group written by hand without that marker is counted nowhere; it is named
// here with the commit that showed it. Narrow and self-closing: once the server names it in
// `elYazisi`, the check below fails until the entry is removed.
const OUTSIDE_INDEX: Record<string, string> = {
  btcfall: 'Server f4a69b82 (BTC Fall info pages) — hand-written without kaynak "el"; index tr.bekleyen names it',
}

const problems: string[] = []
const groupFiles = list(INFO_DIR).filter((f) => f.endsWith('.icerik.json'))
const pages = new Map<string, { group: string; page: ServerPage }>()
const pagesPerGroup = new Map<string, number>()
for (const file of groupFiles) {
  const g = show<{ grup: string; dil: string; sayfalar: Record<string, ServerPage> }>(`${INFO_DIR}/${file}`)
  for (const [id, page] of Object.entries(g.sayfalar)) {
    if (pages.has(id)) problems.push(`page ${id} appears in two groups`)
    pages.set(id, { group: g.grup, page })
  }
  pagesPerGroup.set(g.grup, Object.keys(g.sayfalar).length)
}
const handGroups = new Set(index.elYazisi?.grup ?? [])
const ledger = new Set([...(index.tr?.onayli ?? []), ...(index.tr?.bekleyen ?? [])])
const outside = [...pagesPerGroup.keys()].filter((g) => g in OUTSIDE_INDEX)
for (const g of outside) {
  if (handGroups.has(g)) problems.push(`group ${g} is now in the index (elYazisi): remove it from OUTSIDE_INDEX`)
  if (!ledger.has(g)) problems.push(`group ${g} is outside the index count and not named in its tr ledger`)
}
for (const g of handGroups) if (!pagesPerGroup.has(g)) problems.push(`index names hand-written group ${g}, no file holds it`)
const sum = (groups: string[]) => groups.reduce((n, g) => n + pagesPerGroup.get(g)!, 0)
const handFound = [...pagesPerGroup.keys()].filter((g) => handGroups.has(g))
const counted = [...pagesPerGroup.keys()].filter((g) => !handGroups.has(g) && !(g in OUTSIDE_INDEX))
if (sum(counted) !== index.sayfa) problems.push(`index says ${index.sayfa} pages, extractor group files hold ${sum(counted)}`)
if (counted.length !== index.grup) problems.push(`index says ${index.grup} groups, found ${counted.length} extractor files`)
if (index.elYazisi && sum(handFound) !== index.elYazisi.sayfa) problems.push(`index says ${index.elYazisi.sayfa} hand-written pages, files hold ${sum(handFound)}`)

const trFiles = has(INFO_TR_DIR) ? list(INFO_TR_DIR).filter((f) => f.endsWith('.json')) : []
const trGroups = new Map<string, { durum: string; sayfalar: Record<string, ServerPageTr> }>()
for (const file of trFiles) {
  const g = show<{ grup: string; dil: string; durum: string; sayfalar: Record<string, ServerPageTr> }>(`${INFO_TR_DIR}/${file}`)
  if (g.dil !== 'tr') problems.push(`${file} says dil=${g.dil}`)
  trGroups.set(g.grup, g)
}
const approved = new Set(index.tr?.onayli ?? [])
const waiting = new Set(index.tr?.bekleyen ?? [])

// ---- server UI-string manifest (S-A2) ---------------------------------------------------------

type Manifest = { i18n?: { bicim?: { kutuphane?: string; compatibilityJSON?: string; yol?: string; anahtar?: string }; diller?: string[] } }
const manifestPresent = has(MANIFEST)
const manifest = manifestPresent ? show<Manifest>(MANIFEST) : null
const uiPath = manifest?.i18n?.bicim?.yol // e.g. "src/content/sk/i18n/<dil>/<grup>.json"
if (manifest) {
  const b = manifest.i18n?.bicim
  if (b?.kutuphane !== 'i18next') problems.push(`manifest i18n library is ${b?.kutuphane}, expected i18next`)
  if (b?.compatibilityJSON !== 'v4') problems.push(`manifest compatibilityJSON is ${b?.compatibilityJSON}, expected v4`)
  if (!/keySeparator:\s*false/.test(b?.anahtar ?? '')) problems.push('manifest keys are not flat (keySeparator false)')
  if (!uiPath) problems.push('manifest has no i18n.bicim.yol')
}
const uiGroups = new Map<string, Record<string, string>>()
function uiString(lang: string, ref: string): string | undefined {
  if (!uiPath) return undefined
  const [group, key] = ref.split(':') as [string, string]
  const cacheKey = `${lang}/${group}`
  if (!uiGroups.has(cacheKey)) {
    const path = uiPath.replace('<dil>', lang).replace('<grup>', group)
    uiGroups.set(cacheKey, has(path) ? show<Record<string, string>>(path) : {})
  }
  return uiGroups.get(cacheKey)![key]
}

// ---- web inputs ------------------------------------------------------------------------------

const readJson = <T>(rel: string): T => JSON.parse(readFileSync(join(ROOT, rel), 'utf8')) as T
const overrides = readJson<{ pages: Record<string, WebText> }>('src/content/info/web-overrides.json').pages
const labels = readJson<{ labels: Record<string, { en: string; server?: string }> }>('src/content/info/sheet-labels.json').labels
for (const id of Object.keys(overrides)) if (!pages.has(id)) problems.push(`web override for ${id}, which the server does not have`)

// ---- build -----------------------------------------------------------------------------------

const en: Record<string, string> = {}
const tr: Record<string, string> = {}
const pending: Record<string, string[]> = {} // reason -> keys
const addPending = (reason: string, key: string) => (pending[reason] ??= []).push(key)

function put(key: string, enValue: string, trValue: string | undefined, reasonIfMissing: string) {
  en[key] = enValue
  if (trValue !== undefined && trValue.trim() !== '') tr[key] = trValue
  else addPending(reasonIfMissing, key)
}

const structure: Record<string, { group: string; chain: Chain; decisionRef: string }> = {}

for (const [id, { group, page }] of pages) {
  structure[id] = { group, chain: page.zincir, decisionRef: page.kararRef }
  const trGroup = trGroups.get(group)
  const groupApproved = trGroup?.durum === 'onayli' && approved.has(group) && !waiting.has(group)
  if (trGroup && (trGroup.durum === 'onayli') !== approved.has(group)) problems.push(`group ${group}: file status ${trGroup.durum} disagrees with index`)
  const trPage = groupApproved ? trGroup!.sayfalar[id] : undefined
  const groupReason = !trGroup
    ? `no tr file (group ${group})`
    : !groupApproved
      ? `tr ${trGroup.durum} (group ${group})`
      : trPage
        ? 'tr field missing'
        : 'tr page missing'
  const ov = overrides[id] ?? {}

  const serverText: Record<Field, string | string[] | undefined> = {
    title: page.baslik,
    what: page.nedir,
    how: page.nasil,
    'connects.product': page.urun,
    'connects.here': page.prototip,
    tradeoffs: page.dengeler,
  }
  const trText: Record<Field, string | string[] | undefined> = {
    title: trPage?.baslik,
    what: trPage?.nedir,
    how: trPage?.nasil,
    'connects.product': undefined, // the server never translates the product line: it is a decision (urunKarari), not copy
    'connects.here': trPage?.prototip,
    tradeoffs: trPage?.dengeler,
  }

  for (const field of ['title', 'what', 'how', 'connects.product', 'connects.here', 'tradeoffs'] as const) {
    const overridden = field in ov
    const value = overridden ? ov[field] : serverText[field]
    if (value === undefined) continue
    const reason = overridden
      ? 'web override (W3-fiyat price path · K9 crowd)'
      : field === 'connects.product'
        ? 'product line is a decision, not translated (server urunKarari)'
        : groupReason
    const trValue = overridden ? undefined : trText[field]
    if (Array.isArray(value)) {
      const trList = Array.isArray(trValue) && trValue.length === value.length ? trValue : undefined
      if (!overridden && trPage && trValue !== undefined && !trList) problems.push(`${id}.${field}: TR has ${Array.isArray(trValue) ? trValue.length : 'no'} lines, EN ${value.length}`)
      value.forEach((line, i) => put(`${id}.${field}.${i}`, line, trList?.[i], trPage && !trList && !overridden ? `tr line count differs (${id})` : reason))
    } else {
      put(`${id}.${field}`, value, typeof trValue === 'string' ? trValue : undefined, reason)
    }
  }
}

for (const [name, label] of Object.entries(labels)) {
  const trValue = label.server ? uiString('tr', label.server) : undefined
  const reason = !label.server ? 'sheet label with no server twin' : manifestPresent ? `server ${label.server} missing` : 'sheet label: server manifest not on this ref yet (S-A2)'
  put(`sheet.${name}`, label.en, trValue, reason)
}

// Placeholders must match (i18next {{x}}); a server text that happens to contain {{ would break interpolation.
const holes = (s: string) => [...s.matchAll(/\{\{\s*([^}\s]+)\s*\}\}/g)].map((m) => m[1]).sort().join(',')
for (const [k, v] of Object.entries(tr)) if (holes(v) !== holes(en[k]!)) problems.push(`placeholders differ in ${k}`)
for (const [k, v] of Object.entries(en)) if (/\$t\(/.test(v) && !k.startsWith('sheet.')) problems.push(`${k} contains $t( (i18next nesting)`)

if (problems.length > 0) {
  console.error('info-tr-al: server data is inconsistent, nothing written:\n  ' + problems.join('\n  '))
  process.exit(1)
}

// ---- write -----------------------------------------------------------------------------------

const pendingKeys = Object.values(pending).flat()
const pendingFilePath = 'src/i18n/tr-pending.json'
const pendingFile = existsSync(join(ROOT, pendingFilePath)) ? readJson<Record<string, string[]>>(pendingFilePath) : {}
pendingFile.info = [...pendingKeys].sort()
const pendingOut: Record<string, string[]> = {}
for (const ns of Object.keys(pendingFile).sort()) pendingOut[ns] = pendingFile[ns]!

const source = {
  note: 'Generated by scripts/info-tr-al.ts from the server SK content catalog. Do not edit; re-run the script.',
  server: { ref: SERVER_REF, commit, commitDate, info: INFO_DIR, infoTr: INFO_TR_DIR },
  manifest: manifestPresent ? { path: MANIFEST, present: true, uiPath } : { path: MANIFEST, present: false },
  pages: pages.size,
  groups: groupFiles.length,
  handWrittenGroups: handFound.sort(),
  outsideIndex: Object.fromEntries(outside.sort().map((g) => [g, OUTSIDE_INDEX[g]])),
  trApprovedGroups: [...approved].sort(),
  trWaitingGroups: [...waiting].sort(),
  overridden: Object.fromEntries(Object.entries(overrides).map(([id, t]) => [id, Object.keys(t)])),
  keys: { en: Object.keys(en).length, tr: Object.keys(tr).length, pending: pendingKeys.length },
  pendingByReason: Object.fromEntries(Object.entries(pending).map(([r, k]) => [r, k.length]).sort(([a], [b]) => String(a).localeCompare(String(b)))),
}

const outputs: Array<[string, unknown]> = [
  ['src/i18n/en/info.json', en],
  ['src/i18n/tr/info.json', tr],
  [pendingFilePath, pendingOut],
  ['src/content/info/structure.json', structure],
  ['src/content/info/source.json', source],
]

let stale = 0
for (const [rel, data] of outputs) {
  const text = JSON.stringify(data, null, 2) + '\n'
  const path = join(ROOT, rel)
  const current = existsSync(path) ? readFileSync(path, 'utf8') : null
  if (current === text) continue
  stale++
  if (CHECK) console.error(`info-tr-al: stale ${rel}`)
  else writeFileSync(path, text)
}

console.info(
  `info-tr-al: server ${SERVER_REF} @ ${commit.slice(0, 8)} · manifest ${manifestPresent ? 'present' : 'absent'} · ` +
    `${pages.size} pages · EN ${source.keys.en} · TR ${source.keys.tr} · pending ${source.keys.pending} · ` +
    `${CHECK ? `${stale} stale` : `${stale} file(s) written`}`,
)
for (const [reason, n] of Object.entries(source.pendingByReason)) console.info(`  pending ${n}: ${reason}`)
if (CHECK && stale > 0) process.exit(1)
