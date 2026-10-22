// Web Blok 176 (w-ayna-166): the web mirrors Server Blok 166 (b8bba9fa).
//   A  the server catalog moved (info J1–J9 role names, strike.offer.how.3/4 TR, terminal.equip/battery "Quantum
//      Reforge", the `_one/_other` plural keys of arcade/boards/ors): scripts/info-tr-al.ts --check is clean against it,
//      and source.json names that commit.
//   P  i18next v4 plurals (Server index.json `cogul`: "group:K" → the pN that carries the number): the bare key is gone,
//      a caller passes t(K, { pN: n, count: n }). The web calls one of the eight: boards:puan (Leaderboards points).
//   G  G-6 (Denetim Blok 168 §G, Server 166 G1): the "can't be reforged" role carries a straight apostrophe in every EN
//      catalog the web owns, as in the Server's ors group.
//   F  ⓘ strike.offer's gold row: GET /sk/onboarding now answers `firstStrikeRewarded` / `firstStrikeGold` from the
//      economy ledger (Server onboarding.service.ts ilkStrike). The web reads it when the gate is asked, before any
//      local proof; an older server without the fields leaves the earlier proofs (strike result, trade record).
//
// The Server is read from git (SK_SERVER_DIR, SK_SERVER_REF); no Server = skipped.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import { i18n } from '../src/i18n'
import { parseOnboardingGate } from '../src/api/strike'
import { setSession } from '../src/api/session'
import { pointsText } from '../src/screens/leaderboardLabels'
import { useOnboarding } from '../src/screens/onboarding/onboarding'
import { serverProgress } from '../src/store/sunucu/ilerleme'
import { serverNote, serverPresent } from './helpers/server'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const REF = process.env.SK_SERVER_REF ?? 'origin/sk'
const PRESENT = serverPresent(SERVER)
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${REF}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const cogulMap = (): Record<string, string> | null => (JSON.parse(show('src/content/sk/index.json')) as { i18n?: { cogul?: Record<string, string> } }).i18n?.cogul ?? null

afterAll(() => void i18n.changeLanguage('en'))

describe('A · the mirror is the Server 166 catalog', () => {
  // Web Blok 376: the mirror is written against a commit id (source.json server.ref, e.g. 16c91987), so --check runs
  // against that label (with REF the label "origin/sk" itself made source.json stale, a red that was never the web's);
  // that REF holds the mirrored commit is its own claim (serverNote '' = merged).
  it.skipIf(!PRESENT)('A1 info-tr-al --check is clean, and REF holds the mirrored commit', () => {
    const pin = (JSON.parse(read('src/content/info/source.json')) as { server: { ref: string } }).server.ref
    const run = () => execFileSync('node', ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: pin }, encoding: 'utf8', stdio: 'pipe' })
    expect(run).not.toThrow()
    expect(serverNote(SERVER, REF)).toBe('')
  }, 60_000)

  it.skipIf(!PRESENT)('A2 the Server has the plural map, and the web mirrors no bare plural key', () => {
    const cogul = cogulMap()
    expect(cogul, 'Server index.json i18n.cogul (Blok 166)').not.toBeNull()
    for (const gk of Object.keys(cogul!)) {
      const [g, k] = gk.split(':') as [string, string]
      let en: Record<string, string>
      try {
        en = JSON.parse(read(`src/i18n/en/${g}.json`)) as Record<string, string>
      } catch {
        continue // a group the web does not ship (train)
      }
      expect(en[k], `${gk} bare`).toBeUndefined()
      expect(en[`${k}_one`], `${gk}_one`).toBeTypeOf('string')
      expect(en[`${k}_other`], `${gk}_other`).toBeTypeOf('string')
    }
  })
})

describe('P · plural callers pass count', () => {
  it('P1 boards:puan reads one point and many points', async () => {
    await i18n.changeLanguage('en')
    expect(pointsText(1)).toBe('1 pt')
    expect(pointsText(1250)).toBe('1,250 pts')
  })

  it('P2 TR keeps its one form', async () => {
    await i18n.changeLanguage('tr')
    expect(pointsText(1)).toMatch(/^1 /)
    expect(pointsText(1)).not.toContain('{{')
  })
})

describe('G · G-6: one straight apostrophe in the "can\'t be reforged" role', () => {
  it('G1 no EN catalog says can’t be reforged with a curly apostrophe', () => {
    const dir = join(ROOT, 'src/i18n/en')
    const hits = readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => Object.entries(JSON.parse(read(`src/i18n/en/${f}`)) as Record<string, string>).filter(([, v]) => typeof v === 'string' && /can’t be reforged/i.test(v)).map(([k]) => `${f}:${k}`))
    expect(hits).toEqual([])
  })
})

describe('F · the First Strike gold comes from GET /sk/onboarding', () => {
  afterEach(() => {
    setSession(null)
    useOnboarding.getState().patch({ outcome: null, firstStrikePaid: null } as never)
  })

  it('F1 the gate parser keeps the ledger fields (and tolerates their absence)', () => {
    expect(parseOnboardingGate({ completed: false, firstStrikeRewarded: true, firstStrikeGold: 250 })).toEqual({ completed: false, firstStrikeRewarded: true, firstStrikeGold: 250 })
    expect(parseOnboardingGate({ completed: true })).toEqual({ completed: true, firstStrikeRewarded: null, firstStrikeGold: null })
  })

  it('F2 the server ledger decides: rewarded → paid, not rewarded → open', () => {
    setSession({ uid: 'u1', token: 't' } as never)
    useOnboarding.getState().patch({ firstStrikePaid: { uid: 'u1', rewarded: true, gold: 250 } } as never)
    expect(serverProgress().firstStrike).toBe('paid')
    useOnboarding.getState().patch({ firstStrikePaid: { uid: 'u1', rewarded: false, gold: null } } as never)
    expect(serverProgress().firstStrike).toBe('open')
  })

  it('F3 another account\'s answer is not read', () => {
    setSession({ uid: 'u2', token: 't' } as never)
    useOnboarding.getState().patch({ firstStrikePaid: { uid: 'u1', rewarded: true, gold: 250 } } as never)
    expect(serverProgress().firstStrike).not.toBe('paid')
  })
})
