import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtAmount, fmtClock, fmtDuration, fmtInt, fmtMultiplier, fmtNum, fmtOrdinal, fmtPct, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { ARENA, LEAGUES, botPnlPct, leagueOf, royaleSchedule } from '@ch/sk-core/rules/arena'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { LFA_BASE_BY_ID, comboWindowMs, dropChance, loadoutEffects } from '@ch/sk-core/rules/lfa'
import { MF } from '@ch/sk-core/rules/merge-fall'
import { markPosition } from '@ch/sk-core/rules/perps'
import { lfaLoadout } from '../../../store/store'
import type { LiveCtx, LiveMap } from './types'

// Live values for the LFA, Merge Fall and PvP Arena sheets.

// Entries since the last cutoff: what today's boards count.
const today = <T extends { at: number }>(ctx: LiveCtx, list: readonly T[]): T[] => list.filter((x) => x.at > ctx.game.competition.windowStart)
const cutoffIn = (ctx: LiveCtx) => fmtDuration(nextCutoffAt(ctx.game.competition.windowStart) - ctx.now)
const best = (scores: readonly number[], none: string) => (scores.length > 0 ? fmtInt(Math.max(...scores), 'en') : none)
const arenaToday = (ctx: LiveCtx) => today(ctx, [...ctx.game.arena.duels, ...ctx.game.arena.royales])
const feed = (status: string) => (status === 'live' ? 'LIVE' : status === 'offline' ? 'OFFLINE' : 'connecting')

