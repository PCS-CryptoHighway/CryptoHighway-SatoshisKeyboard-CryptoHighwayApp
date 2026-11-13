// Web Blok 393 (w-ayna-393; orkestra 571a6c0f 10-22): the web mirrors Server origin/sk b0455aec (Blok 387, KARAR 120;
// TR read 83 3/3 ONAY on the Server, its info TR ledger 0).
//   A1 the pin: src/content/info/source.json names b0455aec (since Web Blok 391 a later commit that holds it), and
//      info-tr-al --check against the mirrored commit is clean.
//   A2 ⓘ `ch.activity.loadout.title` «Kuşanım» → «Teçhizat» (the loadout role, KARAR 118 a / 120), the Server's line.
//   A3 Server 387's two other lines have no web surface (measured): Sefer `kirilimTabanTr` «TABAN ORAN» and the oath
//      window «teçhizat değişti» live in Server code the web neither reads nor copies; no web line holds their old words
//      («TEMEL ORAN», «kuşanım»), Turkish-aware.
//   L1 no new local Turkish: the web TR ledger stays empty.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ledgerButX151 } from './helpers/tr-onay'
import { serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const SHA = 'b0455aec' // Server origin/sk, Blok 387
const PRESENT = serverPresent(SERVER)
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const json = <T>(rel: string) => JSON.parse(read(rel)) as T
const show = (ref: string, path: string) => execFileSync('git', ['-C', SERVER, 'show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })

describe(`A · the web mirrors Server origin/sk ${SHA}`, () => {
  // Web Blok 391 moved the mirror on (3db04970 ⊇ b0455aec): the pin is the mirrored commit or a Server commit after it.
  const pin = () => json<{ server: { commit: string; ref: string } }>('src/content/info/source.json').server
  it(`A1 source.json names ${SHA} or a later Server commit`, () => {
    if (!PRESENT) return void expect(pin().commit.startsWith(SHA)).toBe(true)
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SHA, pin().commit])).not.toThrow()
  })
  it.skipIf(!PRESENT)('A1 info-tr-al --check against the mirrored commit is clean', () => {
    const run = () =>
      execFileSync('node', ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: pin().ref }, encoding: 'utf8', stdio: 'pipe' })
    expect(run).not.toThrow()
  }, 60_000)
  it('A2 ch.activity.loadout.title says «Teçhizat»', () => {
    expect(json<Record<string, string>>('src/i18n/tr/info.json')['ch.activity.loadout.title']).toBe('Teçhizat')
  })
  it.skipIf(!PRESENT)('A2 it is the Server ch.icerik TR line', () => {
    const tr = JSON.parse(show(SHA, 'src/content/sk/info-tr/ch.icerik.tr.json')) as { sayfalar: Record<string, { baslik: string }> }
    expect(tr.sayfalar['ch.activity.loadout']!.baslik).toBe('Teçhizat')
  })
  it('A3 no web line says «TEMEL ORAN» or «kuşanım» (src, Turkish-aware)', () => {
    const OLD = /temel oran|kuşanım/u
    const hits: string[] = []
    const walk = (dir: string) => {
      for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const rel = `${dir}/${e.name}`
        if (e.isDirectory()) walk(rel)
        else if (/\.(json|ts|tsx)$/.test(e.name) && OLD.test(read(rel).toLocaleLowerCase('tr'))) hits.push(rel)
      }
    }
    walk('src')
    expect(hits).toEqual([])
  })
})

describe('L · no new local Turkish', () => {
  it('L1 the web TR ledger is empty', () => {
    expect(ledgerButX151()).toEqual({}) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})
