// Web Blok 221 (w-trial-221, WEB-TRIAL-MIMARI-NOTU.md §4–§6): the trial's clock goes to the game server.
// The server starts the trial ("Open the terminal" + a connected account, deneme.service.ts trialBaslat), births the
// Ancient and Legendary rows, turns them to embers at minute 30 and closes the positions on them; the web only draws
// what GET /sk/path `trial` says and asks again at the moments the server names. This browser's own trial (StrikeStage
// grantTrial, engine.ts) stays, for a server that has not answered a trial (null, 404, offline): nothing is removed.
//   K  the contract, read from the Server source (SK_SERVER_DIR, pinned 02904ccb):
//      K1 the web's `ServerTrial` keeps exactly `DenemeDurumu`'s field names · K2 "Open the terminal" posts to the route
//      table's `/onboarding/complete` · K3 the WS nudge reason `trial` is in `SkCuzdanDurtuSebebi` · K4 every replay
//      refusal code of the service has a player line, EN and TR.
//   A  the flow (fetch stubbed, a fake session): A1 "Open the terminal" → one POST /sk/onboarding/complete, then the
//      guide is read again · A2 the chip counts `endsAt` down on the game clock (core/clock.ts carries the server's
//      offset) · A3 a new `unlocked` row with atMs > 0 shows the unlock cinematic once; the first answer shows nothing ·
//      A4 `ended` false → true shows the end cinematic; no local position is closed here · A5 the WS `trial` nudge
//      reads the guide and the keyboard slot again · A6 `trial: null`, 404 and offline leave this browser's own trial
//      as the chip's source · A7 the server's trial, once answered, is the only source: no second cinematic from the
//      local clock · A8 a replay keyboard (ended, keyboards > 0) is a five-minute chip and its own cinematics.
//   E  nothing removed: E1 StrikeStage still grants the local trial on the press · E2 engine.ts keeps the local trial
//      block · E3 tests/trial.test.ts is still there.
//   I  the words: the chip and the cinematics keep their keys (appbar:trial*, fx:trialUnlock*, fx:trialEnd*), EN and TR;
//      no new TR line is written here (the ⓘ "prototip" lines are the Server catalog's, Server mirror key).
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BLOK_X151_ROWS } from './helpers/tr-onay'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { API_BASE } from '../src/api/config'
import { parseGuide, type ServerTrial } from '../src/api/ilerleme'
import { setSession } from '../src/api/session'
import { postOnboardingComplete } from '../src/api/strike'
import { clock, setServerOffset } from '../src/core/clock'
import { resources } from '../src/i18n'
import { completeOnboardingOnServer } from '../src/screens/onboarding/complete'
import { chipTrial, dismissServerUnlock, dismissServerEnd, holdTrialNudge, noteServerTrial, onTrialNudge, resetServerTrial, trialView, useDeneme } from '../src/store/sunucu/deneme'
import { refreshGuide, useIlerleme } from '../src/store/sunucu/ilerleme'
import { useServerTerminal } from '../src/store/sunucu/terminal'
import { useGame } from '../src/store/store'

