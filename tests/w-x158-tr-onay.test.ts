// X158 — `scripts/tr-onay.ts --write` no longer removes approved Turkish. Before, it rebuilt a namespace's catalog from
// its matcher alone: lines approved by an independent reading (Onay 154, 267, 278 …) that no matcher source carries
// were removed and pushed back to pending (on 2026-11-13, 4103 lines over every namespace; karne/web/w-x158/taban-olcum.txt).
//   P1 plan: an existing line is kept even with no source or a different source line; new keys get the source line;
//      the rest stay pending; a line whose EN key is gone is a drop; the guard sees every removed/changed line.
//   P2 reading records: `id` and `ns`+`key` rows, ONAY/DÜZELT only, the first reading named.
//   E1-E4 the tool itself, end to end, on a fixture root with fixture source repos (no network, no real repo):
//      E1 --write keeps a hand-approved line, adds the sourced one, leaves the rest pending, keeps `[]` entries.
//      E2 an existing line the source words differently is kept byte for byte.
//      E3 an orphan TR line (EN key gone): --write lists it, exits 1, writes nothing.
//      E4 the report run (dry run) writes nothing and names KEEP / ADD / DROP.
//      E5 a namespace with nothing left pending keeps its `[]` entry and both files byte for byte.
//   R1 today's tree: the dry run over every namespace removes 0 and changes 0; a real --write left `src` unchanged.
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { guard, plan, readingRecords, type Decided } from '../scripts/lib/tr-onay-plan'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')

const row = (key: string, en: string, tr?: string): Decided => ({ key, en, tr, why: tr ? 'approved' : 'no approved source', from: [] })

describe('P1 · plan', () => {
  const rows = [row('manual', 'Hand approved'), row('sourced', 'From a source', 'Kaynaktan'), row('differs', 'Worded', 'Kaynağın sözü'), row('same', 'Same', 'Aynı'), row('none', 'No source')]
  const existing = { manual: 'Elle onaylı', differs: 'Okumanın sözü', same: 'Aynı', orphan: 'Sahipsiz' }
  const p = plan(existing, rows, new Map([['demo:manual', 'tr-onay-267']]), 'demo', ['differs'])
  it('keeps every existing line, adds the sourced key, leaves the rest pending', () => {
    expect(p.tr).toEqual({ manual: 'Elle onaylı', differs: 'Okumanın sözü', same: 'Aynı', sourced: 'Kaynaktan' })
    expect(Object.keys(p.tr)).toEqual(['manual', 'differs', 'same', 'sourced']) // existing order first, then new
    expect(p.added).toEqual([{ key: 'sourced', tr: 'Kaynaktan' }])
    expect(p.pending).toEqual(['none'])
  })
  it('names why a line is kept: a reading, the unapproved ledger, a different source line', () => {
    expect(p.kept.map((k) => [k.key, k.note])).toEqual([
      ['manual', 'approved by reading tr-onay-267'],
      ['differs', 'unapproved ledger (tr-onaysiz.json), waiting for a reading; the source says «Kaynağın sözü» — not written'],
    ])
  })
  it('a line whose EN key is gone is a drop; the guard sees it as removed', () => {
    expect(p.drops.map((d) => d.key)).toEqual(['orphan'])
    expect(p.changes).toEqual([{ key: 'orphan', from: 'Sahipsiz', to: '' }])
  })
  it('without an orphan nothing is removed or changed', () => {
    const q = plan({ manual: 'Elle onaylı' }, rows)
    expect(q.drops).toEqual([])
    expect(q.changes).toEqual([])
    expect(q.kept[0]!.note).toBe('approved in the catalog (no matcher source carries it)')
  })
  it('the guard lists rewritten and removed lines', () => {
    expect(guard({ a: '1', b: '2', c: '3' }, { a: '1', b: 'x' })).toEqual([
      { key: 'b', from: '2', to: 'x' },
      { key: 'c', from: '3', to: '' },
    ])
  })
})

describe('P2 · reading records', () => {
  it('reads id and ns+key rows, ONAY/DÜZELT only, first reading wins', () => {
    const m = readingRecords([
      { name: 'r1', text: JSON.stringify({ satirlar: [{ id: 'a:x', hukum: 'ONAY' }, { ns: 'a', key: 'y', hukum: 'DÜZELT' }, { ns: 'a', key: 'z', hukum: 'SOR' }, { id: 'a:w' }] }) },
      { name: 'r2', text: JSON.stringify({ satirlar: [{ id: 'a:x', hukum: 'ONAY' }] }) },
    ])
    expect([...m]).toEqual([
      ['a:x', 'r1'],
      ['a:y', 'r1'],
      ['a:w', 'r1'],
    ])
  })
})

