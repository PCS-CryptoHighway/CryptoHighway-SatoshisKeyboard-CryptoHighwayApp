import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// w-info-sunucu-sayac (Blok 65) · the info sheets' live rows for the streak, its gold and milestones, the quests, the
// first week and the trial path read the SAME server answers the screens draw (GET /sk/streak, /sk/path, /quests/home;
// store/sunucu/ilerleme.ts) — one role, one counter (DERSLER Kural 3). Without the server's answer a row reads "—";
// it never falls back to this browser's own counters (game.streak, questSnapshot, pathCheck, trialStartedAt).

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
const api = await import('../src/api/ilerleme')
const store = await import('../src/store/sunucu/ilerleme')
const { INFO_LIVE } = await import('../src/content/info/live')
const { fmtDaysT } = await import('../src/i18n/days')
const { fmtClock } = await import('@ch/sk-core/core/format')
const { streakGold } = await import('@ch/sk-core/rules/growth')

const NOW = Date.UTC(2026, 9, 8, 12)
const MIN = 60_000
const SRC = join(import.meta.dirname, '..', 'src')
const read = (p: string) => readFileSync(join(SRC, p), 'utf8')

// The server's answers, as the screens hold them.
const serverStreak = api.parseStreak({
  currentStreak: 5,
  todayCounted: true,
  goldToday: 18,
  claimedToday: false,
  claimDay: '2026-10-08',
  milestones: [
    { day: 7, cosmeticId: 'caps-pilot-light', badgeId: 'badge-streak-7', reachedAt: '2026-10-01T09:00:00.000Z' },
    { day: 30, cosmeticId: 'caps-steady-flame', badgeId: 'badge-streak-30', reachedAt: null },
  ],
  next: { day: 30, cosmeticId: 'caps-steady-flame', badgeId: 'badge-streak-30', daysLeft: 25 },
  serverNow: new Date(NOW).toISOString(),
})!
const serverGuide = api.parseGuide({
  trial: {
    startedAt: new Date(NOW - 10 * MIN).toISOString(),
    endsAt: new Date(NOW + 20 * MIN).toISOString(),
    remainingMs: 20 * MIN,
    ending: false,
    ended: false,
    unlocked: [{ tier: 'rare', plus: 0, atMs: 0 }],
    next: { tier: 'legendary', plus: 0, atMs: 15 * MIN },
    keyboards: [],
    replay: { allowedToday: true, tier: null, tiers: [] },
  },
  steps: [{ id: 'forge', title: 'Forge', body: '', route: null, current: true, replay: null }],
  progress: { done: 4, total: 12 },
  week: [
    { day: 1, id: 'week-1', title: 'First position', done: true },
    { day: 2, id: 'week-2', title: 'Quantum Reforge', done: false },
    { day: 3, id: 'week-3', title: 'Ranked', done: null },
    { day: 4, id: 'week-4', title: 'Leaderboard reward', done: false },
  ],
  tutorials: [],
  serverNow: new Date(NOW).toISOString(),
})!
const quest = (code: string, completed: boolean, claimed: boolean, rewardGold: number) => ({
  code, title: code, line: null, target: 1, progress: completed ? 1 : 0, completed, claimed, rewardGold, cadence: 'ONCE' as const, route: null,
})
const serverQuests = [quest('sk.first-forge', true, true, 40), quest('sk.first-pack', true, false, 40), quest('sk.close-10', false, false, 60)]

const ctx = () => ({ game: useGame.getState(), now: NOW, quote: () => undefined, server: store.serverProgress() })
const rows = (id: string) => INFO_LIVE[id as keyof typeof INFO_LIVE]!(ctx())
const value = (id: string, i: number) => rows(id)[i]![1]

// This browser's own counters, set to values the server never says: none of them may reach a row.
// Web Blok 149 (w-saat-yilsonu): the run's world is pinned to NOW's. A random worldSeed put 77 or 100 on council.seats'
// seat-21 line in 0.91 % of runs (the year-end red); windowStart follows NOW's day, not the run's (shifted) clock.
beforeEach(() => {
  useGame.setState({
    worldSeed: 'w-info-sunucu-sayac',
    competition: { ...useGame.getState().competition, windowStart: Date.UTC(2026, 9, 8) },
    streak: { days: 77, lastDay: '2026-10-08' },
    streakMilestones: [7, 30, 100],
    questsClaimed: [],
    trialStartedAt: null,
    trialEndedAt: null,
  } as never)
  store.useIlerleme.setState({ streak: undefined, guide: undefined, quests: undefined })
})
const withServer = () =>
  store.useIlerleme.setState({
    streak: { data: serverStreak, reason: null },
    guide: { data: serverGuide, reason: null },
    quests: { data: serverQuests, reason: null },
  })