const ROOT = resolve(import.meta.dirname, '..')
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = process.env.SK_SERVER_REF ?? '02904ccb' // Server Blok 206; the trial contract of WEB-TRIAL-MIMARI-NOTU §2
const gitShow = (path: string): string | null => {
  try {
    return execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const DENEME = gitShow('src/features/sk-ilerleme/deneme.service.ts')
const ROUTES = gitShow('src/features/sk/sk.kimlikli.route.ts')
const SOCKET = gitShow('src/features/sk-cuzdan/cuzdan.socket.ts')
const SERVER_PRESENT = DENEME != null && ROUTES != null && SOCKET != null

// ── Server-shaped bodies ────────────────────────────────────────────────────────────────────────────────────────────

const MIN = 60_000
const T0 = Date.parse('2026-10-15T12:00:00.000Z')
const iso = (ms: number) => new Date(ms).toISOString()
const ENDS = T0 + DEMO.trial.durationMs
const KB_P = { id: 'kb-p', tier: 'paragon', plus: 30, name: 'Paragon +30', equipped: true, trialEndsAt: iso(ENDS), status: 'ACTIVE' }
const KB_A = { id: 'kb-a', tier: 'ancient', plus: 150, name: 'Ancient +150', equipped: false, trialEndsAt: iso(ENDS), status: 'ACTIVE' }
const U = { paragon: { tier: 'paragon', plus: 30, atMs: 0 }, ancient: { tier: 'ancient', plus: 150, atMs: 10 * MIN }, legendary: { tier: 'legendary', plus: 250, atMs: 20 * MIN } }
const REPLAY = { allowedToday: false, tier: null, tiers: ['paragon', 'ancient', 'legendary'] }
const trialAt = (elapsedMin: number, over: Partial<Record<string, unknown>> = {}) => {
  const now = T0 + elapsedMin * MIN
  const remaining = Math.max(0, ENDS - now)
  const unlocked = Object.values(U).filter((u) => u.atMs <= elapsedMin * MIN)
  const next = remaining > 0 ? (Object.values(U).find((u) => u.atMs > elapsedMin * MIN) ?? null) : null
  return { startedAt: iso(T0), endsAt: iso(ENDS), remainingMs: remaining, ending: remaining > 0 && remaining <= DEMO.trial.endWarnMs, ended: remaining <= 0, unlocked, next, keyboards: remaining > 0 ? [KB_P, ...(elapsedMin >= 10 ? [KB_A] : [])] : [], replay: REPLAY, ...over }
}
const guideWith = (trial: unknown, now = T0) => ({ trial, steps: [], progress: { done: 0, total: 3 }, tutorials: [], serverNow: iso(now) })
const parsedTrial = (elapsedMin: number, over: Partial<Record<string, unknown>> = {}): ServerTrial => parseGuide(guideWith(trialAt(elapsedMin, over)))!.trial!

// ── fetch stub ──────────────────────────────────────────────────────────────────────────────────────────────────────

type Reply = { status: number; body?: unknown } | 'network'
type Call = { method: string; path: string }
function serve(routes: Record<string, Reply | Reply[]>): Call[] {
  const calls: Call[] = []
  const turns = new Map<string, number>()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const full = new URL(url, 'http://web.test').pathname
      const path = full.startsWith(API_BASE) ? full.slice(API_BASE.length) : full
      calls.push({ method, path })
      const key = `${method} ${path}`
      const route = routes[key]
      if (route === undefined) return new Response(JSON.stringify({ status: 'error', message: 'no route' }), { status: 404 })
      const list = Array.isArray(route) ? route : [route]
      const n = turns.get(key) ?? 0
      turns.set(key, n + 1)
      const reply = list[Math.min(n, list.length - 1)]!
      if (reply === 'network') throw new TypeError('network')
      return new Response(reply.body === undefined ? '' : JSON.stringify(reply.body), { status: reply.status })
    }),
  )
  return calls
}
const ok = (body: unknown, status = 200) => ({ status, body })
const signIn = () => setSession({ uid: 'u1', token: async () => 'token' })
const calls = (list: Call[], key: string) => list.filter((c) => `${c.method} ${c.path}` === key).length

beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  setServerOffset(0)
  resetServerTrial()
  useIlerleme.setState({ guide: undefined })
  useServerTerminal.setState({ slots: undefined })
  useGame.setState({ keyboards: [], trialStartedAt: null, trialEndedAt: null, trialUnlockShow: null, trialEndShow: null, onboardingDone: false } as never)
})
afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

// ── K · the contract from the Server source ─────────────────────────────────────────────────────────────────────────

