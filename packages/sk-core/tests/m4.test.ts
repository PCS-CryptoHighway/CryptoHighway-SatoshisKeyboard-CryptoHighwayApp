import { describe, expect, it } from 'vitest'
import { DEMO } from '../src/config/demo-params'
import { MODULE_BUILT } from '../src/config/modules'
import { KEY_PER_KEYS } from '../src/core/format'
import { COUNCIL_SEATS, council, dayIndex, palOwners, playerSeat, seatChanges, voteWeek, voteWeightKey } from '../src/rules/community'
import { giftCode, inviteCode, inviteStage, nextMilestone, profitableDayRun, streakGold } from '../src/rules/growth'
import { leverageOf } from '../src/rules/keyboard'
import { LEGEND_PRICE_KEY, PROTECTION_KEY, protectionFor, worldKeepers } from '../src/rules/legend'
import { TRIAL_PATH, TRIAL_UNLOCKS, trialPhase, visiblePath } from '../src/rules/trial'

const SEED = 'm4-test-seed'
const NOW = Date.parse('2026-09-15T14:00:00Z')
const MIN = 60_000

describe('first 30 minutes', () => {
  it('unlocks Paragon at 0, Ancient at 10 and Legendary at 20, then ends at 30', () => {
    expect(trialPhase(NOW, NOW)!.unlocked.map((u) => u.tier)).toEqual(['paragon'])
    expect(trialPhase(NOW, NOW + 10 * MIN)!.unlocked.map((u) => u.tier)).toEqual(['paragon', 'ancient'])
    expect(trialPhase(NOW, NOW + 20 * MIN)!.next).toBeNull()
    expect(trialPhase(NOW, NOW + 29.6 * MIN)!.ending).toBe(true)
    expect(trialPhase(NOW, NOW + 30 * MIN)!.ended).toBe(true)
    expect(trialPhase(null, NOW)).toBeNull()
  })

  it('lends each trial keyboard at the top of its band', () => {
    expect(TRIAL_UNLOCKS.map((u) => leverageOf(u.tier, u.plus))).toEqual([5, 25, 50])
  })

  it('shows only the steps whose module is in this build', () => {
    const visible = new Set(visiblePath().map((s) => s.id))
    for (const step of TRIAL_PATH) expect(visible.has(step.id), step.id).toBe(MODULE_BUILT[step.module])
  })
})

describe('Satoshi’s Keyboard', () => {
  it('costs 21,000,000 key, which is 0.21 KEYS', () => {
    expect(LEGEND_PRICE_KEY).toBe(21_000_000)
    expect(LEGEND_PRICE_KEY / KEY_PER_KEYS).toBe(0.21)
  })

  it('pays the 1 KEYS shield only out of a Craft reward', () => {
    expect(protectionFor(0)).toEqual({ protected: false, feeKey: 0 })
    expect(protectionFor(5 * KEY_PER_KEYS)).toEqual({ protected: true, feeKey: PROTECTION_KEY })
    expect(protectionFor(30_000_000)).toEqual({ protected: true, feeKey: 30_000_000 })
  })

  it('keeps an unbroken chain of keepers with one current keeper', () => {
    const keepers = worldKeepers(SEED, NOW)
    expect(keepers.map((k) => k.no)).toEqual([7, 6, 5, 4, 3, 2, 1])
    expect(keepers[0]!.until).toBeNull()
    for (let i = 0; i < keepers.length - 1; i++) expect(keepers[i]!.since).toBe(keepers[i + 1]!.until)
  })
})

describe('design council', () => {
  const today = dayIndex(NOW)
  const owners = palOwners(SEED, today)

  it('seats the 21 longest unbroken streaks', () => {
    const { seats, waitlist } = council(owners)
    expect(seats).toHaveLength(COUNCIL_SEATS)
    expect(seats.every((s) => s.streak > 0)).toBe(true)
    for (let i = 1; i < seats.length; i++) expect(seats[i - 1]!.streak).toBeGreaterThanOrEqual(seats[i]!.streak)
    for (const w of waitlist) expect(w.streak).toBeLessThanOrEqual(seats[COUNCIL_SEATS - 1]!.streak)
  })

  it('passes a seat on the day its streak breaks', () => {
    const changes = seatChanges(SEED, today, 120)
    expect(changes.length).toBeGreaterThan(0)
    for (const c of changes) {
      const seated = council(palOwners(SEED, c.day)).seats.map((s) => s.handle)
      expect(seated).not.toContain(c.lost)
      expect(seated).toContain(c.to)
    }
  })

  it('needs a PAL and an unbroken streak', () => {
    expect(playerSeat(owners, false, 500).eligible).toBe(false)
    expect(playerSeat(owners, true, 0).eligible).toBe(false)
    expect(playerSeat(owners, true, 100_000)).toMatchObject({ eligible: true, rank: 1, seated: true })
  })
})

describe('player vote', () => {
  it('runs Monday to Monday at 00:00 UTC', () => {
    const week = voteWeek(NOW)
    expect(new Date(week.opensAt).getUTCDay()).toBe(1)
    expect(new Date(week.opensAt).toISOString().slice(11)).toBe('00:00:00.000Z')
    expect(week.endsAt - week.opensAt).toBe(7 * 86_400_000)
    expect(week.opensAt).toBeLessThanOrEqual(NOW)
    expect(week.endsAt).toBeGreaterThan(NOW)
  })

  it('weighs forge KEYS and locked KEYS one to one', () => {
    expect(voteWeightKey(3 * KEY_PER_KEYS, 2 * KEY_PER_KEYS)).toBe(5 * KEY_PER_KEYS)
    expect(voteWeightKey(0, 0)).toBe(0)
  })
})

describe('streak, quests and invites', () => {
  it('pays more gold as the streak grows, up to the cap', () => {
    expect(streakGold(0)).toBe(0)
    expect(streakGold(1)).toBe(DEMO.streak.baseGold)
    expect(streakGold(2)).toBe(DEMO.streak.baseGold + DEMO.streak.stepGold)
    expect(streakGold(1_000)).toBe(DEMO.streak.capGold)
  })

  it('names the next milestone', () => {
    expect(nextMilestone(0)?.day).toBe(7)
    expect(nextMilestone(7)?.day).toBe(30)
    expect(nextMilestone(100)).toBeNull()
  })

  it('counts profitable days in a row', () => {
    const base = Date.parse('2026-09-01T12:00:00Z')
    const t = (day: number, pnlNet: number, waived = false) => ({ closedAt: base + day * 86_400_000, pnlNet, waived })
    expect(profitableDayRun([t(0, 5), t(1, 2), t(1, -1), t(2, 3), t(4, 9)])).toBe(3)
    expect(profitableDayRun([t(0, 5), t(1, -2), t(2, 3)])).toBe(1)
    expect(profitableDayRun([t(0, 5, true), t(1, 5), t(2, 5)])).toBe(2)
  })

  it('rewards an invite only once the friend plays', () => {
    expect(inviteStage(NOW, NOW + 1_000)).toBe('sent')
    expect(inviteStage(NOW, NOW + DEMO.invite.joinAfterMs)).toBe('joined')
    expect(inviteStage(NOW, NOW + DEMO.invite.playAfterMs)).toBe('playing')
  })

  it('makes stable codes', () => {
    expect(giftCode('a')).toHaveLength(16)
    expect(giftCode('a')).toBe(giftCode('a'))
    expect(giftCode('a')).not.toBe(giftCode('b'))
    expect(inviteCode('address')).toHaveLength(8)
  })
})
