import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtAmount, fmtClock, fmtDuration, fmtInt, fmtMultiplier, fmtNum, fmtPct, fmtPercent, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { ARENA, LEAGUES, botPnlPct, leagueOf, royaleSchedule } from '@ch/sk-core/rules/arena'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { LFA_BASE_BY_ID, comboWindowMs, dropChance, loadoutEffects, type LfaEffects, type LfaItemStats } from '@ch/sk-core/rules/lfa'
import { MF } from '@ch/sk-core/rules/merge-fall'
import { markPosition } from '@ch/sk-core/rules/perps'
import type { FocusSessionDto, LfkMe } from '../../../api/m4'
import { lfkItemStats } from '../../../store/sunucu/m4'
import { lfaLoadout } from '../../../store/store'
import { goldOf, unit } from './balances'
import { lang, liveT, ordinal } from './lt'
import type { LiveCtx, LiveMap, LiveRows } from './types'

// Live values for the LFA, Merge Fall and PvP Arena sheets.

const L = liveT('livePlay')

// Entries since the last cutoff: what today's boards count.
const today = <T extends { at: number }>(ctx: LiveCtx, list: readonly T[]): T[] => list.filter((x) => x.at > ctx.game.competition.windowStart)
const cutoffIn = (ctx: LiveCtx) => fmtDuration(nextCutoffAt(ctx.game.competition.windowStart) - ctx.now)
const best = (scores: readonly number[], none: string) => (scores.length > 0 ? fmtInt(Math.max(...scores), lang()) : none)
const arenaToday = (ctx: LiveCtx) => today(ctx, [...ctx.game.arena.duels, ...ctx.game.arena.royales])
const feed = (status: string) => (status === 'live' ? L('feed.live') : status === 'offline' ? L('feed.offline') : status === 'lastTrade' ? L('feed.lastTrade') : L('feed.connecting'))
const nOfMax = (n: number, max: number) => L('nOfMax', { n: fmtInt(n, lang()), max: fmtInt(max, lang()) })
const gold = (n: number, maxDigits?: number) => L('gold', { n: fmtAmount(n, lang(), maxDigits) })
const timeLeft = (name: string, ms: number) => L('timeLeft', { name, time: fmtClock(ms) })
const seconds = (ms: number) => L('seconds', { n: fmtNum(ms / 1000, lang()) })

// ── LFK: the sheets read the page's own source (ServerProgress `lfk`, m4.ts `lfkSource`). A signed-in player's page
// is the game server's answer (GET /sk/lfk/me) and so are these rows; a row the server does not say is not drawn
// (KARAR 75 a). Without that answer the page and its sheets are this browser's game (DERSLER Kural 3: one counter).
const serverEffects = (me: LfkMe) => loadoutEffects(me.loadout.map(lfkItemStats).filter((x): x is LfaItemStats => x != null))
const serverFocus = (me: LfkMe) => (me.openFocus?.status === 'OPEN' ? me.openFocus : null)
const serverGold = (ctx: LiveCtx) => unit(goldOf(ctx.server.balances), (n) => L('gold', { n }))
const serverLeft = (ctx: LiveCtx, f: FocusSessionDto) => timeLeft(f.market, Math.max(0, Date.parse(f.endsAt) - ctx.now))
// The forge's dice: the server's next roll counter (forge.seed.nonceCount); no row while the forge is closed.
const serverNonce = (me: LfkMe): LiveRows => (me.forgeSeed ? [[L('diceNonce'), fmtInt(me.forgeSeed.nonceCount, lang())]] : [])
// Reforges the server counted on each item; an older server sends none (null): no row.
const serverReforges = (me: LfkMe): LiveRows =>
  me.items.every((i) => i.reforges != null) ? [[L('reforge.done'), fmtInt(me.items.reduce((n, i) => n + (i.reforges ?? 0), 0), lang())]] : []
