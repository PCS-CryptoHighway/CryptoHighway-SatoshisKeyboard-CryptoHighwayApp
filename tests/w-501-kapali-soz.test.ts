// #501 (KARAR 167, Onay 231 line 12): the three generic closed lines (account · growth · community `server.closed`)
// are the iOS shell gate hint `kabuk.kapi.ipucu` (SKKabuk.strings) byte for byte, EN + TR, no full stop added.
// iOS is read with `git show` (SK_IOS_DIR, origin/sk by default); no checkout → red (not a pass).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_501_REF ?? 'origin/sk'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) — the pin cannot be measured`)
  }
}
const FILES = ['account', 'growth', 'community'] as const

describe('#501 server.closed + gift.h2oClosed + #521 notify.closed · council.noKeyboards · vote.keysNotInGame = iOS kabuk.kapi.ipucu, byte for byte', () => {
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: account · growth · community server.closed are the iOS SKKabuk bytes`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/SKKabuk.strings`)
      const ios = /^"kabuk\.kapi\.ipucu" = "((?:[^"\\]|\\.)*)";/m.exec(strings)?.[1]
      expect(ios, 'iOS kabuk.kapi.ipucu').toBeTruthy()
      const iosBytes = Buffer.from(ios as string, 'utf8')
      for (const f of FILES) {
        const web = (JSON.parse(readFileSync(join(ROOT, `src/i18n/${l}/${f}.json`), 'utf8')) as Record<string, string>)['server.closed']
        expect(Buffer.from(web, 'utf8').equals(iosBytes), `${l}/${f}.json server.closed ${JSON.stringify(web)} ≠ iOS ${JSON.stringify(ios)}`).toBe(true)
      }
      const gift = (JSON.parse(readFileSync(join(ROOT, `src/i18n/${l}/growth.json`), 'utf8')) as Record<string, string>)['gift.h2oClosed']
      expect(Buffer.from(gift, 'utf8').equals(iosBytes), `${l}/growth.json gift.h2oClosed ${JSON.stringify(gift)} ≠ iOS ${JSON.stringify(ios)}`).toBe(true)
      // #521 A1: the Streak notifications row is the same closed state (no «yet» promise).
      const notify = (JSON.parse(readFileSync(join(ROOT, `src/i18n/${l}/growth.json`), 'utf8')) as Record<string, string>)['notify.closed']
      expect(Buffer.from(notify, 'utf8').equals(iosBytes), `${l}/growth.json notify.closed ${JSON.stringify(notify)} ≠ iOS ${JSON.stringify(ios)}`).toBe(true)
      // #521 Tablo B10 · B11: the Council keyboard source and the Vote KEYS source are the same closed state (subject in the heading).
      const community = JSON.parse(readFileSync(join(ROOT, `src/i18n/${l}/community.json`), 'utf8')) as Record<string, string>
      for (const k of ['council.noKeyboards', 'vote.keysNotInGame']) {
        expect(Buffer.from(community[k], 'utf8').equals(iosBytes), `${l}/community.json ${k} ${JSON.stringify(community[k])} ≠ iOS ${JSON.stringify(ios)}`).toBe(true)
      }
    })
  }
})

// #521 Tablo B9 (KARAR 57, 167 e): an empty list takes the catalog's own empty line for the same role, byte for byte.
const BOUND_521: ReadonlyArray<readonly [string, string, string]> = [['coins', 'none', 'coins.bos']]
describe('#521 Tablo B: the empty coin market line is the terminal catalog bytes', () => {
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: coins none = terminal coins.bos`, () => {
      const terminal = JSON.parse(readFileSync(join(ROOT, `src/i18n/${l}/terminal.json`), 'utf8')) as Record<string, string>
      for (const [f, k, src] of BOUND_521) {
        const web = (JSON.parse(readFileSync(join(ROOT, `src/i18n/${l}/${f}.json`), 'utf8')) as Record<string, string>)[k]
        expect(terminal[src], `${l}/terminal.json ${src}`).toBeTruthy()
        expect(Buffer.from(web, 'utf8').equals(Buffer.from(terminal[src], 'utf8')), `${l}/${f}.json ${k} ${JSON.stringify(web)} ≠ terminal ${src} ${JSON.stringify(terminal[src])}`).toBe(true)
      }
    })
  }
})
