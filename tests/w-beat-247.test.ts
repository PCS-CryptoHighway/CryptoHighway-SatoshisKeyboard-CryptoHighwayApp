// Web Blok 247 (w-beat-247, IOS-RN-TRIAL-MIMARI-NOTU.md top ⚠ and §8 row W): the awakening's beats go to the game server.
// Server onboardingTamamla (onboarding.service.ts) answers 409 ONBOARDING_NOT_STARTED when the account has no
// skOnboarding row, and only POST /sk/onboarding/beat (beatKaydet, monotone) births that row. Before this slice the web
// posted only /sk/onboarding/complete, so an account that woke up only on the web got 409 and its server trial never
// started. Now every beat the player enters is written (fire-and-forget, the iOS vurusYaz twin) and "Open the terminal"
// writes the last beat and waits for it before the completion.
//   K  the contract, read from the Server source (SK_SERVER_DIR, default ../Server-180, pinned 02904ccb):
//      K1 the route table posts /onboarding/beat with a body validated against SK_BEATS · K2 every web beat id (BEATS
//      + 'waking') is a Server SK_BEATS name, in the same order (the map is the identity) · K3 the service still refuses
//      a completion without a row (the reason this slice exists).
//   A  the flow (fetch stubbed, a fake session): A1 entering a beat posts /sk/onboarding/beat with that beat's name ·
//      A2 no session → nothing is posted · A3 a web-only account (no beat ever reached the server) against a stub that
//      409s complete without a prior beat → the final answer is complete 201 and the guide is read again · A4 the
//      session turns into another player's while the last beat is on its way → no completion for that player.
//   E  nothing removed: the local trial path (setOnboardingDone, StrikeStage grantTrial) and postOnboardingComplete stay.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BEATS, type BeatId } from '@ch/sk-core/config/onboarding-beats'
import { API_BASE } from '../src/api/config'
import { setSession } from '../src/api/session'
import { postOnboardingBeat, postOnboardingComplete } from '../src/api/strike'
import { completeOnboardingOnServer } from '../src/screens/onboarding/complete'
import { useOnboarding } from '../src/screens/onboarding/onboarding'
import { useIlerleme } from '../src/store/sunucu/ilerleme'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server-180'))
const SHA = process.env.SK_SERVER_REF ?? '02904ccb' // Server Blok 206; the onboarding contract of WEB-TRIAL-MIMARI-NOTU §2
const gitShow = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const ROUTES = gitShow('src/features/sk/sk.kimlikli.route.ts')
const RULES = gitShow('src/features/sk-onboarding/onboarding.rules.ts')
const CONTROLLER = gitShow('src/features/sk-onboarding/onboarding.controller.ts')
const SERVICE = gitShow('src/features/sk-onboarding/onboarding.service.ts')
const SERVER_PRESENT = ROUTES != null && RULES != null && CONTROLLER != null && SERVICE != null

// The web's beat ids in the order the awakening walks them ('waking' sits between 'prompt' and 'awake', Landing.tsx).
const WEB_BEATS: BeatId[] = ['intro', 'prompt', 'waking', ...BEATS.map((b) => b.id).filter((id) => id !== 'intro' && id !== 'prompt')]

// ── fetch stub ──────────────────────────────────────────────────────────────────────────────────────────────────────

type Call = { method: string; path: string; body: unknown }
type Handler = (call: Call) => { status: number; body?: unknown }
function serve(handler: Handler): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const full = new URL(url, 'http://web.test').pathname
      const path = full.startsWith(API_BASE) ? full.slice(API_BASE.length) : full
      const body = typeof init?.body === 'string' && init.body ? JSON.parse(init.body) : undefined
      const call = { method, path, body }
      calls.push(call)
      const reply = handler(call)
      return new Response(reply.body === undefined ? '' : JSON.stringify(reply.body), { status: reply.status })
    }),
  )
  return calls
}
const GATE = (completed: boolean, lastBeat: string | null) => ({ completed, lastBeat, firstStrikeRewarded: null, firstStrikeGold: null })
const signIn = (uid = 'u1') => setSession({ uid, token: async () => `token-${uid}` })
const beatsPosted = (list: Call[]) => list.filter((c) => c.method === 'POST' && c.path === '/sk/onboarding/beat').map((c) => (c.body as { beat: string }).beat)
const count = (list: Call[], key: string) => list.filter((c) => `${c.method} ${c.path}` === key).length
// The beat post is fire-and-forget: let its promise chain run.
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
  await new Promise((r) => setTimeout(r, 0))
}

