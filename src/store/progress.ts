import { profitableDayRun, type QuestSnapshot } from '@ch/sk-core/rules/growth'
import type { PathCheck } from '@ch/sk-core/rules/trial'
import type { useGame } from './store'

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

export function pathCheck(s: State): PathCheck {
  return {
    arcadeSettled: s.arcade.some((e) => e.settlement != null),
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