const IDS = ['streak.page', 'streak.gold', 'streak.milestones', 'bar.streak', 'council.seats', 'quests.page', 'week.page', 'trial.path', 'bar.trial']

describe('an info row says what the screen says: the server’s counter', () => {
  it('the streak: the same Day N the Streak screen draws (currentStreak), its milestones and its gold', () => {
    withServer()
    expect(value('streak.page', 0)).toBe(fmtDaysT(5))
    expect(value('streak.page', 3)).toMatch(/\b30\b/)
    expect(value('bar.streak', 0)).toBe(fmtDaysT(5))
    expect(value('bar.streak', 2)).toMatch(new RegExp(`\\b${streakGold(6)}\\b`))
    expect(value('council.seats', 0)).toBe(fmtDaysT(5))
    // Reached = the server's reachedAt, not this browser's list (7, 30, 100).
    expect(value('streak.milestones', 0)).toMatch(/\b7\b/)
    expect(value('streak.milestones', 0)).not.toMatch(/30|100/)
    expect(value('streak.milestones', 1)).toContain(fmtDaysT(25))
    // Kept today, not claimed yet: the server's goldToday waits for the claim (D3); it is not "paid".
    expect(value('streak.gold', 0)).toMatch(/\b18\b/)
    expect(value('streak.gold', 0)).not.toMatch(/paid/i)
    expect(value('streak.gold', 1)).toMatch(new RegExp(`\\b${streakGold(6)}\\b`))
  })

  it('the quests: the server’s SK rows (claimed, ready, still to earn)', () => {
    withServer()
    expect(value('quests.page', 0)).toMatch(/\b1\b.*\b3\b/)
    expect(value('quests.page', 1)).toMatch(/\b1\b.*\b40\b/)
    expect(value('quests.page', 2)).toMatch(/\b100\b/)
  })

  it('the first week: the server’s rows and words', () => {
    withServer()
    expect(value('week.page', 0)).toMatch(/\b1\b.*\b4\b/)
    expect(value('week.page', 1)).toContain('Quantum Reforge')
  })

  it('the trial and its path: the server’s clock and step count', () => {
    withServer()
    expect(value('trial.path', 0)).toBe(fmtClock(20 * MIN))
    expect(value('trial.path', 1)).toContain(fmtClock(5 * MIN))
    expect(value('trial.path', 2)).toMatch(/\b4\b.*\b12\b/)
    expect(value('bar.trial', 0)).toBe(fmtClock(20 * MIN))
  })

  it('no row carries this browser’s own counter', () => {
    withServer()
    for (const id of IDS) for (const [, v] of rows(id)) expect(v, id).not.toMatch(/\b77\b|\b6\b of\b/)
  })
})

describe('without the server’s answer: "—", never the browser’s counter', () => {
  it('every one of these rows', () => {
    for (const id of IDS) {
      const r = rows(id)
      expect(r.length, id).toBeGreaterThan(0)
      for (const [, v] of r) expect(v, id).not.toMatch(/\b77\b|\b100\b/)
    }
    expect(value('streak.page', 0)).toBe('—')
    expect(value('streak.gold', 0)).toBe('—')
    expect(value('streak.milestones', 0)).toBe('—')
    expect(value('bar.streak', 0)).toBe('—')
    expect(value('council.seats', 0)).toBe('—')
    expect(value('quests.page', 0)).toBe('—')
    expect(value('week.page', 0)).toBe('—')
    expect(value('trial.path', 0)).toBe('—')
    expect(value('bar.trial', 0)).toBe('—')
  })
})

describe('the source reads the server store only', () => {
  it('no local streak, quest, week or trial counter in these rows', () => {
    const growth = read('content/info/live/growth.ts')
    expect(growth).not.toMatch(/questSnapshot|pathCheck|game\.streak|streakMilestones|questsClaimed|FIRST_WEEK|streakNow/)
    expect(read('content/info/live/account.ts')).not.toMatch(/c\.game\.streak\b/)
    expect(read('content/info/live/forge.ts')).not.toMatch(/game\.streak\b/)
    const barTrial = read('content/info/live/account.ts').split("'bar.trial'")[1]!.split("'bar.streak'")[0]!
    expect(barTrial).not.toMatch(/trialStartedAt|trialEndedAt|trialPhase/)
    expect(read('components/info/InfoSheetHost.tsx')).toMatch(/server: serverProgress\(\)/)
  })
})
