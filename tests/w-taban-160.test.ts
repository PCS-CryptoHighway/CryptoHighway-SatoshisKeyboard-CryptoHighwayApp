import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// w-taban-160 (Web Blok 160) · (A) the base reds, measured. w-87-ayna 4 · w-odul-kalan 2 · w-keys-hane 1 (+ i18n-parite
// without SK_SERVER_DIR) are red at the default root: they read the Server at `origin/sk` (2676bc5e, 10-07), which does
// not hold the Server line the web mirrors yet (9a2ed6a2, src/content/info/source.json; 206 commits ahead). At
// SK_SERVER_DIR=../Server-136 SK_SERVER_REF=9a2ed6a2 the same 37 checks pass (8 of 8 runs). Orchestra 10-09: the web
// code does not move back to the old Server and the default stays `origin/sk` — the reds close when the Server merges.
// What changes: the red says so, and a Server path that does not exist is no longer a silent skip (22 passed ·
// 15 skipped · 0 red looked green while the 15 Server checks never ran).
//   S1 an SK_SERVER_DIR given for this run is a Server checkout (else the Server checks would skip silently)
//   S2 serverNote: a ref without the mirrored commit says "not merged yet" and how to measure now; with it, nothing
//   S3 the mirror tests carry the note in their Server comparisons and fail loudly on a missing given path
//   S4 the claims are unchanged: the default ref is still `origin/sk`, no pinned default

const ROOT = resolve(import.meta.dirname, '..')
const read = (f: string) => readFileSync(join(ROOT, f), 'utf8')
const MIRRORS = ['tests/w-87-ayna.test.ts', 'tests/w-odul-kalan.test.ts', 'tests/w-keys-hane.test.ts', 'tests/i18n-parite.test.ts']
// A path, not a literal import: written before the helper (red first) and it must still type-check.
const HELPER = './helpers/server'
type Helper = { SERVER_PIN: string; serverNote: (dir: string, ref: string) => string; serverPresent: (dir: string) => boolean }
const helper = async () => (await import(/* @vite-ignore */ HELPER)) as Helper
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const HAS_SERVER = existsSync(join(SERVER, '.git'))

describe('w-taban-160 · the base reds say why, and a missing Server is not a silent skip', () => {
  it('S1 an SK_SERVER_DIR given for this run is a Server checkout', () => {
    const given = process.env.SK_SERVER_DIR
    if (given) expect(existsSync(join(resolve(given), '.git')), `SK_SERVER_DIR=${given} has no .git: the Server checks would be skipped, not measured`).toBe(true)
  })

  it.skipIf(!HAS_SERVER)('S2 serverNote: a ref without the mirrored commit says "not merged yet" and how to measure now', async () => {
    const h = await helper()
    const source = JSON.parse(read('src/content/info/source.json')) as { server: { commit: string } }
    expect(h.SERVER_PIN).toBe(source.server.commit)
    const lacks = execFileSync('git', ['-C', SERVER, 'rev-parse', '--short', `${h.SERVER_PIN}~1`], { encoding: 'utf8' }).trim()
    const note = h.serverNote(SERVER, lacks)
    expect(note).toContain(lacks)
    expect(note).toContain(h.SERVER_PIN.slice(0, 8))
    expect(note).toMatch(/not merged/)
    expect(note).toContain(`SK_SERVER_REF=${h.SERVER_PIN.slice(0, 8)}`)
    expect(h.serverNote(SERVER, h.SERVER_PIN)).toBe('')
  })

  it('S3 the mirror tests carry the note and fail loudly on a missing given path', async () => {
    const h = await helper()
    expect(typeof h.serverPresent).toBe('function')
    // Not asked for (CI): not measured, skipped. Asked for and missing: thrown, never a quiet skip.
    const bad = resolve(ROOT, '../no-such-server')
    const before = process.env.SK_SERVER_DIR
    try {
      delete process.env.SK_SERVER_DIR
      expect(h.serverPresent(bad)).toBe(false)
      process.env.SK_SERVER_DIR = bad
      expect(() => h.serverPresent(bad)).toThrow(/not a Server checkout/)
    } finally {
      if (before === undefined) delete process.env.SK_SERVER_DIR
      else process.env.SK_SERVER_DIR = before
    }
    for (const f of MIRRORS) {
      const src = read(f)
      expect(src, f).toMatch(/from '\.\/helpers\/server'/)
      expect(src, f).toMatch(/serverPresent\(SERVER(?:_DIR)?\)/)
      expect(src, f).toMatch(/const NOTE = [^\n]*serverNote\(SERVER(?:_DIR)?, /)
      expect((src.match(/\bNOTE\b/g) ?? []).length, f).toBeGreaterThan(1)
    }
  })

  it('S4 the claims are unchanged: the default ref is still origin/sk, no pinned default', () => {
    for (const f of MIRRORS.slice(0, 3)) expect(read(f), f).toMatch(/process\.env\.SK_SERVER_REF \?\? 'origin\/sk'/)
    expect(read('tests/w-tr-lfk-odul.test.ts')).toMatch(/process\.env\.SK_SERVER_REF \?\? 'origin\/sk'/)
    expect(read('tests/w-tahta-odul.test.ts')).toMatch(/process\.env\.SK_SERVER_REF \?\? 'origin\/sk'/)
  })
})
