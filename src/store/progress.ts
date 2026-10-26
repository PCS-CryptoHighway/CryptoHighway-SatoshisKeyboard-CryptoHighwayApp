import { profitableDayRun, type QuestSnapshot } from '@ch/sk-core/rules/growth'
import type { PathCheck } from '@ch/sk-core/rules/trial'
import { useOnboarding } from '../screens/onboarding/onboarding'
import type { useGame } from './store'
import { isFinal, useArcade } from './sunucu/arcade'

type State = ReturnType<typeof useGame.getState>

export function questSnapshot(s: State): QuestSnapshot {
  const real = s.history.filter((t) => !t.waived)
  return {
    closedTrades: real.length,
    profitableDayRun: profitableDayRun(s.history),
    forges: s.forgeLog.length,
    packs: s.packOpenings.length,
    craftTrades: real.filter((t) => t.mode === 'ranked').length,
    streakDays: s.streak.days,
    rewards: s.cutoffs.filter((c) => c.totalKey > 0 || c.h2o > 0 || c.gold > 0).length,
  }
}

// Web Blok 472 (DERSLER KARAR 135 b): the Arcade result is the game server's. Done once the server settled or voided
// one of the player's entries: the entries list, an entry being followed, or the onboarding beat's entry. The browser's
// old local ledger (game.arcade) is not read; no answer is not done.
function arcadeSettled(): boolean {
  const a = useArcade.getState()
  if (a.entries?.data?.entries.some((e) => e.status === 'SETTLED' || e.status === 'VOID')) return true
  if (Object.values(a.followed).some((f) => isFinal(f.data))) return true
  return isFinal(useOnboarding.getState().arcadeStatus)
}

export function pathCheck(s: State): PathCheck {
  return {
    arcadeSettled: arcadeSettled(),
    forged: s.forgeLog.length > 0,
    packOpened: s.packOpenings.length > 0,
    traded: s.history.some((t) => !t.waived),
    craftTasted: s.craftIntroSeen || s.history.some((t) => t.mode === 'ranked'),
    boardsSeen: s.visited.includes('boards'),
    legendSeen: s.visited.includes('legend'),
    lfaPlayed: s.lfa.runs.length > 0,
    mergePlayed: s.mergeFall.games.length > 0,
    duelPlayed: s.arena.duels.length > 0,
    royaleJoined: s.arena.royale != null || s.arena.royales.length > 0,
    manipTried: s.manip.orders.length > 0 || s.manip.tokenTrades.length > 0 || s.manip.launches.length > 0,
  }
}
