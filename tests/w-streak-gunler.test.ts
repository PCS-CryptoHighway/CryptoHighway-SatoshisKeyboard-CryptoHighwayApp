import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { STREAK_DAYS, parseGuide, parseStreak, type ServerGuide, type ServerStreak } from '../src/api/ilerleme'
import { calendarCells, weekRows } from '../src/screens/streakView'

// w-streak-gunler (Blok 63) · LAST 28 DAYS and THE FIRST WEEK come only from the game server (Server sk-streak-gunler
// 9b4c0bcb, on sk-birlesim-6 791c3827): GET /sk/streak `days[28]` + `daysSince`, GET /sk/path `week[4]` + `all[]`.
// One counter (DERSLER Kural 3): the browser counts no day and works out no first-week row. A day the server did not
// measure is "—", never missed; a server without the fields draws no box (the honest line instead).

const SRC = join(import.meta.dirname, '..', 'src')
const read = (path: string) => readFileSync(join(SRC, path), 'utf8')

const DAY_MS = 86_400_000
const CLAIM_DAY = '2026-10-08'
const dayKey = (back: number) => new Date(Date.parse(`${CLAIM_DAY}T00:00:00Z`) - back * DAY_MS).toISOString().slice(0, 10)

// A server's 28 days, oldest first, the last one CLAIM_DAY. Pattern: before the ledger (null) · kept · not kept.
// Days 0..9 not measured, 10..19 alternate kept/not kept, 20..27 kept except day 25.
const serverDays = () =>
  Array.from({ length: STREAK_DAYS }, (_, i) => ({ day: dayKey(STREAK_DAYS - 1 - i), kept: i < 10 ? null : i < 20 ? i % 2 === 0 : i !== 25 }))

const streakBody = (extra: Record<string, unknown> = {}) => ({
  // Two kept days in a row at the end, but the server's list says more: the screen must follow the list, not this count.
  currentStreak: 2,
  todayCounted: true,
  goldToday: 12,
  claimedToday: false,
  claimDay: CLAIM_DAY,
  milestones: [],
  next: { day: 7, cosmeticId: 'caps-pilot-light', badgeId: 'badge-streak-7', daysLeft: 5 },
  serverNow: `${CLAIM_DAY}T12:00:00.000Z`,
  ...extra,
})

const step = (id: string, done: boolean, current = false) => ({ id, title: id.toUpperCase(), body: `${id} body`, route: null, done, current, replay: null })
const guideBody = (extra: Record<string, unknown> = {}) => ({
  trial: null,
  steps: [step('forge', false, true)],
  progress: { done: 2, total: 3 },
  tutorials: [{ id: 'streak' }],
  serverNow: `${CLAIM_DAY}T12:00:00.000Z`,
  ...extra,
})
// The server's TR titles (ilerleme.metin.tr.ts HAFTA_TR), as an Accept-Language: tr answer carries them.
const weekTr = [
  { day: 1, id: 'week-1', title: 'İlk pozisyon', done: true },
  { day: 2, id: 'week-2', title: 'Quantum Reforge', done: false },
  { day: 3, id: 'week-3', title: 'Ranked', done: null },
  { day: 4, id: 'week-4', title: 'Liderlik tablosu ödülü', done: false },
]

describe('GET /sk/streak days: the contract', () => {
  it('28 days, three states, read as sent', () => {
    const s = parseStreak(streakBody({ days: serverDays(), daysSince: dayKey(17) }))!
    expect(s).not.toBeNull()
    expect(s.days).toEqual(serverDays())
    expect(s.days!.filter((d) => d.kept === null)).toHaveLength(10)
    expect(s.daysSince).toBe(dayKey(17))
  })

  it('an older server without the fields: no days, nothing made up', () => {
    const s = parseStreak(streakBody())!
    expect(s).not.toBeNull()
    expect(s.days).toBeNull()
    expect(s.daysSince).toBeNull()
  })

  it('a broken list is a broken answer, never a shorter or padded grid', () => {
    expect(parseStreak(streakBody({ days: serverDays().slice(1), daysSince: null }))).toBeNull()
    expect(parseStreak(streakBody({ days: [...serverDays(), { day: dayKey(-1), kept: true }], daysSince: null }))).toBeNull()
    expect(parseStreak(streakBody({ days: serverDays().map((d, i) => (i === 27 ? { ...d, day: dayKey(1) } : d)), daysSince: null }))).toBeNull()
    expect(parseStreak(streakBody({ days: serverDays().map((d, i) => (i === 3 ? { ...d, kept: 'yes' } : d)), daysSince: null }))).toBeNull()
    expect(parseStreak(streakBody({ days: serverDays().map((d, i) => (i === 3 ? { day: d.day } : d)), daysSince: null }))).toBeNull()
    expect(parseStreak(streakBody({ days: serverDays(), daysSince: 'yesterday' }))).toBeNull()
  })
})

describe('GET /sk/path week and all: the contract', () => {
  it('the week in the server’s words, its three states; the full list with done marks', () => {
    const g = parseGuide(guideBody({ week: weekTr, all: [step('arcade', true), step('strike', true), step('forge', false, true)] }))!
    expect(g.week).toEqual(weekTr)
    expect(g.all!.map((r) => [r.id, r.done, r.current])).toEqual([['arcade', true, false], ['strike', true, false], ['forge', false, true]])
  })

  it('an older server without them: null', () => {
    const g = parseGuide(guideBody())!
    expect(g.week).toBeNull()
    expect(g.all).toBeNull()
  })

  it('a broken row or a full list that disagrees with the count is a broken answer', () => {
    expect(parseGuide(guideBody({ week: weekTr.map((w, i) => (i === 2 ? { ...w, done: 'unknown' } : w)) }))).toBeNull()
    expect(parseGuide(guideBody({ week: weekTr.map((w, i) => (i === 0 ? { day: 1, id: 'week-1', done: true } : w)) }))).toBeNull()
    expect(parseGuide(guideBody({ all: [step('arcade', true), step('forge', false, true)] }))).toBeNull()
    expect(parseGuide(guideBody({ all: [step('arcade', true), { ...step('strike', true), done: undefined }, step('forge', false, true)] }))).toBeNull()
  })
})