const comboRows = (effects: LfaEffects): LiveRows => [
  [L('combo.windowAt0'), seconds(comboWindowMs(0, effects.windowMs))],
  [L('combo.longest'), seconds(comboWindowMs(40, effects.windowMs))],
  [L('combo.slowerDrain'), fmtPercent(effects.drainPct, lang(), { min: 1, max: 1 })],
]
const dropRows = (effects: LfaEffects, sureFirst: boolean): LiveRows => {
  const chance = (combo: number) => fmtPercent(dropChance(combo, effects.dropPct) * 100, lang())
  return [
    [L('drops.bonus'), L('drops.bonusValue', { pct: fmtPercent(effects.dropPct, lang(), { min: 1, max: 1 }) })],
    [L('drops.chanceAt'), `${chance(10)} · ${chance(40)}`],
    [L('drops.sureFirst'), sureFirst ? L('drops.nextReflexRoll') : L('used')],
  ]
}

export const PLAY_LIVE: LiveMap = {
  'lfa.page': (ctx) => {
    const me = ctx.server.lfk
    if (me) {
      const you = me.board.you
      const f = serverFocus(me)
      return [
        [L('lfa.runsToday'), fmtInt(you?.count ?? 0, lang())],
        [L('bestToday'), you ? fmtInt(you.value, lang()) : '—'],
        [L('lfa.lfkItems'), fmtInt(me.items.length, lang())],
        [L('lfa.focusSession'), f ? serverLeft(ctx, f) : L('lfa.noneRunning')],
      ]
    }
    const { lfa } = ctx.game
    const runs = today(ctx, lfa.runs)
    return [
      [L('lfa.runsToday'), fmtInt(runs.length, lang())],
      [L('bestToday'), best(runs.map((r) => r.score), '—')],
      [L('lfa.lfkItems'), fmtInt(lfa.items.length, lang())],
      [L('lfa.focusSession'), lfa.focus ? timeLeft(lfa.focus.coin, lfa.focus.endsAt - ctx.now) : L('lfa.noneRunning')],
    ]
  },
  'lfa.combo': (ctx) => comboRows(ctx.server.lfk ? serverEffects(ctx.server.lfk) : loadoutEffects(lfaLoadout(ctx.game.lfa))),
  // The server gives the first LASER run a sure item while the player has none (lfk.service.ts `ilkEsya`).
  'lfa.drops': (ctx) => {
    const me = ctx.server.lfk
    return me ? dropRows(serverEffects(me), me.items.length === 0) : dropRows(loadoutEffects(lfaLoadout(ctx.game.lfa)), !ctx.game.lfa.firstDropDone)
  },
  'lfa.grade': (ctx) => {
    const me = ctx.server.lfk
    if (me) {
      const run = me.runs[0]
      if (!run || run.status !== 'DONE' || run.grade == null) return []
      return [
        [L('grade.last'), L(run.kind === 'laser' ? 'grade.reflex' : 'grade.focus', { grade: run.grade })],
        ...(run.points != null ? [[L('score'), fmtInt(run.points, lang())] as [string, string]] : []),
        ...(run.gold != null ? [[L('goldPaid'), gold(run.gold, 1)] as [string, string]] : []),
      ]
    }
    const run = ctx.game.lfa.runs[0]
    if (!run) return []
    return [
      [L('grade.last'), L(run.kind === 'reflex' ? 'grade.reflex' : 'grade.focus', { grade: run.grade })],
      [L('score'), fmtInt(run.score, lang())],
      [L('goldPaid'), gold(run.gold, 1)],
    ]
  },
  // The server session: its cash as the page draws it (bankroll, open margin out); the live combo and points are the
  // page's preview, not the server's, so no row (the result is the server's: lfa.grade).
  'lfa.focus': (ctx) => {
    const me = ctx.server.lfk
    if (me) {
      const f = serverFocus(me)
      if (!f) return [[L('focus.session'), L('lfa.noneRunning')]]
      return [
        [L('focus.lockedOn'), serverLeft(ctx, f)],
        [L('focus.sessionCash'), fmtUsd(f.bankrollP1x / 100, lang())],
      ]
    }
    const f = ctx.game.lfa.focus
    if (!f) return [[L('focus.session'), L('lfa.noneRunning')], [L('focus.sharedBalance'), fmtUsd(ctx.game.balances.usd, lang())]]
    const q = ctx.quote(MARKET_BY_ID[f.coin].symbol)
    const balance = f.position && q ? markPosition(f.position, q.price, ctx.now).equity : f.balance
    return [
      [L('focus.lockedOn'), timeLeft(f.coin, f.endsAt - ctx.now)],
      [L('focus.sessionBalance'), fmtUsd(balance, lang())],
      [L('focus.combo'), fmtMultiplier(f.combo, lang())],
      [L('points'), fmtInt(f.points, lang())],
    ]
  },
  // KARAR 75 (a): no Core NFT count — nothing is minted on the game server (`items.coreNfts` stays in the catalog).
  'lfa.items': (ctx) => {
    const me = ctx.server.lfk
    if (me) {
      return [
        [L('items.items'), fmtInt(me.items.length, lang())],
        [L('items.equipped'), nOfMax(me.loadout.length, me.slots)],
      ]
    }
    const { items, loadout } = ctx.game.lfa
    return [
      [L('items.items'), fmtInt(items.length, lang())],
      [L('items.equipped'), nOfMax(loadout.filter((id) => id != null).length, loadout.length)],
    ]
  },
  'lfa.powers': (ctx) => {
    const me = ctx.server.lfk
    if (me) {
      const f = serverFocus(me)
      return Array.from({ length: me.slots }, (_, slot): [string, string] => {
        const item = me.loadout[slot]
        const label = L('powers.slot', { n: fmtInt(slot + 1, lang()) })
        if (!item) return [label, L('powers.empty')]
        return [label, f?.powers.some((p) => p.itemId === item.id) ? L('powers.usedThisSession', { name: item.active.name }) : item.active.name]
      })
    }
    const { items, loadout, focus } = ctx.game.lfa
    return loadout.map((id, slot): [string, string] => {
      const item = items.find((i) => i.id === id)
      const label = L('powers.slot', { n: fmtInt(slot + 1, lang()) })
      if (!item) return [label, L('powers.empty')]
      const name = LFA_BASE_BY_ID[item.baseId].active.name
      return [label, focus?.usedActives.includes(item.id) ? L('powers.usedThisSession', { name }) : name]
    })
  },
  'lfa.reforge': (ctx) => {
    const me = ctx.server.lfk
    if (me) return [[L('yourGold'), serverGold(ctx)], ...serverReforges(me), ...serverNonce(me)]
    return [
      [L('yourGold'), gold(ctx.game.balances.gold)],
      [L('reforge.done'), fmtInt(ctx.game.lfa.items.reduce((n, i) => n + i.reforges, 0), lang())],
      [L('diceNonce'), fmtInt(ctx.game.dice.nonce, lang())],
    ]
  },
  'lfa.plus': (ctx) => {
    const me = ctx.server.lfk
    const plus = (list: readonly { plus: number }[]) => (list.length > 0 ? `+${fmtInt(Math.max(...list.map((i) => i.plus)), lang())}` : '—')
    if (me) return [[L('yourGold'), serverGold(ctx)], [L('plus.highest'), plus(me.items)], ...serverNonce(me)]
    const { items } = ctx.game.lfa
    return [
      [L('yourGold'), gold(ctx.game.balances.gold)],
      [L('plus.highest'), plus(items)],
      [L('diceNonce'), fmtInt(ctx.game.dice.nonce, lang())],
    ]
  },
  // The page draws the server's board only with the server crowd source too (Lfa.tsx `server && crowd`).
  'lfa.board': (ctx) => {
    const me = ctx.server.lfkBoard ? ctx.server.lfk : null
    if (me) {
      const you = me.board.you
      return [
        [L('yourBestToday'), you ? fmtInt(you.value, lang()) : L('lfa.noRunYet')],
        [L('lfa.runsToday'), fmtInt(you?.count ?? 0, lang())],
        [L('cutoffIn'), fmtDuration(nextCutoffAt(Date.parse(me.board.windowStart)) - ctx.now)],
      ]
    }
    const runs = today(ctx, ctx.game.lfa.runs)
    return [
      [L('yourBestToday'), best(runs.map((r) => r.score), L('lfa.noRunYet'))],
      [L('lfa.runsToday'), fmtInt(runs.length, lang())],
      [L('cutoffIn'), cutoffIn(ctx)],
    ]
  },

  'mf.page': (ctx) => {
    const games = today(ctx, ctx.game.mergeFall.games)
    const btc = ctx.quote('BTCUSDT')
    return [
      [L('mf.gamesToday'), fmtInt(games.length, lang())],
      [L('bestToday'), best(games.map((g) => g.score), '—')],
      ['BTC', btc ? `$${fmtPrice(btc.price, lang())} · ${feed(btc.status)}` : '…'],
    ]
  },
  'mf.speed': (ctx) => {
    const btc = ctx.quote('BTCUSDT')
    const spikeUntil = ctx.game.mergeVolSpikeUntil
    return [
      [L('mf.btcFeed'), btc ? feed(btc.status) : '…'],
      [L('mf.spike'), spikeUntil > ctx.now ? L('mf.spikeOn', { n: fmtNum(MF.spikePct, lang()), time: fmtClock(spikeUntil - ctx.now) }) : L('mf.spikeOff')],
    ]
  },
  'mf.score': (ctx) => {
    const last = ctx.game.mergeFall.games[0]
    if (!last) return []
    return [
      [L('mf.lastScore'), fmtInt(last.score, lang())],
      [L('goldPaid'), nOfMax(last.gold, MF.goldCap)],
      [L('mf.bestChain'), fmtMultiplier(last.maxChain, lang())],
    ]
  },
  'mf.drops': (ctx) => [
    [L('mf.sureFirstDrop'), ctx.game.mergeFall.firstDropDone ? L('used') : L('mf.nextAncientMerge')],
    [L('mf.cosmetics'), fmtInt(ctx.game.cosmetics.filter((c) => c.source === 'merge-fall').length, lang())],
  ],
  'mf.pal': (ctx) => [[L('mf.madeInGames'), fmtInt(ctx.game.mergeFall.games.reduce((n, g) => n + g.pals, 0), lang())]],
  'mf.board': (ctx) => {
    const games = today(ctx, ctx.game.mergeFall.games)
    return [
      [L('yourBestToday'), best(games.map((g) => g.score), L('mf.noGameYet'))],
      [L('mf.gamesToday'), fmtInt(games.length, lang())],
      [L('cutoffIn'), cutoffIn(ctx)],
    ]
  },

  'arena.page': (ctx) => {
    const { elo, duel, royale } = ctx.game.arena
    const seat =
      royale && !royale.finished
        ? ctx.now < royale.startsAt
          ? L('arena.seatStartsIn', { market: royale.market, time: fmtDuration(royale.startsAt - ctx.now) })
          : L('arena.seatLive', { market: royale.market })
        : L('none')
    return [
      [L('arena.rating'), `${fmtInt(elo, lang())} · ${leagueOf(elo).name}`],
      [L('arena.duel'), duel ? timeLeft(duel.market, duel.endsAt - ctx.now) : L('none')],
      [L('arena.royaleSeat'), seat],
    ]
  },
  'arena.duel': (ctx) => {
    const d = ctx.game.arena.duel
    if (!d) {
      const last = ctx.game.arena.duels[0]
      if (!last) return []
      const result = last.forfeit ? 'forfeit' : last.outcome === 1 ? 'win' : last.outcome === 0.5 ? 'draw' : 'loss'
      return [[L('arena.lastDuel'), L('arena.lastDuelValue', { result: L(`result.${result}`), you: fmtPct(last.youPct, lang()), them: fmtPct(last.themPct, lang()) })]]
    }
    const q = ctx.quote(MARKET_BY_ID[d.market].symbol)
    if (!q) return [[L('arena.timeLeft'), fmtClock(d.endsAt - ctx.now)]]
    const equity = d.position ? markPosition(d.position, q.price, ctx.now).equity : d.balance
    return [
      [L('arena.timeLeft'), fmtClock(d.endsAt - ctx.now)],
      [L('arena.yourPnl'), fmtPct((equity / ARENA.balance - 1) * 100, lang())],
      [L('arena.opponentPnl'), fmtPct(botPnlPct(d.opponent, ctx.now - d.startedAt, q.price / d.startPrice - 1), lang())],
    ]
  },
  'arena.elo': (ctx) => {
    const { elo, duels } = ctx.game.arena
    const next = LEAGUES.find((l) => l.from > elo)
    const last = duels[0]
    return [
      [L('arena.rating'), fmtInt(elo, lang())],
      [L('arena.league'), leagueOf(elo).name],
      [L('arena.nextLeague'), next ? L('arena.nextLeagueAt', { league: next.name, elo: fmtInt(next.from, lang()) }) : L('arena.topLeague')],
      [L('arena.lastDuel'), last ? `${last.eloAfter >= last.eloBefore ? '+' : ''}${fmtInt(last.eloAfter - last.eloBefore, lang())}` : '—'],
    ]
  },
  'arena.royale': (ctx) => {
    const next = royaleSchedule(ctx.now)
    const r = ctx.game.arena.royale
    const seat = !r
      ? L('none')
      : r.finished
        ? r.yourPlace != null
          ? L('royale.finishedAt', { place: ordinal(r.yourPlace) })
          : L('royale.finished')
        : ctx.now < r.startsAt
          ? L('royale.startsIn', { time: fmtDuration(r.startsAt - ctx.now) })
          : L('royale.standingN', { n: fmtInt(ARENA.royalePlayers - r.outs.length, lang()) })
    return [
      [L('royale.next'), L('royale.nextValue', { market: next.market, time: fmtDuration(next.startsAt - ctx.now) })],
      [L('royale.yourSeat'), seat],
    ]
  },
  'arena.elimination': (ctx) => {
    const r = ctx.game.arena.royale
    if (!r || ctx.now < r.startsAt) return []
    const last = r.outs[r.outs.length - 1]
    return [
      [L('elim.standing'), fmtInt(ARENA.royalePlayers - r.outs.length, lang())],
      [L('elim.next'), r.finished ? '—' : L('elim.inTime', { time: fmtClock(r.nextOutAt - ctx.now) })],
      [L('elim.yourPlace'), r.yourPlace != null ? ordinal(r.yourPlace) : L('elim.stillStanding')],
      [L('elim.lastOut'), last ? L('elim.lastOutValue', { place: ordinal(last.place), pnl: fmtPct(last.pnlPct, lang()) }) : '—'],
    ]
  },
  'arena.rewards': (ctx) => {
    const matches = arenaToday(ctx)
    return [
      [L('rewards.goldToday'), gold(matches.reduce((n, m) => n + m.gold, 0))],
      [L('rewards.pointsToday'), fmtInt(matches.reduce((n, m) => n + m.points, 0), lang())],
      [L('rewards.cosmetics'), fmtInt(ctx.game.cosmetics.filter((c) => c.source === 'arena').length, lang())],
    ]
  },
  'arena.board': (ctx) => {
    const matches = arenaToday(ctx)
    return [
      [L('board.pointsToday'), fmtInt(matches.reduce((n, m) => n + m.points, 0), lang())],
      [L('board.matchesToday'), fmtInt(matches.length, lang())],
      [L('cutoffIn'), cutoffIn(ctx)],
    ]
  },
}
