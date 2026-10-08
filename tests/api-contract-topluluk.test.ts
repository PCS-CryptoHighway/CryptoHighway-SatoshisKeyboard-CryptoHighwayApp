import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiGet } from '../src/api/client'
import * as topluluk from '../src/api/topluluk'

// W6 · the community api against the game server, the same way as tests/api-contract.test.ts (H). No body here is
// written by hand (D3):
//   1. answers recorded from the local server (scripts/sk-api-kaydet.mjs → tests/fixtures/sk-api/sk-*.json): every
//      community surface needs a player, so without a token the real answer is 401, and the client turns it into
//      'signed-out', never into rows;
//   2. the server's source at the contract commit: every field a parser reads is in the return statement or type that
//      produces it, every path and method is mounted, and every server sentence a screen words itself is still the
//      server's sentence. Full (200) bodies need a signed-in player: not recorded yet (W3), so not measured here.

const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
type Recorded = { meta: { path: string; serverCheckout: string }; status: number; body: unknown }
const recorded = (name: string): Recorded => JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as Recorded

const COMMUNITY = {
  'sk-legend': ['/sk/legend', 'parseLegend'],
  'sk-council': ['/sk/council', 'parseCouncil'],
  'sk-council-me': ['/sk/council/me', 'parseCouncilMe'],
  'sk-vote': ['/sk/vote', 'parseVoteWeek'],
  'sk-vote-results': ['/sk/vote/results', 'parseVoteResults'],
  'sk-hall': ['/sk/hall', 'parseHall'],
  'sk-invite': ['/sk/invite', 'parseInviteStatus'],
  'sk-gifts': ['/sk/gifts', 'parseGiftList'],
  'sk-transparency': ['/sk/transparency', 'parseLedger'],
  'sk-transparency-day': ['/sk/transparency/day/2026-10-01', 'parseLedgerOneDay'],
} as const

afterEach(() => vi.unstubAllGlobals())