export const PLAY_LIVE: LiveMap = {
  'lfa.page': (ctx) => {
    const { lfa } = ctx.game
    const runs = today(ctx, lfa.runs)
    return [
      ['Runs today', fmtInt(runs.length, 'en')],
      ['Best today', best(runs.map((r) => r.score), '—')],
      ['LFK items', fmtInt(lfa.items.length, 'en')],
      ['Focus session', lfa.focus ? `${lfa.focus.coin} · ${fmtClock(lfa.focus.endsAt - ctx.now)} left` : 'none running'],
    ]
  },
  'lfa.combo': (ctx) => {
    const effects = loadoutEffects(lfaLoadout(ctx.game.lfa))
    return [
      ['Window at combo 0', `${fmtNum(comboWindowMs(0, effects.windowMs) / 1000, 'en')} s`],
      ['Longest window', `${fmtNum(comboWindowMs(40, effects.windowMs) / 1000, 'en')} s`],
      ['Slower drain from items', `${fmtNum(effects.drainPct, 'en', 1)}%`],
    ]
  },
  'lfa.drops': (ctx) => {
    const effects = loadoutEffects(lfaLoadout(ctx.game.lfa))
    const chance = (combo: number) => `${fmtNum(dropChance(combo, effects.dropPct) * 100, 'en', 0)}%`
    return [
      ['Drop bonus from items', `+${fmtNum(effects.dropPct, 'en', 1)}%`],
      ['Chance at combo 10 · 40', `${chance(10)} · ${chance(40)}`],
      ['Sure first item', ctx.game.lfa.firstDropDone ? 'used' : 'next reflex roll'],
    ]
  },
  'lfa.grade': (ctx) => {
    const run = ctx.game.lfa.runs[0]
    if (!run) return []
    return [
      ['Last grade', `${run.grade} · ${run.kind === 'reflex' ? 'reflex run' : 'focus session'}`],
      ['Score', fmtInt(run.score, 'en')],
      ['Gold paid', `${fmtAmount(run.gold, 'en', 1)} gold`],
    ]
  },
  'lfa.focus': (ctx) => {
    const f = ctx.game.lfa.focus
    if (!f) return [['Session', 'none running'], ['Shared balance', fmtUsd(ctx.game.balances.usd, 'en')]]
    const q = ctx.quote(MARKET_BY_ID[f.coin].symbol)
    const balance = f.position && q ? markPosition(f.position, q.price, ctx.now).equity : f.balance
    return [
      ['Locked on', `${f.coin} · ${fmtClock(f.endsAt - ctx.now)} left`],
      ['Session balance', fmtUsd(balance, 'en')],
      ['Focus combo', fmtMultiplier(f.combo, 'en')],
      ['Points', fmtInt(f.points, 'en')],
    ]
  },
  'lfa.items': (ctx) => {
    const { items, loadout } = ctx.game.lfa
    return [
      ['Items', fmtInt(items.length, 'en')],
      ['Equipped', `${fmtInt(loadout.filter((id) => id != null).length, 'en')} of ${fmtInt(loadout.length, 'en')}`],
      ['Core NFTs', fmtInt(items.filter((i) => i.nft != null).length, 'en')],
    ]
  },
  'lfa.powers': (ctx) => {
    const { items, loadout, focus } = ctx.game.lfa
    return loadout.map((id, slot): [string, string] => {
      const item = items.find((i) => i.id === id)
      if (!item) return [`Slot ${slot + 1}`, 'empty']
      const used = focus?.usedActives.includes(item.id) ? ' · used this session' : ''
      return [`Slot ${slot + 1}`, `${LFA_BASE_BY_ID[item.baseId].active.name}${used}`]
    })
  },
  'lfa.reforge': (ctx) => [
    ['Your gold', `${fmtAmount(ctx.game.balances.gold, 'en')} gold`],
    ['Reforges done', fmtInt(ctx.game.lfa.items.reduce((n, i) => n + i.reforges, 0), 'en')],
    ['Dice nonce', fmtInt(ctx.game.dice.nonce, 'en')],
  ],
  'lfa.plus': (ctx) => {
    const { items } = ctx.game.lfa
    return [
      ['Your gold', `${fmtAmount(ctx.game.balances.gold, 'en')} gold`],
      ['Highest item', items.length > 0 ? `+${fmtInt(Math.max(...items.map((i) => i.plus)), 'en')}` : '—'],
      ['Dice nonce', fmtInt(ctx.game.dice.nonce, 'en')],
    ]
  },
  'lfa.board': (ctx) => {
    const runs = today(ctx, ctx.game.lfa.runs)
    return [
      ['Your best today', best(runs.map((r) => r.score), 'no run yet')],
      ['Runs today', fmtInt(runs.length, 'en')],
      ['Cutoff in', cutoffIn(ctx)],
    ]
  },

  'mf.page': (ctx) => {
    const games = today(ctx, ctx.game.mergeFall.games)
    const btc = ctx.quote('BTCUSDT')
    return [
      ['Games today', fmtInt(games.length, 'en')],
      ['Best today', best(games.map((g) => g.score), '—')],
      ['BTC', btc ? `$${fmtPrice(btc.price, 'en')} · ${feed(btc.status)}` : '…'],
    ]
  },
  'mf.speed': (ctx) => {
    const btc = ctx.quote('BTCUSDT')
    const spikeUntil = ctx.game.mergeVolSpikeUntil
    return [
      ['BTC feed', btc ? feed(btc.status) : '…'],
      ['Volatility spike', spikeUntil > ctx.now ? `+${fmtNum(MF.spikePct, 'en')} points · ${fmtClock(spikeUntil - ctx.now)} left` : 'off'],
    ]
  },
  'mf.score': (ctx) => {
    const last = ctx.game.mergeFall.games[0]
    if (!last) return []
    return [
      ['Last score', fmtInt(last.score, 'en')],
      ['Gold paid', `${fmtInt(last.gold, 'en')} of ${fmtInt(MF.goldCap, 'en')}`],
      ['Best chain', fmtMultiplier(last.maxChain, 'en')],
    ]
  },
  'mf.drops': (ctx) => [
    ['Sure first drop', ctx.game.mergeFall.firstDropDone ? 'used' : 'next merge that makes Ancient or higher'],
    ['Merge Fall cosmetics', fmtInt(ctx.game.cosmetics.filter((c) => c.source === 'merge-fall').length, 'en')],
  ],
  'mf.pal': (ctx) => [['Made in your games', fmtInt(ctx.game.mergeFall.games.reduce((n, g) => n + g.pals, 0), 'en')]],
  'mf.board': (ctx) => {
    const games = today(ctx, ctx.game.mergeFall.games)
    return [
      ['Your best today', best(games.map((g) => g.score), 'no game yet')],
      ['Games today', fmtInt(games.length, 'en')],
      ['Cutoff in', cutoffIn(ctx)],
    ]
  },

  'arena.page': (ctx) => {
    const { elo, duel, royale } = ctx.game.arena
    const seat = royale && !royale.finished ? `${royale.market} · ${ctx.now < royale.startsAt ? `starts in ${fmtDuration(royale.startsAt - ctx.now)}` : 'live'}` : 'none'
    return [
      ['Rating', `${fmtInt(elo, 'en')} · ${leagueOf(elo).name}`],
      ['Duel', duel ? `${duel.market} · ${fmtClock(duel.endsAt - ctx.now)} left` : 'none'],
      ['Royale seat', seat],
    ]
  },
  'arena.duel': (ctx) => {
    const d = ctx.game.arena.duel
    if (!d) {
      const last = ctx.game.arena.duels[0]
      if (!last) return []
      const result = last.forfeit ? 'forfeit' : last.outcome === 1 ? 'win' : last.outcome === 0.5 ? 'draw' : 'loss'
      return [['Last duel', `${result} · ${fmtPct(last.youPct, 'en')} vs ${fmtPct(last.themPct, 'en')}`]]
    }
    const q = ctx.quote(MARKET_BY_ID[d.market].symbol)
    if (!q) return [['Time left', fmtClock(d.endsAt - ctx.now)]]
    const equity = d.position ? markPosition(d.position, q.price, ctx.now).equity : d.balance
    return [
      ['Time left', fmtClock(d.endsAt - ctx.now)],
      ['Your PnL', fmtPct((equity / ARENA.balance - 1) * 100, 'en')],
      ['Opponent PnL', fmtPct(botPnlPct(d.opponent, ctx.now - d.startedAt, q.price / d.startPrice - 1), 'en')],
    ]
  },
  'arena.elo': (ctx) => {
    const { elo, duels } = ctx.game.arena
    const next = LEAGUES.find((l) => l.from > elo)
    const last = duels[0]
    return [
      ['Rating', fmtInt(elo, 'en')],
      ['League', leagueOf(elo).name],
      ['Next league', next ? `${next.name} at ${fmtInt(next.from, 'en')}` : 'top league'],
      ['Last duel', last ? `${last.eloAfter >= last.eloBefore ? '+' : ''}${fmtInt(last.eloAfter - last.eloBefore, 'en')}` : '—'],
    ]
  },
  'arena.royale': (ctx) => {
    const next = royaleSchedule(ctx.now)
    const r = ctx.game.arena.royale
    const seat = !r
      ? 'none'
      : r.finished
        ? r.yourPlace != null
          ? `finished ${fmtOrdinal(r.yourPlace)}`
          : 'finished'
        : ctx.now < r.startsAt
          ? `starts in ${fmtDuration(r.startsAt - ctx.now)}`
          : `${fmtInt(ARENA.royalePlayers - r.outs.length, 'en')} standing`
    return [
      ['Next royale', `${next.market} · in ${fmtDuration(next.startsAt - ctx.now)}`],
      ['Your seat', seat],
    ]
  },
  'arena.elimination': (ctx) => {
    const r = ctx.game.arena.royale
    if (!r || ctx.now < r.startsAt) return []
    const last = r.outs[r.outs.length - 1]
    return [
      ['Standing', fmtInt(ARENA.royalePlayers - r.outs.length, 'en')],
      ['Next elimination', r.finished ? '—' : `in ${fmtClock(r.nextOutAt - ctx.now)}`],
      ['Your place', r.yourPlace != null ? fmtOrdinal(r.yourPlace) : 'still standing'],
      ['Last out', last ? `${fmtOrdinal(last.place)} at ${fmtPct(last.pnlPct, 'en')}` : '—'],
    ]
  },
  'arena.rewards': (ctx) => {
    const matches = arenaToday(ctx)
    return [
      ['Arena gold today', `${fmtAmount(matches.reduce((n, m) => n + m.gold, 0), 'en')} gold`],
      ['Arena points today', fmtInt(matches.reduce((n, m) => n + m.points, 0), 'en')],
      ['Arena cosmetics', fmtInt(ctx.game.cosmetics.filter((c) => c.source === 'arena').length, 'en')],
    ]
  },
  'arena.board': (ctx) => {
    const matches = arenaToday(ctx)
    return [
      ['Points today', fmtInt(matches.reduce((n, m) => n + m.points, 0), 'en')],
      ['Matches today', fmtInt(matches.length, 'en')],
      ['Cutoff in', cutoffIn(ctx)],
    ]
  },
}