// ── E · the tool on a fixture ───────────────────────────────────────────────────────────────────────────────────────
const TMP = mkdtempSync(join(tmpdir(), 'w-x158-'))
afterAll(() => rmSync(TMP, { recursive: true, force: true }))
const git = (dir: string, ...args: string[]) => execFileSync('git', ['-C', dir, ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
function repo(dir: string, files: Record<string, string>) {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true })
    writeFileSync(join(dir, rel), text)
  }
  git(dir, 'init', '-q')
  git(dir, 'add', '-A')
  git(dir, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'fixture')
}
const strings = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `"${k}" = "${v}";`).join('\n')
const j = (o: unknown) => `${JSON.stringify(o, null, 2)}\n`
let n = 0
/** A fixture web root (the tool + src/i18n + a reading record) and three source repos; the iOS line is the source. */
function fixture(trDemo: Record<string, string>) {
  const k = join(TMP, `f${n++}`)
  const web = join(k, 'web')
  cpSync(join(ROOT, 'scripts/tr-onay.ts'), join(web, 'scripts/tr-onay.ts'))
  cpSync(join(ROOT, 'scripts/lib'), join(web, 'scripts/lib'), { recursive: true })
  repo(web, {
    'src/i18n/en/demo.json': j({ manual: 'Hand approved line', sourced: 'Open the terminal', differs: 'Close the position', none: 'Nobody has this' }),
    'src/i18n/tr/demo.json': j(trDemo),
    'src/i18n/en/other.json': j({ x: 'Other' }),
    'src/i18n/tr/other.json': j({ x: 'Öteki' }),
    'src/i18n/tr-pending.json': j({ demo: [], other: [] }),
    'src/i18n/tr-onaysiz.json': '{}\n',
    'karne/web/tr-onay-267/okuma.json': j({ satirlar: [{ ns: 'demo', key: 'manual', hukum: 'ONAY', tr: 'Elle onaylı satır' }] }),
  })
  repo(join(k, 'ios'), {
    'CryptoHighway/Localization/en.lproj/A.strings': strings({ 'a.open': 'Open the terminal', 'a.close': 'Close the position' }),
    'CryptoHighway/Localization/tr.lproj/A.strings': strings({ 'a.open': 'Terminali aç', 'a.close': 'Pozisyonu kapat' }),
  })
  repo(join(k, 'ios13'), {
    'CryptoHighway/Localization/en.lproj/Localizable.strings': strings({ q: 'Unrelated' }),
    'CryptoHighway/Localization/tr.lproj/Localizable.strings': strings({ q: 'İlgisiz' }),
  })
  repo(join(k, 'server'), { 'src/content/sk/i18n/en/g.json': j({ q: 'Unrelated too' }), 'src/content/sk/i18n/tr/g.json': j({ q: 'O da ilgisiz' }) })
  const run = (...args: string[]) =>
    spawnSync('node', ['scripts/tr-onay.ts', 'demo', ...args], {
      cwd: web,
      encoding: 'utf8',
      env: { ...process.env, SK_IOS_DIR: join(k, 'ios'), SK_IOS_REF: 'HEAD', SK_IOS13_DIR: join(k, 'ios13'), SK_SERVER_DIR: join(k, 'server'), SK_SERVER_I18N_REF: 'HEAD' },
    })
  const file = (rel: string) => readFileSync(join(web, rel), 'utf8')
  return { run, file }
}

