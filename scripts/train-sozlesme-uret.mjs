#!/usr/bin/env node
// The Train contract, generated from the Server (X81, RN X66 precedent; TRAIN-ESLIK K6). src/api/train-sozlesme.ts is
// this script's output: the enums, the error codes and every endpoint schema of train.schema.ts as a TS type plus a
// runtime shape (`readShape`), so a field name the Server renames breaks tsc here instead of a screen (W-P, Blok 574).
// Source, read-only through git: src/features/sk-train/train.schema.ts (+ the files it imports, bundled with the
// Server's own esbuild and zod) · kalip.arayuz.ts TRAIN_HATA_HTTP · prisma/schema.prisma SkTrainTurDurum, SkTrainSeferDurum.
// Usage:  node scripts/train-sozlesme-uret.mjs [--check]
// Env:    SK_SERVER_DIR (default ../Server) · SK_SERVER_REF (default the commit in src/content/info/source.json)
// Exit:   0 equal or written · 1 differs (--check) or cannot parse · 2 not measured (server unreadable)
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const REF = process.env.SK_SERVER_REF ?? JSON.parse(readFileSync(join(ROOT, 'src/content/info/source.json'), 'utf8')).server.commit
const OUT = join(ROOT, 'src/api/train-sozlesme.ts')
const SCHEMA = 'src/features/sk-train/train.schema.ts'
const ARAYUZ = 'src/features/sk-train/kalip.arayuz.ts'
const fail = (msg, code) => {
  console.error(msg)
  process.exit(code)
}
const gitShow = (path) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
const show = (path) => {
  try {
    return gitShow(path)
  } catch {
    return fail(`train-sozlesme: not measured, no ${path} at ${SERVER} @ ${REF}`, 2)
  }
}
const array = (src, name) => {
  const m = new RegExp(`export const ${name} = \\[([^\\]]*)\\] as const`).exec(src)
  const out = m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []
  return out.length ? out : fail(`train-sozlesme: cannot parse ${name}`, 1)
}
const prismaEnum = (src, name) => {
  const m = new RegExp(`^enum ${name} \\{\\n([\\s\\S]*?)^\\}`, 'm').exec(src)
  const out = m ? [...m[1].matchAll(/^\s+([A-Z_]+)\s*$/gm)].map((x) => x[1]) : []
  return out.length ? out : fail(`train-sozlesme: cannot parse ${name}`, 1)
}
const line = (name, values) => `export const ${name} = [${values.map((v) => `'${v}'`).join(', ')}] as const\n`
const arayuz = show(ARAYUZ)
const schema = show(SCHEMA)
const prisma = show('prisma/schema.prisma')