// The Server's onboarding, as 02904ccb holds it: a row is born by the first beat; complete without a row is 409.
function onboardingServer(): Handler {
  const rows = new Map<string, { lastBeat: string; completed: boolean }>()
  return (call) => {
    const uid = 'u1'
    if (call.method === 'POST' && call.path === '/sk/onboarding/beat') {
      const beat = (call.body as { beat?: string } | undefined)?.beat
      if (!beat || !(WEB_BEATS as string[]).includes(beat)) return { status: 400, body: { status: 'error', message: 'unknown beat' } }
      const row = rows.get(uid)
      if (!row) rows.set(uid, { lastBeat: beat, completed: false })
      else if ((WEB_BEATS as string[]).indexOf(beat) > (WEB_BEATS as string[]).indexOf(row.lastBeat)) row.lastBeat = beat
      const now = rows.get(uid)!
      return { status: 200, body: { ...GATE(now.completed, now.lastBeat), advanced: true } }
    }
    if (call.method === 'POST' && call.path === '/sk/onboarding/complete') {
      const row = rows.get(uid)
      if (!row) return { status: 409, body: { status: 'error', message: 'The awakening has not started', code: 'ONBOARDING_NOT_STARTED' } }
      const created = !row.completed
      row.completed = true
      return { status: created ? 201 : 200, body: GATE(true, row.lastBeat) }
    }
    if (call.method === 'GET' && call.path === '/sk/path') return { status: 200, body: { trial: null, steps: [], progress: { done: 0, total: 3 }, tutorials: [], serverNow: new Date().toISOString() } }
    return { status: 404, body: { status: 'error', message: 'no route' } }
  }
}

beforeEach(() => {
  setSession(null)
  useOnboarding.getState().reset()
  useIlerleme.setState({ guide: undefined })
})
afterEach(() => {
  setSession(null)
  useOnboarding.getState().reset()
  vi.unstubAllGlobals()
})

// ── K · the contract from the Server source ─────────────────────────────────────────────────────────────────────────