describe('E · the tool, end to end on a fixture', () => {
  it('E1 --write keeps the hand-approved line, adds the sourced one, leaves the rest pending, keeps [] entries', () => {
    const f = fixture({ manual: 'Elle onaylı satır' })
    const r = f.run('--write')
    expect(r.status, r.stderr + r.stdout).toBe(0)
    expect(JSON.parse(f.file('src/i18n/tr/demo.json'))).toEqual({ manual: 'Elle onaylı satır', sourced: 'Terminali aç', differs: 'Pozisyonu kapat' })
    expect(JSON.parse(f.file('src/i18n/tr-pending.json'))).toEqual({ demo: ['none'], other: [] })
    expect(r.stdout).toMatch(/KEEP manual\s+"Elle onaylı satır"\s+approved by reading tr-onay-267/)
  })
  it('E2 an existing line the source words differently is kept byte for byte; an unchanged file is not rewritten', () => {
    const f = fixture({ manual: 'Elle onaylı satır', sourced: 'Terminali aç', differs: 'Pozisyonu kapa' })
    const before = f.file('src/i18n/tr/demo.json')
    const r = f.run('--write')
    expect(r.status, r.stderr).toBe(0)
    expect(f.file('src/i18n/tr/demo.json')).toBe(before)
    expect(r.stdout).toMatch(/KEEP differs .*the source says «Pozisyonu kapat» — not written/)
  })
  it('E3 an orphan TR line: --write lists it, exits 1, writes nothing', () => {
    const f = fixture({ manual: 'Elle onaylı satır', gone: 'Sahipsiz satır' })
    const tr = f.file('src/i18n/tr/demo.json')
    const pending = f.file('src/i18n/tr-pending.json')
    const r = f.run('--write')
    expect(r.status).toBe(1)
    expect(r.stdout).toMatch(/DROP gone\s+"Sahipsiz satır"/)
    expect(r.stderr).toMatch(/REFUSED - --write would remove 1 and change 1 approved line/)
    expect(f.file('src/i18n/tr/demo.json')).toBe(tr)
    expect(f.file('src/i18n/tr-pending.json')).toBe(pending)
  })
  it('E4 the dry run writes nothing and names what --write would do', () => {
    const f = fixture({ manual: 'Elle onaylı satır', gone: 'Sahipsiz satır' })
    const tr = f.file('src/i18n/tr/demo.json')
    const r = f.run()
    expect(r.status).toBe(0)
    expect(r.stdout).toMatch(/tr-onay demo --write would: add 2 · keep 1 \(of them 1 not from a matcher source\) · remove 1 · change 1 · leave pending 1/)
    expect(f.file('src/i18n/tr/demo.json')).toBe(tr)
  })
})

describe('E5 · nothing left pending', () => {
  it('a namespace with every key in Turkish keeps its [] entry; --write leaves both files byte for byte', () => {
    const f = fixture({ manual: 'Elle onaylı satır', sourced: 'Terminali aç', differs: 'Pozisyonu kapat', none: 'Kimsede yok' })
    const tr = f.file('src/i18n/tr/demo.json')
    const pending = f.file('src/i18n/tr-pending.json')
    const r = f.run('--write')
    expect(r.status, r.stderr).toBe(0)
    expect(f.file('src/i18n/tr/demo.json')).toBe(tr)
    expect(f.file('src/i18n/tr-pending.json')).toBe(pending)
    expect(JSON.parse(pending)).toEqual({ demo: [], other: [] })
  })
})

describe('R · today', () => {
  it('R1 the dry run over every namespace removes 0 and changes 0; a real --write left src unchanged', () => {
    const lines = read('karne/web/w-x158/kuru-kosu.txt').split('\n').filter((l) => l.startsWith('tr-onay '))
    const namespaces = read('karne/web/w-x158/kuru-kosu.txt').match(/^tr-onay (\S+) /gm)!.map((l) => l.split(' ')[1])
    expect(lines.length).toBeGreaterThanOrEqual(46)
    for (const l of lines) expect(l, l).toMatch(/remove 0 · change 0 · leave pending 0 \[exit 0\]$/)
    expect(new Set(namespaces).size).toBe(lines.length)
    expect(read('karne/web/w-x158/kuru-kosu.txt').trimEnd().split('\n').pop()).toBe('değişen dosya: 0')
    expect(read('karne/web/w-x158/taban-olcum.txt')).toMatch(/TOPLAM silinir 4103 değişir 45/)
  })
  it('R2 the default Server catalog ref is one that exists (origin/sk), and the tool names the rule', () => {
    const t = read('scripts/tr-onay.ts')
    expect(t).toContain("const SERVER_REF = process.env.SK_SERVER_I18N_REF ?? 'origin/sk'")
    expect(t).toContain("import { plan, readingRecords } from './lib/tr-onay-plan.ts'")
    expect(t).toMatch(/if \(p\.drops\.length \|\| p\.changes\.length\) \{\n\s+console\.error\(`tr-onay: REFUSED/)
  })
})