describe.skipIf(!SERVER_PRESENT)('K · the contract, read from the Server source', () => {
  it('K1 ServerTrial keeps exactly DenemeDurumu’s field names', () => {
    const m = /export interface DenemeDurumu \{([\s\S]*?)\n\}/.exec(DENEME!)
    expect(m).not.toBeNull()
    const server = [...m![1]!.matchAll(/^\s*(\w+)\??:/gm)].map((x) => x[1]).sort()
    const web = Object.keys(parsedTrial(5)).sort()
    expect(web).toEqual(server)
    const replay = /replay: \{ (.*?) \}/.exec(DENEME!.slice(m!.index))![1]!
    expect(Object.keys(parsedTrial(5).replay).sort()).toEqual([...replay.matchAll(/(\w+):/g)].map((x) => x[1]).sort())
  })
  it('K2 "Open the terminal" posts to the route table’s /onboarding/complete', () => {
    expect(ROUTES).toMatch(/router\.post\('\/onboarding\/complete'/)
    const list = serve({ 'POST /sk/onboarding/complete': ok({ completed: true, lastBeat: null }, 201) })
    signIn()
    return postOnboardingComplete().then(() => expect(list.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /sk/onboarding/complete']))
  })
  it('K3 the WS nudge reason `trial` is one of the server’s', () => {
    const union = /export type SkCuzdanDurtuSebebi =([\s\S]*?);/.exec(SOCKET!)![1]!
    expect(union).toMatch(/'trial'/)
    expect(read('src/store/sunucu/deneme.ts')).toMatch(/'trial'/)
  })
  it('K4 every replay refusal code of the service has a player line, EN and TR', () => {
    // Web Blok 440: the message may be in any quote (Server KARAR 91, f93d06c5, put "Today's replay is used" in double
    // quotes and a single-quote-only pattern lost REPLAY_USED); every `new HttpError(` of the service must yield its code.
    const all = [...DENEME!.matchAll(/new HttpError\(\d+, (?:'[^']*'|"[^"]*"|`[^`]*`), undefined, '([A-Z_]+)'\)/g)].map((x) => x[1]!)
    expect(all.length).toBe(DENEME!.split('new HttpError(').length - 1)
    const codes = all.filter((c) => c !== 'TRIAL_ALREADY_STARTED')
    expect(codes.length).toBeGreaterThanOrEqual(4)
    for (const code of codes) for (const lang of ['en', 'tr'] as const) expect(resources[lang]?.appbar?.[`guide.replay.code.${code}`], `${lang} ${code}`).toBeTypeOf('string')
  })
})

// ── A · the flow ────────────────────────────────────────────────────────────────────────────────────────────────────

describe('A · the flow: the server’s trial is what the chip and the cinematics draw', () => {
  it('A1 "Open the terminal" posts the completion once and reads the guide again', async () => {
    const list = serve({
      'POST /sk/onboarding/complete': ok({ completed: true, lastBeat: null }, 201),
      'GET /sk/path': ok(guideWith(trialAt(0))),
    })
    signIn()
    await completeOnboardingOnServer()
    expect(calls(list, 'POST /sk/onboarding/complete')).toBe(1)
    expect(calls(list, 'GET /sk/path')).toBe(1)
    expect(useIlerleme.getState().guide?.data?.trial?.startedAt).toBe(iso(T0))
    // Signed out: nothing is asked.
    setSession(null)
    await completeOnboardingOnServer()
    expect(calls(list, 'POST /sk/onboarding/complete')).toBe(1)
  })

  it('A2 the chip counts endsAt down on the game clock, which carries the server’s offset', () => {
    const trial = parsedTrial(5)
    const v = trialView(trial, T0 + 5 * MIN)
    expect(v.phase).toBe('live')
    expect(v.remainingMs).toBe(25 * MIN)
    expect(v.keyboard?.id).toBe('kb-p')
    // The device clock is 90 s ahead of the server's: the chip still reads the server's 25:00 on the game clock.
    setServerOffset(-90_000)
    vi.setSystemTime(T0 + 5 * MIN + 90_000)
    expect(trialView(trial, clock.now()).remainingMs).toBe(25 * MIN)
    expect(trialView(parsedTrial(29.6), T0 + 29.6 * MIN).phase).toBe('ending')
    expect(trialView(parsedTrial(30), T0 + 30 * MIN).phase).toBe('ended')
    expect(trialView(null, T0).phase).toBe('none')
  })

  it('A3 a new unlocked row with atMs > 0 shows the unlock cinematic once; the first answer shows nothing', () => {
    noteServerTrial(parsedTrial(5), T0 + 5 * MIN)
    expect(useDeneme.getState().unlockShow).toBeNull()
    noteServerTrial(parsedTrial(9), T0 + 9 * MIN)
    expect(useDeneme.getState().unlockShow).toBeNull()
    noteServerTrial(parsedTrial(10), T0 + 10 * MIN)
    expect(useDeneme.getState().unlockShow).toEqual({ tier: 'ancient', plus: 150, keyboardId: 'kb-a', replay: false })
    // The same answer again: no second cinematic.
    dismissServerUnlock()
    noteServerTrial(parsedTrial(11), T0 + 11 * MIN)
    expect(useDeneme.getState().unlockShow).toBeNull()
    // A page opened at minute 12 (first answer): the Paragon and the Ancient are already there, no cinematic.
    resetServerTrial()
    noteServerTrial(parsedTrial(12), T0 + 12 * MIN)
    expect(useDeneme.getState().unlockShow).toBeNull()
  })

  it('A4 ended false → true shows the end cinematic with the keyboards that went; no local position is closed here', () => {
    const closeLocal = vi.fn()
    useGame.setState({ positions: [{ id: 'p1', keyboardId: 'kb-p' }], closePosition: closeLocal } as never)
    noteServerTrial(parsedTrial(25), T0 + 25 * MIN)
    noteServerTrial(parsedTrial(30), T0 + 30 * MIN)
    expect(useDeneme.getState().endShow).toEqual({ tiers: ['paragon', 'ancient'], at: T0 + 30 * MIN, replay: false })
    expect(closeLocal).not.toHaveBeenCalled()
    dismissServerEnd()
    expect(useDeneme.getState().endShow).toBeNull()
    // Already ended on the first answer: no cinematic (the trial ended while the page was closed).
    resetServerTrial()
    noteServerTrial(parsedTrial(40), T0 + 40 * MIN)
    expect(useDeneme.getState().endShow).toBeNull()
  })

  it('A5 the WS trial nudge reads the guide and the keyboard slot again', async () => {
    const list = serve({
      'GET /sk/path': ok(guideWith(trialAt(10), T0 + 10 * MIN)),
      'GET /sk/keyboard/equipped': ok({ equipped: null, keyboards: [] }),
    })
    signIn()
    // The listener is the one holdTrialNudge hands to the socket (WS `sk:wallet`, sk-cuzdan/cuzdan.socket.ts).
    expect(read('src/store/sunucu/deneme.ts')).toMatch(/onFrame\('sk:wallet', onTrialNudge\)/)
    onTrialNudge({ userId: 'u1', reason: 'forge' })
    await vi.advanceTimersByTimeAsync(10)
    expect(calls(list, 'GET /sk/path')).toBe(0)
    onTrialNudge({ userId: 'u1', reason: 'trial' })
    await vi.advanceTimersByTimeAsync(10)
    expect(calls(list, 'GET /sk/path')).toBe(1)
    expect(calls(list, 'GET /sk/keyboard/equipped')).toBe(1)
    expect(typeof holdTrialNudge).toBe('function')
  })

  it('A6 trial null, 404 and offline leave this browser’s own trial as the chip’s source', () => {
    const local = [{ id: 'trial-paragon', tier: 'paragon', plus: 30, trialEndsAt: T0 + 20 * MIN }]
    for (const guide of [undefined, { data: null, reason: 'closed' as const }, { data: null, reason: 'offline' as const }, { data: parseGuide(guideWith(null)), reason: null }]) {
      const chip = chipTrial(guide as never, local as never, T0)
      expect(chip?.source, JSON.stringify(guide)).toBe('local')
      expect(chip?.remainingMs).toBe(20 * MIN)
      expect(chip?.tier).toBe('paragon')
    }
    expect(chipTrial(undefined, [] as never, T0)).toBeNull()
  })

  it('A7 the server’s trial, once answered, is the only source: the local clock makes no chip and no cinematic', async () => {
    const local = [{ id: 'trial-paragon', tier: 'paragon', plus: 30, trialEndsAt: T0 + 20 * MIN }]
    const guide = { data: parseGuide(guideWith(trialAt(5))), reason: null }
    const chip = chipTrial(guide as never, local as never, T0 + 5 * MIN)
    expect(chip?.source).toBe('server')
    expect(chip?.remainingMs).toBe(25 * MIN)
    // The server's trial ended, the local one still running: the chip is the guide's (no trial), not the local clock.
    expect(chipTrial({ data: parseGuide(guideWith(trialAt(30))), reason: null } as never, local as never, T0 + 30 * MIN)).toBeNull()
    // engine.ts: with the server's trial answered the local phases pass in silence (no show flags).
    useIlerleme.setState({ guide: guide as never })
    const { localTrialShows } = await import('../src/store/sunucu/deneme')
    expect(localTrialShows()).toBe(false)
    useIlerleme.setState({ guide: undefined })
    expect(localTrialShows()).toBe(true)
    // engine.ts asks it on every tick and hands it to both local cues (the interval itself is not run here).
    const engine = read('src/store/engine.ts')
    expect(engine).toMatch(/const shows = localTrialShows\(\)/)
    expect(engine).toMatch(/grantTrialUnlock\(u\.tier, u\.plus, now, u\.atMs > 0 && shows\)/)
    expect(engine).toMatch(/endTrial\(now, !stale && shows\)/)
  })

  it('A8 a replay keyboard is a five-minute chip with its own cinematics', () => {
    const KB_R = { ...KB_A, id: 'kb-r', trialEndsAt: iso(T0 + 60 * MIN + 5 * MIN) }
    const ended = parsedTrial(60)
    noteServerTrial(ended, T0 + 60 * MIN)
    const replay = parsedTrial(60, { keyboards: [KB_R], replay: { allowedToday: false, tier: 'ancient', tiers: REPLAY.tiers } })
    noteServerTrial(replay, T0 + 60 * MIN)
    expect(useDeneme.getState().unlockShow).toEqual({ tier: 'ancient', plus: 150, keyboardId: 'kb-r', replay: true })
    const v = trialView(replay, T0 + 61 * MIN)
    expect(v.phase).toBe('replay')
    expect(v.remainingMs).toBe(4 * MIN)
    expect(v.keyboard?.id).toBe('kb-r')
    noteServerTrial(ended, T0 + 65 * MIN)
    expect(useDeneme.getState().endShow).toEqual({ tiers: ['ancient'], at: T0 + 65 * MIN, replay: true })
  })

  it('A1b the guide is read again on demand, for this session only', async () => {
    const list = serve({ 'GET /sk/path': ok(guideWith(trialAt(0))) })
    await refreshGuide()
    expect(calls(list, 'GET /sk/path')).toBe(0)
    signIn()
    await refreshGuide()
    expect(calls(list, 'GET /sk/path')).toBe(1)
    expect(useIlerleme.getState().guide?.data?.trial?.endsAt).toBe(iso(ENDS))
  })
})

// ── E · nothing removed ─────────────────────────────────────────────────────────────────────────────────────────────

describe('E · nothing removed: the local trial stays until the server path is proven', () => {
  it('E1 StrikeStage still grants the local trial on the press', () => {
    expect(read('src/screens/onboarding/StrikeStage.tsx')).toMatch(/useGame\.getState\(\)\.grantTrial\(clock\.now\(\)\)/)
  })
  it('E2 engine.ts keeps the local trial block', () => {
    const engine = read('src/store/engine.ts')
    expect(engine).toMatch(/trialPhase\(s\.trialStartedAt, now\)/)
    expect(engine).toMatch(/grantTrialUnlock\(/)
    expect(engine).toMatch(/\.endTrial\(now/)
  })
  it('E3 tests/trial.test.ts is still there', () => {
    expect(existsSync(join(ROOT, 'tests/trial.test.ts'))).toBe(true)
  })
})

// ── I · the words ───────────────────────────────────────────────────────────────────────────────────────────────────

describe('I · the words stay: the chip and the cinematics keep their keys, EN and TR', () => {
  it('I1 appbar:trial*, fx:trialUnlock* and fx:trialEnd* exist in both languages and the components still use them', () => {
    for (const lang of ['en', 'tr'] as const) {
      for (const k of ['trial', 'trial.ends', 'trial.aria']) expect(resources[lang]?.appbar?.[k], `${lang} appbar:${k}`).toBeTypeOf('string')
      for (const k of ['trialUnlock.minute', 'trialUnlock.replay', 'trialUnlock.timeLeft', 'trialUnlock.equip', 'trialEnd.title', 'trialEnd.minute30', 'trialEnd.fiveMinutesUp']) expect(resources[lang]?.fx?.[k], `${lang} fx:${k}`).toBeTypeOf('string')
    }
    expect(read('src/components/layout/AppBar.tsx')).toMatch(/t\('appbar:trial\.ends'\)/)
    expect(read('src/components/fx/TrialUnlockCinematic.tsx')).toMatch(/t\('trialUnlock\.minute'/)
    expect(read('src/components/fx/TrialEndCinematic.tsx')).toMatch(/t\('trialEnd\.minute30'\)/)
  })
  it('I2 no new TR line in this block: the unapproved ledger did not grow', () => {
    const ledger = JSON.parse(read('src/i18n/tr-onaysiz.json')) as Record<string, string[]>
    // TR reads 28 + 29 (karne/web/tr-onay-29/okuma.json) emptied the ledger: nothing this block left is listed.
    // TR read 41 (karne/web/tr-onay-41/okuma.json) approved Blok 322's three rows: no exception, any row is a leak.
    expect(Object.entries(ledger).flatMap(([ns, ks]) => ks.map((k) => `${ns}:${k}`)).filter((id) => !BLOK_X151_ROWS.includes(id))).toEqual([]) // X151-web rows (BLOK_X151_ROWS, Onay 278 pending) counted out by name
  })
})
