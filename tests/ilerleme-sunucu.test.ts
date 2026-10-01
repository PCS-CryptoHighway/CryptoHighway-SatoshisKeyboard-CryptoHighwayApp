import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// W5-ilerleme · the player's progress comes only from the game server: streak and its gold, quests and their gold, the
// guide and its trial replay, the cutoff records, the player's own place on the boards. Four guards:
//   1. without a session nothing is asked and nothing is shown but the honest line;
//   2. the local cutoff ceremony is never drawn: the browser runs no cutoff of its own, and the ceremony draws only the
//      server's record, with that record's own lines;
//   3. gold lands only when the server pays it: no claim adds gold in the browser;
//   4. the server's source at the contract commit still produces every field the parsers read.

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { useGame } = await import('../src/store/store')
const { runCutoff } = await import('../src/store/cutoff')
const { setSession } = await import('../src/api/session')
const api = await import('../src/api/ilerleme')
const store = await import('../src/store/sunucu/ilerleme')
const { clock } = await import('../src/core/clock')
const { KEY_PER_KEYS } = await import('@ch/sk-core/core/format')
const { DAY_MS, nextCutoffAt, utcMidnight } = await import('@ch/sk-core/rules/competition')
const { FIRST_WEEK, QUESTS, streakGold } = await import('@ch/sk-core/rules/growth')
const { laneReward } = await import('@ch/sk-core/rules/rewards')
const { DEMO } = await import('@ch/sk-core/config/demo-params')

const SRC = join(import.meta.dirname, '..', 'src')
const read = (path: string) => readFileSync(join(SRC, path), 'utf8')

type Reply = { status: number; body: unknown }
// Answers by method and path; anything else would be a request the test did not expect.
function serveRoutes(routes: Record<string, Reply>) {
  const spy = vi.fn(async (url: string, init?: RequestInit) => {
    const path = decodeURIComponent(String(url).replace(/^\/sk-api/, '').split('?')[0]!)
    const r = routes[`${init?.method ?? 'GET'} ${path}`]
    if (!r) throw new Error(`unexpected request ${init?.method ?? 'GET'} ${path}`)
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })
  })
  vi.stubGlobal('fetch', spy)
  return spy
}

const signIn = (uid = 'player-1') => setSession({ uid, token: async () => 'token' })

// A record exactly as the server's kesimDto writes it (features/sk-kesim/kesim.service.ts), with the reward of rank 3 on
// the Fun cryptomarket lane computed by the shared rule (laneReward over the lane's H2O and gold pools).
function serverRecord(windowStart: number, opts: { signed: boolean; paid: boolean }) {
  const h2o = Math.round(laneReward(3, DEMO.rewards.playH2OPool) * 100) / 100
  const gold = Math.round(laneReward(3, DEMO.rewards.playGoldPool) * 100) / 100
  const key = Math.round(laneReward(2) * KEY_PER_KEYS)
  return {
    windowStart: new Date(windowStart).toISOString(),
    cutoffAt: new Date(nextCutoffAt(windowStart)).toISOString(),
    scheduled: true,
    lines: [
      { lane: 'tradeAvg', label: 'Craft · trade PnL average', rank: 2, value: 4.5, key, h2o: 0, gold: 0, share: null },
      { lane: 'play', label: 'Play · cryptomarket', rank: 3, value: 2.1, key: 0, h2o, gold, share: null },
    ],
    grossKeyUnits: String(key),
    rentKeyUnits: '0',
    shieldKeyUnits: '0',
    totalKeyUnits: String(key),
    keys: key / KEY_PER_KEYS,
    h2o,
    goldQty: gold,
    goldPaid: Math.floor(gold),
    solUsd: null,
    summary: 'server summary',
    digest: 'a'.repeat(64),
    signature: opts.signed ? 'c2lnbmF0dXJl' : null,
    signatureKeyId: opts.signed ? 'sk-key-1' : null,
    signatureVersion: opts.signed ? 'v1-ed25519-cutoff' : null,
    mutationId: opts.paid ? 'mut-123456789' : null,
    paidAt: opts.paid ? new Date(nextCutoffAt(windowStart) + 5_000).toISOString() : null,
  }
}