describe.skipIf(!SERVER_PRESENT)('K · the contract, read from the Server source', () => {
  it('K1 the route table posts /onboarding/beat, its body is { beat } from SK_BEATS', async () => {
    expect(ROUTES).toMatch(/router\.post\('\/onboarding\/beat', validator\(beatKaydetSchema\), beatKaydetHandler\)/)
    expect(CONTROLLER).toMatch(/beatKaydetSchema = z\.object\(\{[\s\S]*?beat: z\.enum\(SK_BEATS/)
    const list = serve(() => ({ status: 200, body: GATE(false, 'awake') }))
    signIn()
    const r = await postOnboardingBeat('awake')
    expect(r.ok).toBe(true)
    expect(list.map((c) => [c.method, c.path, c.body])).toEqual([['POST', '/sk/onboarding/beat', { beat: 'awake' }]])
  })
  it('K2 every web beat id is a Server SK_BEATS name, in the same order', () => {
    const m = /export const SK_BEATS = \[([\s\S]*?)\] as const/.exec(RULES!)
    expect(m).not.toBeNull()
    const server = [...m![1]!.matchAll(/'([a-z-]+)'/g)].map((x) => x[1]!)
    expect(WEB_BEATS).toEqual(server)
    // Landing.tsx walks 'waking' between 'prompt' and 'awake'.
    expect(read('src/screens/Landing.tsx')).toMatch(/patch\(\{ beat: 'waking'/)
  })
  it('K3 the service refuses a completion without a beat row (409 ONBOARDING_NOT_STARTED)', () => {
    expect(SERVICE).toMatch(/HttpError\(409, 'The awakening has not started', undefined, 'ONBOARDING_NOT_STARTED'\)/)
    expect(SERVICE).toMatch(/createMany\(\{ data: \{ userId: uid, lastBeat: beat/)
  })
})

// ── A · the flow ────────────────────────────────────────────────────────────────────────────────────────────────────

describe('A · the flow: the server hears every beat, and the last one before "Open the terminal"', () => {
  it('A1 entering a beat posts /sk/onboarding/beat with that beat’s name', async () => {
    const list = serve(onboardingServer())
    signIn()
    for (const beat of ['prompt', 'waking', 'awake', 'strike-offer'] as const) useOnboarding.getState().patch({ beat })
    await settle()
    expect(beatsPosted(list)).toEqual(['prompt', 'waking', 'awake', 'strike-offer'])
    // The same beat again (a patch that does not move the beat) is not a second post.
    useOnboarding.getState().patch({ beat: 'strike-offer', strikeNote: null })
    await settle()
    expect(beatsPosted(list)).toHaveLength(4)
  })

  it('A2 no session → no beat is posted', async () => {
    const list = serve(onboardingServer())
    for (const beat of ['prompt', 'waking', 'awake'] as const) useOnboarding.getState().patch({ beat })
    await settle()
    expect(list).toHaveLength(0)
    await completeOnboardingOnServer()
    expect(list).toHaveLength(0)
  })

  it('A3 a web-only account: the stub 409s complete without a beat, the web still ends on complete 201', async () => {
    const list = serve(onboardingServer())
    // The awakening ran before the session existed (no beat reached the server), then the account signs in.
    for (const beat of WEB_BEATS) useOnboarding.getState().patch({ beat })
    await settle()
    expect(list).toHaveLength(0)
    signIn()
    // The stub-guard: this server really refuses a bare completion.
    const bare = await postOnboardingComplete()
    expect(bare.ok).toBe(false)
    list.length = 0
    await completeOnboardingOnServer()
    const keys = list.map((c) => `${c.method} ${c.path}`)
    expect(keys[0]).toBe('POST /sk/onboarding/beat')
    expect(beatsPosted(list)).toEqual(['arcade-result'])
    expect(keys.indexOf('POST /sk/onboarding/complete')).toBeGreaterThan(0)
    const done = await postOnboardingComplete()
    expect(done.ok && done.data.completed).toBe(true)
    expect(count(list, 'GET /sk/path')).toBe(1)
  })

  it('A3b the completion answers 201 on the first try once the last beat is accepted', async () => {
    const handler = onboardingServer()
    const statuses: number[] = []
    serve((c) => {
      const r = handler(c)
      if (c.path === '/sk/onboarding/complete') statuses.push(r.status)
      return r
    })
    signIn()
    await completeOnboardingOnServer()
    expect(statuses).toEqual([201])
  })

  it('A4 the session turns into another player’s while the last beat is on its way → no completion', async () => {
    const handler = onboardingServer()
    const list = serve((c) => {
      if (c.path === '/sk/onboarding/beat') signIn('u2')
      return handler(c)
    })
    signIn('u1')
    await completeOnboardingOnServer()
    expect(count(list, 'POST /sk/onboarding/beat')).toBe(1)
    expect(count(list, 'POST /sk/onboarding/complete')).toBe(0)
    expect(count(list, 'GET /sk/path')).toBe(0)
  })
})

// ── E · nothing removed ─────────────────────────────────────────────────────────────────────────────────────────────

describe('E · nothing removed', () => {
  it('E1 the local path stays: setOnboardingDone at "Open the terminal", the local trial grant, the bare completion call', () => {
    expect(read('src/screens/onboarding/ArcadeStage.tsx')).toMatch(/setOnboardingDone\(true\)[\s\S]*?completeOnboardingOnServer\(\)/)
    expect(read('src/screens/onboarding/StrikeStage.tsx')).toMatch(/grantTrial/)
    expect(read('src/api/strike.ts')).toMatch(/export const postOnboardingComplete = /)
  })
})