// ── the Server module, executed: bundled from git (never the working tree), zod resolved from the Server's node_modules
const esbuildPath = join(SERVER, 'node_modules/esbuild/lib/main.js')
if (!existsSync(esbuildPath) || !existsSync(join(SERVER, 'node_modules/zod'))) fail(`train-sozlesme: not measured, no esbuild/zod in ${SERVER}/node_modules`, 2)
const { build } = await import(pathToFileURL(esbuildPath).href)
const inGit = (p) => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${REF}:${p}`], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const fromGit = {
  name: 'git',
  setup(b) {
    b.onResolve({ filter: /^git:/ }, (a) => ({ path: a.path.slice(4), namespace: 'git' }))
    b.onResolve({ filter: /^\./, namespace: 'git' }, (a) => {
      const base = posix.normalize(posix.join(posix.dirname(a.importer), a.path))
      const hit = [`${base}.ts`, `${base}/index.ts`, base].find(inGit)
      return hit ? { path: hit, namespace: 'git' } : { errors: [{ text: `not in git: ${base}` }] }
    })
    b.onLoad({ filter: /.*/, namespace: 'git' }, (a) => ({ contents: gitShow(a.path), loader: a.path.endsWith('.json') ? 'json' : 'ts', resolveDir: SERVER }))
  },
}
const tmp = mkdtempSync(join(tmpdir(), 'train-sozlesme-'))
let mod
try {
  const r = await build({
    stdin: { contents: `export * from 'git:${SCHEMA}'\nexport { TRAIN_HATA_HTTP } from 'git:${ARAYUZ}'\n`, loader: 'ts', resolveDir: SERVER },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    external: ['@prisma/client'],
    nodePaths: [join(SERVER, 'node_modules')],
    plugins: [fromGit],
    logLevel: 'silent',
  })
  const file = join(tmp, 'schema.mjs')
  writeFileSync(file, r.outputFiles[0].text)
  mod = await import(pathToFileURL(file).href)
} catch (e) {
  fail(`train-sozlesme: cannot build ${SCHEMA} @ ${REF}: ${e.message}`, 1)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

// ── which schemas: the endpoint family (§3.4 «(2)»), from TrainHataKoduSemasi on, in the file's order
const order = [...schema.matchAll(/^export const (\w+Semasi)\b/gm)].map((m) => m[1])
const from = order.indexOf('TrainHataKoduSemasi')
if (from < 0) fail('train-sozlesme: cannot find TrainHataKoduSemasi', 1)
const names = order.slice(from).filter((n) => mod[n]?._def)
const KEY = /^[A-Za-z_$][\w$]*$/
const byObject = new Map(names.map((n) => [mod[n], n.replace(/Semasi$/, '')]))

// A shape: 's' text · 'n' finite number · 'i' integer · 'b' boolean · 'z' null · 'u' anything
// ['e', …] enum (a value this build doesn't know yet is kept: iOS SKHosgoruluSayim) · ['l', v] literal · ['a', S] list
// ['N', S] or null · ['r', S] record · ['U', [S…]] union · ['D', key, [S…]] tagged union · ['t', [S…]] tuple
// ['o', {k: S}, [optional keys]] object (unknown keys are ignored: a newer Server may add one) · ['@', name] another schema
const walk = (s, root, tag) => {
  const named = byObject.get(s)
  if (named && s !== root) return { shape: ['@', named], type: named }
  const d = s._def
  const opt = (x) => walk(x, root)
  switch (d.typeName) {
    case 'ZodString':
      return { shape: 's', type: 'string' }
    case 'ZodNumber':
      return d.checks.some((c) => c.kind === 'int') ? { shape: 'i', type: 'number' } : { shape: 'n', type: 'number' }
    case 'ZodBoolean':
      return { shape: 'b', type: 'boolean' }
    case 'ZodNull':
      return { shape: 'z', type: 'null' }
    case 'ZodUnknown':
    case 'ZodAny':
      return { shape: 'u', type: 'unknown' }
    case 'ZodLiteral':
      return { shape: ['l', d.value], type: JSON.stringify(d.value) }
    case 'ZodEnum': {
      const u = d.values.map((v) => JSON.stringify(v)).join(' | ')
      return { shape: ['e', ...d.values], type: tag ? u : `Tolerant<${u}>` }
    }
    case 'ZodArray':
      return { shape: ['a', opt(d.type).shape], type: `Array<${opt(d.type).type}>` }
    case 'ZodNullable': {
      const w = opt(d.innerType)
      return { shape: ['N', w.shape], type: `${w.type} | null` }
    }
    case 'ZodRecord':
      return { shape: ['r', opt(d.valueType).shape], type: `Record<string, ${opt(d.valueType).type}>` }
    case 'ZodEffects':
      return walk(d.schema, root, tag)
    case 'ZodUnion': {
      const ws = d.options.map(opt)
      return { shape: ['U', ws.map((w) => w.shape)], type: ws.map((w) => `(${w.type})`).join(' | ') }
    }
    case 'ZodDiscriminatedUnion': {
      const ws = d.options.map((o) => objectOf(o, root, d.discriminator))
      return { shape: ['D', d.discriminator, ws.map((w) => w.shape)], type: ws.map((w) => `(${w.type})`).join(' | ') }
    }
    case 'ZodTuple': {
      const ws = d.items.map(opt)
      return { shape: ['t', ws.map((w) => w.shape)], type: `[${ws.map((w) => w.type).join(', ')}]` }
    }
    case 'ZodObject':
      return objectOf(s, root)
    default:
      return fail(`train-sozlesme: cannot read a ${d.typeName} (${byObject.get(root)})`, 1)
  }
}
function objectOf(s, root, tagKey) {
  if (s._def.typeName === 'ZodEffects') return objectOf(s._def.schema, root, tagKey)
  if (s._def.typeName !== 'ZodObject') return fail(`train-sozlesme: a tagged option is a ${s._def.typeName}`, 1)
  const fields = {}
  const optional = []
  const types = []
  for (const [k, v] of Object.entries(s._def.shape())) {
    let x = v
    let o = false
    while (x._def.typeName === 'ZodOptional' || x._def.typeName === 'ZodDefault') {
      o = true
      x = x._def.innerType
    }
    const w = walk(x, root, k === tagKey)
    fields[k] = w.shape
    if (o) optional.push(k)
    types.push(`${KEY.test(k) ? k : JSON.stringify(k)}${o ? '?' : ''}: ${w.type}`)
  }
  return { shape: ['o', fields, optional], type: `{ ${types.join('; ')} }` }
}

const enums = Object.entries(mod).filter(([k, v]) => /^[A-Z][A-Z0-9_]+$/.test(k) && Array.isArray(v) && v.length && v.every((x) => typeof x === 'string'))
enums.sort(([a], [b]) => schema.indexOf(`export const ${a} `) - schema.indexOf(`export const ${b} `))
const http = mod.TRAIN_HATA_HTTP
if (!http || typeof http !== 'object') fail('train-sozlesme: cannot read TRAIN_HATA_HTTP', 1)
const out = names.map((n) => ({ name: byObject.get(mod[n]), ...walk(mod[n], mod[n]) }))
// A shape as a TS literal: a field name stays a key (not a string), so the source scans read words, not wire names.
const lit = (x) =>
  Array.isArray(x) ? `[${x.map(lit).join(', ')}]` : x && typeof x === 'object' ? `{ ${Object.entries(x).map(([k, v]) => `${KEY.test(k) ? k : JSON.stringify(k)}: ${lit(v)}`).join(', ')} }` : JSON.stringify(x)

const READER = `
// ── the reader (the generator's fixed text): shape check only; the client computes nothing (KARAR 61) ──
type Shape = string | readonly unknown[]
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
function fits(s: Shape, v: unknown): boolean {
  if (typeof s === 'string') {
    if (s === 's') return typeof v === 'string'
    if (s === 'n') return typeof v === 'number' && Number.isFinite(v)
    if (s === 'i') return Number.isSafeInteger(v)
    if (s === 'b') return typeof v === 'boolean'
    if (s === 'z') return v === null
    return s === 'u'
  }
  const [k, a, b] = s as readonly [string, unknown, unknown]
  switch (k) {
    case 'e': return typeof v === 'string' && v !== ''
    case 'l': return v === a
    case 'a': return Array.isArray(v) && v.every((x) => fits(a as Shape, x))
    case 'N': return v === null || fits(a as Shape, v)
    case 'r': return isObj(v) && Object.values(v).every((x) => fits(a as Shape, x))
    case 'U': return (a as Shape[]).some((o) => fits(o, v))
    case 't': return Array.isArray(v) && v.length === (a as Shape[]).length && (a as Shape[]).every((o, i) => fits(o, v[i]))
    case '@': return fits(SHAPES[a as SchemaName], v)
    case 'D': return isObj(v) && (b as Shape[]).some((o) => fits(o, v) && tagOf(o, a as string, v[a as string]))
    case 'o': {
      if (!isObj(v)) return false
      const opt = b as string[]
      return Object.entries(a as Record<string, Shape>).every(([f, x]) => (v[f] === undefined ? opt.includes(f) : fits(x, v[f])))
    }
  }
  return false
}
// A tagged union picks its option by the tag's exact value (an unknown tag is a broken answer, not a guess).
function tagOf(o: Shape, key: string, value: unknown): boolean {
  const t = (o as readonly [string, Record<string, Shape>])[1][key]
  if (Array.isArray(t) && t[0] === 'l') return t[1] === value
  if (Array.isArray(t) && t[0] === 'e') return t.slice(1).includes(value)
  return false
}
/** The Server schema \`name\` (without «Semasi»), checked: the value itself when it fits, null when it doesn't. */
export function readShape<K extends SchemaName>(name: K, v: unknown): TrainSchemas[K] | null {
  return fits(SHAPES[name], v) ? (v as TrainSchemas[K]) : null
}