function nextBody(lastCutoffAt: string | null) {
  const now = clock.now()
  return {
    nextCutoffAt: new Date(nextCutoffAt(utcMidnight(now))).toISOString(),
    windowStart: new Date(utcMidnight(now)).toISOString(),
    remainingMs: nextCutoffAt(utcMidnight(now)) - now,
    closesWeek: false,
    closesMonth: false,
    lanes: [],
    notInstalled: [],
    rentDue: true,
    lastCutoffAt,
    kaynakIzi: { kesimSaati: 'SZAYXQBK' },
  }
}

beforeEach(() => {
  memory.clear()
  setSession(null)
  useGame.setState(useGame.getInitialState(), true)
  useGame.setState({ worldSeed: 'ilerleme-test' })
  store.useIlerleme.setState({ ceremony: null, claimed: null }, true)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
    clear: () => memory.clear(),
    key: () => null,
    length: 0,
  })
  setSession(null)
})

// ── 1 ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('without a session the client does not ask, and nothing is counted', () => {
  it('every progress read and write answers signed-out without a request', async () => {
    const spy = serveRoutes({})
    const calls = [
      api.fetchStreak(),
      api.fetchGuide(),
      api.fetchQuestHome(),
      api.fetchCutoffHistory(),
      api.fetchCutoffRecord('2026-10-01'),
      api.fetchNextCutoff(),
      api.fetchMyBoards(),
      api.postStreakClaim('2026-10-01'),
      api.postQuestClaim('sk.close-10'),
      api.postTrialReplay('paragon'),
    ]
    for (const r of await Promise.all(calls)) expect(r).toEqual({ ok: false, reason: 'signed-out' })
    expect(spy).not.toHaveBeenCalled()
  })

  it('a streak claim with no answer from the server pays nothing', async () => {
    const spy = serveRoutes({})
    const gold = useGame.getState().balances.gold
    expect(await store.claimStreakGold()).toEqual({ ok: false, reason: 'signed-out' })
    expect(spy).not.toHaveBeenCalled()
    expect(useGame.getState().balances.gold).toBe(gold)
    expect(store.useIlerleme.getState().claimed).toBeNull()
  })
})

describe('recorded answers of the local server (scripts/sk-api-kaydet.mjs, no token)', () => {
  const FIXTURES = join(import.meta.dirname, 'fixtures', 'sk-api')
  const PROGRESS = ['sk-streak', 'sk-path', 'sk-cutoff-next', 'sk-cutoff-history', 'sk-cutoff-window', 'sk-boards-me', 'quests-home']

  it('the server refused every progress endpoint without a player, recorded at the contract commit', () => {
    for (const name of PROGRESS) {
      const r = JSON.parse(readFileSync(join(FIXTURES, `${name}.json`), 'utf8')) as { meta: { serverCheckout: string }; status: number; body: unknown }
      expect(r.status, name).toBe(401)
      expect(r.body, name).toMatchObject({ status: 'error', code: 'INVALID_CREDENTIAL' })
      expect(r.meta.serverCheckout, name).toBe(ILERLEME_CONTRACT_SHA)
    }
  })

  it('a refused token through the real client is signed out, never progress', async () => {
    const r = JSON.parse(readFileSync(join(FIXTURES, 'sk-streak.json'), 'utf8')) as { status: number; body: unknown }
    setSession({ uid: 'u', token: async (force) => (force ? 'fresh' : 'stale') })
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(r.body), { status: r.status, headers: { 'Content-Type': 'application/json' } })))
    expect(await api.fetchStreak()).toEqual({ ok: false, reason: 'signed-out', status: 401, code: 'INVALID_CREDENTIAL' })
  })
})