describe('recorded answers of the local server: every community surface needs a player', () => {
  it('each one was recorded from the server, at its path, and refused without a token', () => {
    for (const [name, [path]] of Object.entries(COMMUNITY)) {
      const r = recorded(name)
      expect(r.meta.path, name).toBe(path)
      expect(r.meta.serverCheckout, name).toMatch(/^[0-9a-f]{8}$/)
      expect(r.status, name).toBe(401)
      expect(r.body, name).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIAL' })
    }
  })

  it('the client reads each refusal as signed out, with no data', async () => {
    for (const [name, [path, parser]] of Object.entries(COMMUNITY)) {
      const r = recorded(name)
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })))
      const parse = topluluk[parser] as (b: unknown) => unknown
      expect(await apiGet(path, parse), name).toEqual({ ok: false, reason: 'signed-out', status: 401, code: 'INVALID_CREDENTIAL' })
    }
  })

  it('without a session the client does not even ask, for reads and writes alike', async () => {
    const fetchSpy = vi.fn(async () => new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchSpy)
    const calls = [
      topluluk.fetchLegend(),
      topluluk.claimLegend(),
      topluluk.askShield(),
      topluluk.fetchCouncil(),
      topluluk.fetchCouncilMe(),
      topluluk.fetchVoteWeek(),
      topluluk.castVote('option', 0),
      topluluk.fetchVoteResults(),
      topluluk.fetchHall(),
      topluluk.fetchInvite(),
      topluluk.acceptInvite('code'),
      topluluk.fetchGifts(),
      topluluk.sendGift({ toUserId: 'friend', itemCode: 'ITEM', qty: 1 }),
      topluluk.claimGift('code'),
      topluluk.fetchLedger(),
      topluluk.fetchLedgerDay('2026-10-01'),
    ]
    for (const r of await Promise.all(calls)) expect(r).toEqual({ ok: false, reason: 'signed-out' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

// ── 2. the server's source at the contract commit ────────────────────────────────────────────────────────────────

// 24b2d3c7 until Blok 119; b59befa4 (Server 113) writes claim.reasonText (KARAR 84), which parseLegend reads.
export const CONTRACT_SHA = 'b59befa4'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))

function serverFile(path: string): string {
  return execFileSync('git', ['-C', SERVER, 'show', `${CONTRACT_SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
}

// The text of one function (or type) in a source file, from its declaration to the next top-level declaration.
function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z]+ = \(|interface |type )/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}

// Every field a parser reads (src/api/topluluk.ts: `x?.field`, and key lists like ['rows', 'usd', …]) must be in the
// server text that produces it: a parser cannot drift away from the server unnoticed, even for answers no one recorded.
const SOURCE = readFileSync(join(import.meta.dirname, '..', 'src', 'api', 'topluluk.ts'), 'utf8')
function readsOf(parser: string): string[] {
  const b = block(SOURCE, new RegExp(`(export )?const ${parser}\\b`))
  const props = [...b.matchAll(/\?\.(\w+)/g)].map((m) => m[1]!)
  const listed = [...b.matchAll(/\[((?:\s*'\w+',?)+)\s*\]/g)].flatMap((m) => [...m[1]!.matchAll(/'(\w+)'/g)].map((k) => k[1]!))
  return [...new Set([...props, ...listed])]
}

describe.skipIf(!serverAvailable)(`what each community parser reads is what the server at ${CONTRACT_SHA} writes`, () => {
  const efsane = () => serverFile('src/features/sk-efsane/efsane.service.ts')
  const seat = () => serverFile('src/features/sk-topluluk/community.rules.ts')
  const davet = () => serverFile('src/features/sk-buyume/davet.service.ts')
  const hediye = () => serverFile('src/features/sk-buyume/hediye.service.ts')
  const seffaflik = () => serverFile('src/features/sk-seffaflik/seffaflik.service.ts')
  const cases: Array<[string, () => string]> = [
    ['parseKeeperRow', () => block(efsane(), /export interface BekciSatiri/)],
    ['parseLegend', () => block(efsane(), /export interface EfsaneGovdesi/)],
    ['parseLegendClaim', () => block(efsane(), /export interface DevirSonucu/)],
    ['parseCouncilSeat', () => block(efsane(), /export interface KonseyGovdesi/)],
    ['parseWaiting', () => block(efsane(), /export interface KonseyGovdesi/)],
    ['parseSeatChange', () => block(efsane(), /export interface KonseyGovdesi/)],
    ['parseCouncil', () => block(efsane(), /export interface KonseyGovdesi/)],
    ['parseCouncilMe', () => block(efsane(), /export async function koltugumuOku\(/) + block(seat(), /export type PlayerSeat/)],
    ['parseVoteOption', () => block(efsane(), /export interface OyGovdesi/)],
    ['parseVoteMine', () => block(efsane(), /export interface OyGovdesi/)],
    ['parseProposal', () => block(efsane(), /export interface OyGovdesi/)],
    ['parseVoteWeek', () => block(efsane(), /export interface OyGovdesi/)],
    ['parseVoteCast', () => block(efsane(), /export async function oyVer\(/)],
    ['parseResultOption', () => block(efsane(), /export interface OySonucuGovdesi/)],
    ['parseVoteResult', () => block(efsane(), /export interface OySonucuGovdesi/)],
    ['parseVoteResults', () => block(efsane(), /export interface OySonucuGovdesi/)],
    ['parseChampion', () => block(efsane(), /export interface HallGovdesi/)],
    ['parseSeason', () => block(efsane(), /export interface HallGovdesi/)],
    ['parseHall', () => block(efsane(), /export interface HallGovdesi/)],
    ['parseInviteRow', () => block(davet(), /export interface DavetKalemi/)],
    ['parseInviteStatus', () => block(davet(), /export interface DavetDurumu/)],
    ['parseInviteAccepted', () => block(davet(), /export interface DavetKabulu/)],
    ['parseParty', () => block(hediye(), /export interface HediyeKalemi/)],
    ['parseGiftRow', () => block(hediye(), /export interface HediyeKalemi/)],
    ['parseGiftList', () => block(hediye(), /export interface HediyeListesi/)],
    ['parseGiftSent', () => block(hediye(), /export interface HediyeGonderimi/)],
    ['parseGiftClaimed', () => block(hediye(), /export interface HediyeAlimi/)],
    ['parseTrace', () => block(seffaflik(), /export function gunDto\(/)],
    ['parseLedgerDay', () => block(seffaflik(), /export function gunDto\(/)],
    ['parseLedger', () => block(seffaflik(), /export async function seffaflik\(/)],
    ['parseLedgerOneDay', () => block(seffaflik(), /export async function seffaflikGunu\(/)],
  ]

  for (const [parser, server] of cases) {
    it(parser, () => {
      const text = server()
      const reads = readsOf(parser)
      expect(reads.length, `${parser} reads nothing?`).toBeGreaterThan(0)
      for (const f of reads) expect(text, `${parser} reads '${f}'`).toMatch(new RegExp(`\\b${f}\\b`))
    })
  }

  it('every parser in src/api/topluluk.ts is checked above', () => {
    const declared = [...SOURCE.matchAll(/^(?:export )?const (parse\w+)/gm)].map((m) => m[1]!)
    expect(declared.sort()).toEqual(cases.map(([p]) => p).sort())
  })

  it('the enums the parsers accept are the server enums', () => {
    const schema = serverFile('prisma/schema.prisma')
    expect(schema).toMatch(/enum SkDavetAsamasi \{\s+SENT\s+JOINED\s+PLAYING\s+\}/)
    expect(schema).toMatch(/enum SkHediyeDurumu \{\s+WAITING\s+CLAIMED\s+RETURNED\s+\}/)
    expect(topluluk.INVITE_STAGES).toEqual(['SENT', 'JOINED', 'PLAYING'])
    expect(topluluk.GIFT_STATUSES).toEqual(['WAITING', 'CLAIMED', 'RETURNED'])
    const blocks = block(serverFile('src/features/sk-efsane/efsane.rules.ts'), /export type ClaimBlock/)
    for (const b of topluluk.CLAIM_BLOCKS) expect(blocks).toContain(`'${b}'`)
    expect(blocks.match(/'[A-Z_]+'/g)).toHaveLength(topluluk.CLAIM_BLOCKS.length)
  })
})

describe.skipIf(!serverAvailable)(`the paths and methods are mounted at ${CONTRACT_SHA}, after the authenticator`, () => {
  it('legend · council · vote · hall (efsane.route.ts), each behind SK_LEGEND_ENABLED', () => {
    const route = serverFile('src/features/sk-efsane/efsane.route.ts')
    for (const line of [
      "router.use(['/legend', '/council', '/vote', '/hall'], skModulKapisi(SK_EFSANE_BAYRAGI))",
      "router.get('/legend', efsaneHandler)",
      "router.post('/legend/claim', validator(tahtSchema), tahtHandler)",
      "router.post('/legend/shield', kalkanHandler)",
      "router.get('/council', konseyHandler)",
      "router.get('/council/me', koltukHandler)",
      "router.get('/vote', oyHandler)",
      "router.post('/vote', validator(oySchema), oyVerHandler)",
      "router.get('/vote/results', oySonucHandler)",
      "router.get('/hall', hallHandler)",
    ])
      expect(route, line).toContain(line)
    // The bodies the client sends are the schemas the server validates.
    const controller = serverFile('src/features/sk-efsane/efsane.controller.ts')
    expect(controller).toMatch(/keyboardId: z\.string\(\)\.min\(1\)\.optional\(\)/)
    expect(controller).toMatch(/optionId: z\.string\(\)/)
    expect(controller).toMatch(/lockKeyUnits: z\s*\.number\(/)
    expect(controller).toContain(".int('lockKeyUnits must be an integer')")
  })

  it('invite · gift · transparency (sk.kimlikli.route.ts), each behind its own flag', () => {
    const kimlikli = serverFile('src/features/sk/sk.kimlikli.route.ts')
    for (const line of [
      'router.use(efsaneRouter)',
      "router.use('/invite', skModulKapisi(SK_DAVET_BAYRAGI), davetRouter)",
      "router.use(['/gift', '/gifts'], skModulKapisi(SK_HEDIYE_BAYRAGI))",
      'router.use(hediyeRouter)',
      "router.use('/transparency', skModulKapisi(SK_TRANSPARENCY_BAYRAGI), seffaflikRouter)",
    ])
      expect(kimlikli, line).toContain(line)
    expect(kimlikli).toContain("SK_DAVET_BAYRAGI = 'SK_INVITES_ENABLED'")
    expect(kimlikli).toContain("SK_HEDIYE_BAYRAGI = 'SK_GIFTS_ENABLED'")
    const davet = serverFile('src/features/sk-buyume/davet.route.ts')
    expect(davet).toContain("router.get('/', davetDurumuHandler)")
    expect(davet).toContain("router.post('/accept', validator(davetKabulSchema), davetKabulHandler)")
    const hediye = serverFile('src/features/sk-buyume/hediye.route.ts')
    expect(hediye).toContain("router.post('/gift', validator(hediyeGonderSchema), hediyeGonderHandler)")
    expect(hediye).toContain("router.post('/gift/claim', validator(hediyeAlSchema), hediyeAlHandler)")
    expect(hediye).toContain("router.get('/gifts', hediyelerHandler)")
    const gift = serverFile('src/features/sk-buyume/hediye.controller.ts')
    for (const f of ['toUserId', 'itemCode', 'qty', 'level', 'code']) expect(gift).toMatch(new RegExp(`\\b${f}: z`))
    const seffaflik = serverFile('src/features/sk-seffaflik/seffaflik.route.ts')
    expect(seffaflik).toContain("router.get('/', sar(() => seffaflik()))")
    expect(seffaflik).toContain("router.get('/day/:day', sar((req) => seffaflikGunu(String(req.params.day))))")
    // All of it is mounted after the authenticator: without a token, 401 (the recorded answers above).
    const app = serverFile('src/app.ts')
    expect(app.indexOf("app.use('/sk', skKimlikliRouter)")).toBeGreaterThan(app.indexOf('\napp.use(authenticator);'))
  })

  it('the refusal codes a screen words itself are the server codes', () => {
    const efsane = serverFile('src/features/sk-efsane/efsane.service.ts') + serverFile('src/features/sk-efsane/efsane.route.ts')
    for (const code of ['VOTE_CLOSED', 'ALREADY_VOTED', 'NO_KEYS', 'NO_WEIGHT', 'OPTION_NOT_FOUND', 'ACCOUNT_REQUIRED', 'SHIELD_FROM_CRAFT_ONLY']) expect(efsane, code).toContain(`'${code}'`)
    const davet = serverFile('src/features/sk-buyume/davet.service.ts') + serverFile('src/features/sk-buyume/davet.route.ts')
    for (const code of ['INVITE_CODE_INVALID', 'INVITE_NOT_FOUND', 'INVITE_SELF', 'ALREADY_INVITED', 'ACCOUNT_REQUIRED']) expect(davet, code).toContain(code)
    const hediye = serverFile('src/features/sk-buyume/hediye.service.ts') + serverFile('src/features/sk-buyume/hediye.route.ts')
    for (const code of ['GIFT_CODE_INVALID', 'GIFT_NOT_FOUND', 'GIFT_CLAIMED', 'GIFT_RETURNED', 'NOT_FRIEND']) expect(hediye, code).toContain(code)
  })

  it('every server sentence a screen puts in its own words is still the server sentence', () => {
    const screens = ['Legend', 'Council', 'Hall'].map((s) => readFileSync(join(import.meta.dirname, '..', 'src', 'screens', `${s}.tsx`), 'utf8')).join('\n')
    const mapped = [...screens.matchAll(/^\s+'([A-Z][^']+\.)': '[\w.]+',$/gm)].map((m) => m[1]!)
    expect(mapped.length).toBe(4)
    const rules = serverFile('src/features/sk-topluluk/community.rules.ts')
    const efsane = serverFile('src/features/sk-efsane/efsane.service.ts')
    for (const sentence of mapped) expect(rules + efsane, sentence).toContain(`'${sentence}'`)
    const first = /const HOW_FIRST = '([^']+)'/.exec(screens)?.[1]
    expect(efsane).toContain(`'${first}'`)
    expect(efsane).toContain('`Claimed from Keeper No. ${d.aktif.no} on a day without a shield`')
  })
})