// ── a pattern's contract (src/api/train/<kalip>.ts): which Server schema each part of a lesson's answer is.
// visible = TurDto.gorunurDurum · preview = GET /sefer/:id/onizleme · previewQuery its query · decision = the karar body ·
// result = TurDto.sonuc · roundScorecard / scorecard = the round's and the campaign's karne · refusal = an error's details ·
// watch = the SeferDto field the pattern's watch rides on. A part a lesson doesn't have is absent (the honest «—»).
export type PatternPart = 'visible' | 'preview' | 'previewQuery' | 'decision' | 'result' | 'roundScorecard' | 'scorecard' | 'refusal'
export type PatternContract = {
  pattern: (typeof PATTERNS)[number]
  lessons: Readonly<Record<string, Readonly<Partial<Record<PatternPart, SchemaName>> & { watch?: keyof SeferDto }>>>
}
/** A typed reader of one schema: \`reader('RejimGorunurDurum')(round.visible)\` → RejimGorunurDurum | null. */
export const reader = <K extends SchemaName>(name: K) => (v: unknown): TrainSchemas[K] | null => readShape(name, v)
`

const text =
  "// GENERATED by scripts/train-sozlesme-uret.mjs: do not edit. The Server's order.\n" +
  line('PATTERNS', array(arayuz, 'TRAIN_KALIPLARI')) +
  line('LESSON_KINDS', array(schema, 'DERS_TURLERI')) +
  line('PLAYER_STATES', array(schema, 'OYUNCU_DERS_DURUMLARI')) +
  line('ROUND_STATES', prismaEnum(prisma, 'SkTrainTurDurum')) +
  line('CAMPAIGN_STATES', prismaEnum(prisma, 'SkTrainSeferDurum')) +
  `export const SERVER_REF = '${REF.slice(0, 8)}'\n` +
  `\n// ── the Server's error codes and their HTTP status (kalip.arayuz.ts TRAIN_HATA_HTTP)\n` +
  `export const TRAIN_ERRORS = { ${Object.entries(http).map(([k, v]) => `${k}: ${v}`).join(', ')} } as const\n` +
  `export type TrainErrorCode = keyof typeof TRAIN_ERRORS\n` +
  `\n// ── every exported string list of train.schema.ts, under the Server's name\n` +
  enums.map(([k, v]) => line(k, v)).join('') +
  `\n// ── the endpoint schemas (train.schema.ts family (2)), the Server's field names; an enum keeps unknown values\n` +
  `type Tolerant<T extends string> = T | (string & {})\n` +
  out.map((o) => `export type ${o.name} = ${o.type}\n`).join('') +
  `export type TrainSchemas = {\n${out.map((o) => `  ${o.name}: ${o.name}\n`).join('')}}\n` +
  `export type SchemaName = keyof TrainSchemas\n` +
  `const SHAPES: Record<SchemaName, Shape> = {\n${out.map((o) => `  ${o.name}: ${lit(o.shape)},\n`).join('')}}\n` +
  `export const SCHEMA_NAMES = Object.keys(SHAPES) as SchemaName[]\n` +
  READER

if (process.argv.includes('--check')) {
  let now = ''
  try {
    now = readFileSync(OUT, 'utf8')
  } catch {
    // no file: a difference
  }
  if (now !== text) fail('train-sozlesme: src/api/train-sozlesme.ts differs from the Server; run the script and read the diff', 1)
  console.log(`train-sozlesme: equal to the Server (${REF.slice(0, 8)})`)
} else {
  writeFileSync(OUT, text)
  console.log(`train-sozlesme: written (${REF.slice(0, 8)}, ${out.length} schemas, ${enums.length} lists)`)
}