describe('what the Streak screen draws is the server’s list, box for box', () => {
  const streak = (extra: Record<string, unknown>) => parseStreak(streakBody(extra)) as ServerStreak

  it('no answer · answered without days · the 28 days', () => {
    expect(calendarCells(null)).toEqual({ state: 'answer' })
    expect(calendarCells(streak({}))).toEqual({ state: 'notCounted' })
    const c = calendarCells(streak({ days: serverDays(), daysSince: dayKey(17) }))
    expect(c.state).toBe('days')
    if (c.state !== 'days') return
    expect(c.cells).toHaveLength(28)
    // Kept, not kept and not measured exactly as sent — even where the counter alone would say otherwise
    // (currentStreak 2 would light only the last two days; the server's ledger lights more and leaves day 25 dark).
    expect(c.cells.map((x) => x.kept)).toEqual(serverDays().map((d) => d.kept))
    expect(c.cells.map((x) => x.day)).toEqual(serverDays().map((d) => d.day))
    expect(c.cells.filter((x) => x.today).map((x) => x.day)).toEqual([CLAIM_DAY])
    expect(c.unknown).toBe(true)
  })

  it('a ledger that covers every day shows no "—" line', () => {
    const c = calendarCells(streak({ days: serverDays().map((d) => ({ ...d, kept: d.kept ?? false })), daysSince: dayKey(40) }))
    expect(c.state === 'days' && c.unknown).toBe(false)
  })

  it('the first week: no answer · answered without it · its four rows in the server’s words', () => {
    expect(weekRows(null)).toEqual({ state: 'answer' })
    expect(weekRows(parseGuide(guideBody()) as ServerGuide)).toEqual({ state: 'notCounted' })
    expect(weekRows(parseGuide(guideBody({ week: weekTr })) as ServerGuide)).toEqual({ state: 'rows', rows: weekTr })
  })
})

describe('the screen counts nothing itself', () => {
  const streakScreen = read('screens/Streak.tsx')

  it('LAST 28 DAYS and THE FIRST WEEK read only the server’s fields', () => {
    expect(streakScreen).toMatch(/calendarCells\(streak\)/)
    expect(streakScreen).toMatch(/weekRows\(guideAnswer\?\.data \?\? null\)/)
    expect(streakScreen).toMatch(/calendar\.cells\.map/)
    expect(streakScreen).toMatch(/week\.rows\.map/)
    // No day worked out from this browser's clock, no first-week row worked out from quest counters.
    expect(streakScreen).not.toMatch(/lastKept|Array\.from\(\{ length: 28|utcDayKey|FIRST_WEEK|doneFromServer|serverCounts/)
    expect(read('screens/streakView.ts')).not.toMatch(/Date\.now|utcMidnight|useClockNow|FIRST_WEEK|currentStreak/)
    expect(read('store/sunucu/ilerleme.ts')).not.toMatch(/doneFromServer|serverCounts/)
  })

  it('the Streak screen draws the server’s full step list; the top bar keeps the window', () => {
    expect(streakScreen).toMatch(/<FirstSteps full \/>/)
    const steps = read('components/guide/FirstSteps.tsx')
    expect(steps).toMatch(/full \? \(guide\?\.data\?\.all \?\? null\) : null/)
    expect(read('components/layout/AppBar.tsx')).toMatch(/<FirstSteps onGo=\{\(\) => setPathOpen\(false\)\} \/>/)
  })
})

// The server's source at the contract commit still produces the fields these parsers read.
export const STREAK_GUNLER_SHA = '791c3827'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const hasCommit = (() => {
  if (!existsSync(join(SERVER, '.git'))) return false
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${STREAK_GUNLER_SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const serverFile = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${STREAK_GUNLER_SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

describe.skipIf(!hasCommit)(`the server's source at ${STREAK_GUNLER_SHA} sends days, week and all`, () => {
  it('gunler.rules.ts: 28 days, GunKaydi, HaftaSatiri', () => {
    const src = serverFile('src/features/sk-ilerleme/gunler.rules.ts')
    expect(src).toMatch(new RegExp(`export const SON_GUN_SAYISI = ${STREAK_DAYS}\\b`))
    expect(src).toMatch(/export type GunKaydi = \{ day: string; kept: boolean \| null \}/)
    expect(src).toMatch(/export type HaftaSatiri = \{ day: number; id: string; title: string; done: boolean \| null \}/)
  })

  it('seri.service.ts SeriDurumu days + daysSince; yol.service.ts YolDurumu all + week, YolAdimi done', () => {
    const seri = serverFile('src/features/sk-ilerleme/seri.service.ts')
    expect(seri).toMatch(/days: GunKaydi\[\];/)
    expect(seri).toMatch(/daysSince: string \| null;/)
    const yol = serverFile('src/features/sk-ilerleme/yol.service.ts')
    expect(yol).toMatch(/all: YolAdimi\[\];/)
    expect(yol).toMatch(/week: HaftaSatiri\[\];/)
    expect(yol).toMatch(/export interface YolAdimi \{[\s\S]*?done: boolean;[\s\S]*?\}/)
  })
})