// ── 2 ────────────────────────────────────────────────────────────────────────────────────────────────────────────

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? sourceFiles(p) : /\.(ts|tsx)$/.test(name) ? [p] : []
  })
}

describe('the local cutoff ceremony is never drawn (yerel kesim töreni çizilmez)', () => {
  it('nothing in the game runs the local cutoff; only the presenter panel (a dev tool) can', () => {
    const callers = sourceFiles(SRC)
      .filter((f) => /\brunCutoff\s*\(/.test(readFileSync(f, 'utf8')))
      .map((f) => relative(SRC, f))
      .sort()
    expect(callers).toEqual(['presenter/PresenterPanel.tsx', 'store/cutoff.ts'])
    expect(read('store/engine.ts')).not.toMatch(/from '\.\/cutoff'/)
  })

  it('the ceremony reads only the server record, never the browser’s', () => {
    const cinematic = read('components/fx/CutoffCinematic.tsx')
    expect(cinematic).not.toMatch(/cutoffShow|useGame|store\/store|store\/cutoff/)
    expect(cinematic).toMatch(/useIlerleme\(\(s\) => s\.ceremony\)/)
  })

  it('00:00 UTC moves the local window and nothing else: no record, no payout, no ceremony', () => {
    useGame.getState().connectWallet('passkey', Date.parse('2026-10-01T10:00:00Z'))
    const windowStart = Date.parse('2026-10-01T00:00:00Z')
    useGame.setState((s) => ({ competition: { ...s.competition, windowStart } }))
    const before = useGame.getState()
    const due = nextCutoffAt(windowStart)
    expect(store.rollLocalWindow(due - 1)).toBe(false)
    expect(store.rollLocalWindow(due + 3_000)).toBe(true)
    const after = useGame.getState()
    expect(after.competition.windowStart).toBe(due)
    expect(after.cutoffs).toEqual(before.cutoffs)
    expect(after.cutoffShow).toBeNull()
    expect(after.notices).toEqual(before.notices)
    expect(after.balances).toEqual(before.balances)
    expect(store.useIlerleme.getState().ceremony).toBeNull()
  })

  it('a cutoff the browser ran by itself (the presenter button) stays undrawn', async () => {
    useGame.getState().connectWallet('passkey', Date.parse('2026-10-01T10:00:00Z'))
    const windowStart = Date.parse('2026-10-01T00:00:00Z')
    useGame.setState((s) => ({ competition: { ...s.competition, windowStart } }))
    await runCutoff(nextCutoffAt(windowStart), false)
    expect(useGame.getState().cutoffShow).not.toBeNull()
    expect(store.useIlerleme.getState().ceremony).toBeNull()
  })

  it('the server record arrives: drawn as it is, with its own lines, then remembered as seen', async () => {
    signIn()
    const windowStart = utcMidnight(clock.now()) - DAY_MS
    const record = serverRecord(windowStart, { signed: true, paid: true })
    const iso = record.windowStart
    serveRoutes({ [`GET /sk/cutoff/${iso}`]: { status: 200, body: { ...record, canon: `sk-cutoff:${record.digest}` } } })
    await store.watchCeremony(api.parseNextCutoff(nextBody(iso))!)
    const drawn = store.useIlerleme.getState().ceremony
    expect(drawn?.windowStart).toBe(iso)
    expect(drawn?.lines).toEqual(record.lines)
    expect(drawn?.canon).toBe(`sk-cutoff:${record.digest}`)
    expect(store.ceremonyScript(drawn!).map(([k]) => k)).toEqual(['cutoff.script.frozenServer', 'cutoff.script.signedBy', 'cutoff.script.credited'])

    store.dismissCeremony()
    expect(store.useIlerleme.getState().ceremony).toBeNull()
    const spy = serveRoutes({})
    await store.watchCeremony(api.parseNextCutoff(nextBody(iso))!)
    expect(spy).not.toHaveBeenCalled()
    expect(store.useIlerleme.getState().ceremony).toBeNull()
  })

  it('an unsigned record says so; a record older than a day is history, not a ceremony', async () => {
    signIn()
    const recent = serverRecord(utcMidnight(clock.now()) - DAY_MS, { signed: false, paid: false })
    expect(store.ceremonyScript(api.parseCutoffRecord(recent)!).map(([k]) => k)).toEqual([
      'cutoff.script.frozenServer',
      'cutoff.script.unsigned',
      'cutoff.script.nothing',
    ])
    const old = serverRecord(utcMidnight(clock.now()) - 5 * DAY_MS, { signed: true, paid: true })
    serveRoutes({ [`GET /sk/cutoff/${old.windowStart}`]: { status: 200, body: { ...old, canon: 'sk-cutoff:x' } } })
    await store.watchCeremony(api.parseNextCutoff(nextBody(old.windowStart))!)
    expect(store.useIlerleme.getState().ceremony).toBeNull()
  })

  it('no record from the server, no ceremony: refused or missing answers draw nothing', async () => {
    signIn()
    const iso = new Date(utcMidnight(clock.now()) - DAY_MS).toISOString()
    serveRoutes({ [`GET /sk/cutoff/${iso}`]: { status: 404, body: { status: 'error', code: 'CUTOFF_NOT_FOUND' } } })
    await store.watchCeremony(api.parseNextCutoff(nextBody(iso))!)
    expect(store.useIlerleme.getState().ceremony).toBeNull()
    await store.watchCeremony(api.parseNextCutoff(nextBody(null))!)
    expect(store.useIlerleme.getState().ceremony).toBeNull()
  })
})

// ── 3 ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('gold lands only when the server pays it', () => {
  const close10 = QUESTS.find((q) => q.id === 'close-10')!
  const questRow = (claimed: boolean) => ({
    code: 'sk.close-10', title: close10.title, line: close10.body, metric: 'sk.closedTrades', target: close10.goal, progress: close10.goal,
    completed: true, claimed, rewardGold: close10.gold, rewardItems: [], cadence: 'ONCE', route: '/terminal',
  })

  it('a quest claim: the server pays, the browser adds nothing and marks nothing', async () => {
    signIn()
    serveRoutes({
      'POST /quests/claim': { status: 200, body: { data: { claimed: true, reward: { gold: close10.gold, items: [] } } } },
      'GET /quests/home': { status: 200, body: { data: { available: true, serverNow: new Date().toISOString(), quests: [questRow(true)] } } },
    })
    const before = useGame.getState()
    expect(await store.claimServerQuest('sk.close-10')).toEqual({ ok: true, gold: close10.gold })
    expect(useGame.getState().balances).toEqual(before.balances)
    expect(useGame.getState().questsClaimed).toEqual(before.questsClaimed)
    expect(store.useIlerleme.getState().quests?.data?.[0]?.claimed).toBe(true)
  })

  it('an already claimed quest is not paid twice', async () => {
    signIn()
    serveRoutes({
      'POST /quests/claim': { status: 200, body: { data: { claimed: false, alreadyClaimed: true, reward: { gold: close10.gold, items: [] } } } },
      'GET /quests/home': { status: 200, body: { data: { available: true, serverNow: new Date().toISOString(), quests: [questRow(true)] } } },
    })
    expect(await store.claimServerQuest('sk.close-10')).toEqual({ ok: false, reason: 'refused', code: 'ALREADY_CLAIMED' })
  })

  it('the streak claim carries the server’s day; a refusal pays nothing and celebrates nothing', async () => {
    signIn()
    const streak = { currentStreak: 4, todayCounted: true, goldToday: streakGold(4), claimedToday: false, claimDay: '2026-10-01', milestones: [], next: { day: 7, cosmeticId: 'caps-pilot-light', badgeId: 'badge-streak-7', daysLeft: 3 }, serverNow: new Date().toISOString() }
    store.useIlerleme.setState({ streak: { data: api.parseStreak(streak)!, reason: null } })
    const spy = serveRoutes({
      'POST /sk/streak/claim': { status: 409, body: { status: 'error', code: 'NOT_PLAYED_TODAY' } },
      'GET /sk/streak': { status: 200, body: streak },
    })
    const gold = useGame.getState().balances.gold
    expect(await store.claimStreakGold()).toEqual({ ok: false, reason: 'refused', code: 'NOT_PLAYED_TODAY' })
    expect(JSON.parse(String((spy.mock.calls[0] as unknown[])[1] && ((spy.mock.calls[0] as unknown[])[1] as RequestInit).body))).toEqual({ claimDay: '2026-10-01' })
    expect(store.useIlerleme.getState().claimed).toBeNull()
    expect(useGame.getState().balances.gold).toBe(gold)

    serveRoutes({
      'POST /sk/streak/claim': { status: 201, body: { gold: streakGold(4), claimDay: '2026-10-01', currentStreak: 4, milestones: [], balances: { usdCents: 1_000_000, gold: 345, h2oCenti: 4_000 } } },
      'GET /sk/streak': { status: 200, body: { ...streak, claimedToday: true } },
    })
    expect(await store.claimStreakGold()).toEqual({ ok: true })
    expect(store.useIlerleme.getState().claimed?.gold).toBe(streakGold(4))
    expect(store.useIlerleme.getState().streak?.data?.claimedToday).toBe(true)
    expect(useGame.getState().balances.gold).toBe(gold)
  })

  it('the screens and the guide call no local gold, quest, streak, trial or notification action', () => {
    for (const f of ['screens/Streak.tsx', 'components/guide/FirstSteps.tsx', 'components/fx/StreakToaster.tsx']) {
      expect(read(f), f).not.toMatch(/claimQuest\(q\.id|\.claimQuest\(|replayTrial|setNotifyOptIn|markStreak|streakPing|questsClaimed|trialReplays|notifyOptIn/)
    }
    expect(read('screens/Profile.tsx')).not.toMatch(/s\.cutoffs|s\.streak\b/)
    expect(read('screens/Leaderboards.tsx')).not.toMatch(/callSim|s\.cutoffs|competition\.windowStart/)
  })
})

describe('the first week reads the server’s counters; one it does not give stays unknown', () => {
  it('done, not done, unknown', () => {
    const counts = store.serverCounts(
      [
        { code: 'sk.close-10', title: '', line: null, target: 10, progress: 3, completed: false, claimed: false, rewardGold: 60, cadence: 'ONCE', route: null },
        { code: 'sk.first-forge', title: '', line: null, target: 1, progress: 0, completed: false, claimed: false, rewardGold: 40, cadence: 'ONCE', route: null },
      ],
      null,
      null,
    )
    const done = FIRST_WEEK.map((d) => store.doneFromServer(d.done, counts))
    expect(done).toEqual([true, false, null, null])
  })
})

describe('parsers keep only the contract', () => {
  it('a record missing a signature field is not a record', () => {
    const r = serverRecord(Date.parse('2026-09-30T00:00:00Z'), { signed: true, paid: true })
    expect(api.parseCutoffRecord(r)).not.toBeNull()
    const { signatureKeyId: _dropped, ...broken } = r
    expect(api.parseCutoffRecord(broken)).toBeNull()
    expect(api.parseCutoffOne(r)).toBeNull() // the one-record answer always carries its canon
  })

  it('the quest list keeps CH’s envelope and drops nothing it shows', () => {
    const body = { data: { available: false, serverNow: '2026-10-01T00:00:00.000Z' } }
    expect(api.parseQuestHome(body)).toEqual({ available: false, serverNow: '2026-10-01T00:00:00.000Z', quests: [] })
    expect(api.parseQuestHome({ available: false })).toBeNull()
  })
})

// ── 4 ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const ILERLEME_CONTRACT_SHA = '24b2d3c7'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const serverAvailable = existsSync(join(SERVER, '.git')) || existsSync(join(SERVER, 'src'))
const hasCommit = (() => {
  if (!serverAvailable) return false
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${ILERLEME_CONTRACT_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()

function serverFile(path: string): string {
  return execFileSync('git', ['-C', SERVER, 'show', `${ILERLEME_CONTRACT_SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
}
function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z]+ = \()/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}
function expectFields(text: string, fields: readonly string[], where: string) {
  for (const f of fields) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\b`))
}

describe.skipIf(!hasCommit)(`the server's source at ${ILERLEME_CONTRACT_SHA} still produces what the progress parsers read`, () => {
  it('routes: /sk/streak(+claim), /sk/trial/replay, /sk/path, /sk/boards/me, /sk/cutoff/next|history|:windowStart, /quests/home|claim', () => {
    const ilerleme = serverFile('src/features/sk-ilerleme/ilerleme.route.ts')
    for (const r of ["get('/streak'", "post('/streak/claim'", "post('/trial/replay'", "get('/path'"]) expect(ilerleme).toContain(`router.${r}`)
    const kesim = serverFile('src/features/sk-kesim/kesim.route.ts')
    for (const r of ["get('/boards/me'", "get('/cutoff/next'", "get('/cutoff/history'", "get('/cutoff/:windowStart'"]) expect(kesim).toContain(`router.${r}`)
    const mounts = serverFile('src/features/sk/sk.kimlikli.route.ts')
    expect(mounts).toMatch(/router\.use\(\['\/boards', '\/cutoff'\], skModulKapisi\(SK_KESIM_BAYRAGI\)\)/)
    expect(mounts).toMatch(/skIlerlemeRouter/)
    const quest = serverFile('src/features/quest/quest.route.ts')
    expect(quest).toMatch(/router\.get\('\/home'[\s\S]*json\(\{ data: await getQuestHome/)
    expect(quest).toMatch(/router\.post\('\/claim'[\s\S]*json\(\{ data: await claimQuest/)
    expect(serverFile('src/app.ts')).toMatch(/app\.use\('\/quests', questRouter\)/)
  })

  it('streak (seri.service.ts SeriDurumu, SeriTalebi, SeriTasi)', () => {
    const src = serverFile('src/features/sk-ilerleme/seri.service.ts')
    expectFields(block(src, /export interface SeriDurumu/), ['currentStreak', 'todayCounted', 'goldToday', 'claimedToday', 'claimDay', 'milestones', 'next', 'daysLeft', 'serverNow'], 'SeriDurumu')
    expectFields(block(src, /export interface SeriTasi/), ['day', 'cosmeticId', 'badgeId', 'reachedAt'], 'SeriTasi')
    expectFields(block(src, /export interface SeriTalebi/), ['gold', 'claimDay', 'currentStreak', 'milestones', 'balances', 'usdCents', 'h2oCenti'], 'SeriTalebi')
    expect(block(src, /export async function seriTalep\(/)).toMatch(/CLAIM_DAY_CLOSED[\s\S]*NOT_PLAYED_TODAY[\s\S]*ALREADY_CLAIMED/)
  })

  it('guide and trial (yol.service.ts, deneme.service.ts, klavye.service.ts)', () => {
    const yol = serverFile('src/features/sk-ilerleme/yol.service.ts')
    expectFields(block(yol, /export interface YolAdimi/), ['id', 'title', 'body', 'route', 'current', 'replay'], 'YolAdimi')
    expectFields(block(yol, /export interface YolDurumu/), ['trial', 'steps', 'progress', 'done', 'total', 'tutorials', 'serverNow'], 'YolDurumu')
    const deneme = serverFile('src/features/sk-ilerleme/deneme.service.ts')
    expectFields(block(deneme, /export interface DenemeDurumu/), ['startedAt', 'endsAt', 'remainingMs', 'ending', 'ended', 'unlocked', 'next', 'keyboards', 'replay', 'allowedToday', 'tier', 'tiers'], 'DenemeDurumu')
    expectFields(block(deneme, /export interface ReplaySonucu/), ['keyboard', 'replayDay'], 'ReplaySonucu')
    expect(deneme).toMatch(/UNKNOWN_TIER[\s\S]*TRIAL_NOT_STARTED[\s\S]*TRIAL_BUSY[\s\S]*REPLAY_USED/)
    const klavye = serverFile('src/features/sk-klavye/klavye.service.ts')
    expectFields(block(klavye, /export interface SkKeyboardDTO/), ['id', 'tier', 'plus', 'name', 'trialEndsAt'], 'SkKeyboardDTO')
  })

  it('quests (quest.service.ts QuestHomeEntry, QuestHomeResult, QuestClaimResult; the sk. prefix)', () => {
    const src = serverFile('src/features/quest/quest.service.ts')
    expectFields(block(src, /export interface QuestHomeEntry/), ['code', 'title', 'line', 'target', 'progress', 'completed', 'claimed', 'rewardGold', 'cadence', 'route'], 'QuestHomeEntry')
    expectFields(block(src, /export interface QuestHomeResult/), ['available', 'serverNow', 'quests'], 'QuestHomeResult')
    expectFields(block(src, /export interface QuestClaimResult/), ['claimed', 'alreadyClaimed', 'reward', 'gold'], 'QuestClaimResult')
    expect(serverFile('src/features/quest/quest.katalogu.ts')).toContain(`export const SK_GOREV_ONEKI = '${api.SK_QUEST_PREFIX}'`)
  })

  it('cutoff records, the next cutoff and the player’s own place (kesim.service.ts, kesim.rules.ts)', () => {
    const src = serverFile('src/features/sk-kesim/kesim.service.ts')
    expectFields(block(src, /const kesimDto = /), [
      'windowStart', 'cutoffAt', 'scheduled', 'lines', 'rentKeyUnits', 'shieldKeyUnits', 'totalKeyUnits', 'keys', 'h2o', 'goldPaid', 'solUsd',
      'summary', 'digest', 'signature', 'signatureKeyId', 'signatureVersion', 'mutationId', 'paidAt',
    ], 'kesimDto')
    expectFields(block(src, /export async function kesimGecmisi\(/), ['records', 'nextCursor'], 'kesimGecmisi')
    expectFields(block(src, /export async function kesimKaydi\(/), ['canon', 'CUTOFF_NOT_FOUND'], 'kesimKaydi')
    expectFields(block(src, /export type BenimKulvarim = /), ['lane', 'label', 'rank', 'score', 'players', 'preview', 'key', 'h2o', 'gold'], 'BenimKulvarim')
    expectFields(block(src, /export async function benimBoardlarim\(/), ['windowStart', 'cutoffAt', 'lanes', 'notInstalled'], 'benimBoardlarim')
    expectFields(block(src, /export async function sonrakiKesim\(/), [
      'nextCutoffAt', 'windowStart', 'remainingMs', 'closesWeek', 'closesMonth', 'lanes', 'pool', 'notInstalled', 'rentDue', 'lastCutoffAt', 'kaynakIzi',
    ], 'sonrakiKesim')
    expect(src).toMatch(/yayinla\('sk:cutoff', \{ windowStart/)
    const rules = serverFile('src/features/sk-kesim/kesim.rules.ts')
    expectFields(block(rules, /export type RewardLine = /), ['lane', 'label', 'rank', 'value', 'key', 'h2o', 'gold', 'share'], 'RewardLine')
    // The cutoff ceremony's lane names: every server lane has its catalog line.
    const ids = [...block(rules, /export const KULVARLAR/).matchAll(/id: '(\w+)'/g)].map((m) => m[1])
    expect(ids.length).toBe(13)
    const fx = JSON.parse(readFileSync(join(SRC, 'i18n', 'en', 'fx.json'), 'utf8')) as Record<string, string>
    for (const id of ids) expect(fx[`cutoff.lane.${id}`], id).toBeTruthy()
  })
})
