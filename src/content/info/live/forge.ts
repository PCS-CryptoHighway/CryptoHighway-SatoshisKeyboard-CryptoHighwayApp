import { DEMO } from '@ch/sk-core/config/demo-params'
import { FORGE_PARAMS } from '@ch/sk-core/config/forge'
import { KEY_PER_KEYS, fmtAmount, fmtDuration, fmtInt, fmtKeys, fmtNum, fmtUsd } from '@ch/sk-core/core/format'
import { COUNCIL_SEATS, council, dayIndex, hallOfChampions, palOwners, voteWeek } from '@ch/sk-core/rules/community'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import { globalLevel, keysForFullCurve, nextStep, stepCost } from '@ch/sk-core/rules/forge'
import { TIER_BY_ID, displayName, fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { LEGEND_PRICE_KEY, PROTECTION_KEY, daysHeld, worldKeepers } from '@ch/sk-core/rules/legend'
import { mintCostH2O } from '@ch/sk-core/rules/nft'
import { fmtDaysT } from '../../../i18n/days'
import { goldOf, h2oOf, keysOf, keysRow, usdOf } from './balances'
import { UNKNOWN } from './growth'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveFn, LiveMap } from './types'

const L = liveT('liveForge')

// The demo world is fixed to the day the player connected a wallet (or started the trial), as on the legend, vote and hall pages.
const anchorDay = ({ game, now }: LiveCtx) => utcMidnight(game.wallet?.connectedAt ?? game.trialStartedAt ?? now)

// Spans longer than a day: 3 days 4:05:12.
const span = (ms: number) => {
  const left = Math.max(0, ms)
  return `${fmtDaysT(Math.floor(left / DAY_MS))} ${fmtDuration(left % DAY_MS)}`
}

// The Core NFT mint, priced in H2O from the live SOL price.
const mintCost: LiveFn = ({ game, quote }) => {
  const solUsd = quote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback
  return [
    [L('mint.solPrice'), fmtUsd(solUsd, lang())],
    [L('mint.costNow'), `${fmtAmount(mintCostH2O(DEMO.nft.mintSol, solUsd, DEMO.nft.h2oUsd, DEMO.nft.marginPct), lang(), 1)} H2O`],
    [L('mint.yourH2O'), fmtAmount(game.balances.h2o, lang(), 1)],
  ]
}

// The verifiable dice the forge and the packs share.
const dice: LiveFn = ({ game }) => {
  const every = DEMO.forge.seedRotateEvery
  return [
    [L('dice.hash'), `${game.dice.hash.slice(0, 16)}…`],
    [L('dice.seed'), game.dice.clientSeed],
    [L('dice.nonce'), fmtInt(game.dice.nonce, lang())],
    [L('dice.untilReveal'), fmtInt(every - (game.dice.nonce % every), lang())],
  ]
}

// Vote weight as the vote page counts it: the keyboards' forge KEYS plus locked KEYS.
const voteWeight: LiveFn = ({ game }) => {
  const forgeKey = game.keyboards.filter((k) => k.trialEndsAt == null).reduce((n, k) => n + k.keysSpent, 0)
  const lockedKey = game.votes.filter((v) => !v.returned).reduce((n, v) => n + v.lockedKey, 0)
  return [
    [L('weight.keyboards'), fmtKeys(forgeKey, lang(), 2)],
    [L('weight.locked'), fmtKeys(lockedKey, lang(), 2)],
    [L('weight.wallet'), fmtKeys(game.balances.key, lang(), 2)],
  ]
}

// Whoever holds Satoshi's Keyboard now: the player's own chain first, then the demo world's history.
const keeper: LiveFn = (ctx) => {
  const current = ctx.game.legend.chain[0] ?? worldKeepers(ctx.game.worldSeed, anchorDay(ctx))[0]
  if (!current) return []
  return [
    [L('keeper.keeper'), L('keeper.value', { no: fmtInt(current.no, lang()), handle: current.handle })],
    [L('keeper.held'), fmtDaysT(daysHeld(current, ctx.now))],
  ]
}

// Live values for the forge, packs, inventory, legend and community sheets.
export const FORGE_LIVE: LiveMap = {
  // KARAR 75 (a): scrolls without the NFT-converted ones (no mint on the game server).
  // The balances are the server's (GET /sk/wallet), as the top bar draws them.
  'forge.recipe': ({ game, server }) => [
    [L('recipe.copy'), fmtInt(game.scrolls.copy, lang())],
    [L('recipe.boost'), fmtInt(game.scrolls.boost, lang())],
    [L('gold'), goldOf(server.balances)],
    [L('recipe.usd'), usdOf(server.balances)],
  ],
  'forge.keys': ({ server }) => [
    [L('keys.first'), fmtKeys(Math.round(FORGE_PARAMS.keysFirst * KEY_PER_KEYS), lang(), 4)],
    [L('keys.ratio'), fmtNum(FORGE_PARAMS.keysRatio, lang(), 5)],
    [L('keys.curve'), `${fmtInt(keysForFullCurve(FORGE_PARAMS), lang())} KEYS`],
    ...keysRow(L('yourKeys'), keysOf(server.balances, 4)),
  ],
  'forge.master': ({ game }) => {
    const master = game.masters[0]
    if (!master) return []
    const key = stepCost(nextStep(master), FORGE_PARAMS).key
    return [
      [L('master.master'), `${tierName(master.tier)} +${fmtInt(master.plus, lang())}`],
      [L('master.caps'), fmtInt(globalLevel(master), lang())],
      [L('master.nextKeys'), key > 0 ? fmtKeys(key, lang(), 4) : L('none')],
    ]
  },
  'forge.dice': dice,
  'forge.transform': ({ game }) => {
    const kb = game.keyboards.find((k) => k.id === game.equippedId && k.trialEndsAt == null)
    if (!kb) return []
    return [
      [L('transform.equipped'), displayName(kb)],
      [L('transform.leverage'), fmtLeverage(leverageOf(kb.tier, kb.plus), lang())],
      [L('transform.levels'), kb.tier === 'pal' ? L('transform.top') : fmtInt(TIER_BY_ID[kb.tier].levels - kb.plus, lang())],
    ]
  },
  'forge.nft': mintCost,
  'forge.hot': ({ game }) => [[L('hot.streak'), fmtInt(game.forgeHot, lang())]],
  'packs.odds': dice,
  // The balances are the server's (GET /sk/wallet), as the pack screen and the top bar draw them.
  'packs.currency': ({ server }) => [
    [L('gold'), goldOf(server.balances)],
    ['H2O', h2oOf(server.balances)],
    ...keysRow('KEYS', keysOf(server.balances)),
  ],
  'packs.gift': ({ game }) => [[L('gift.label'), game.giftPackOpened ? L('gift.opened') : L('gift.notYet')]],
  'inventory.weight': ({ game }) => [
    [L('weight.keyboards'), fmtKeys(game.keyboards.filter((k) => k.trialEndsAt == null).reduce((n, k) => n + k.keysSpent, 0), lang(), 4)],
    [L('weight.master'), fmtKeys(game.masters[0]?.keysSpent ?? 0, lang(), 4)],
  ],
  // KARAR 75 (a): the LFA item page opens this one, and nothing is minted on the game server (M2 §9 D8): no SOL
  // price, no mint cost (`mint.solPrice`, `mint.costNow` stay in the catalog; forge.nft, which no screen opens, keeps them).
  'inventory.nft': ({ game }) => [[L('mint.yourH2O'), fmtAmount(game.balances.h2o, lang(), 1)]],
  // KARAR 75 (a): no NFT count (`cosmetics.nft` stays in the catalog).
  'inventory.cosmetics': ({ game }) => [[L('cosmetics.owned'), fmtInt(game.cosmetics.length, lang())]],
  'legend.page': keeper,
  'legend.keeper': keeper,
  'legend.handoff': ({ game }) => [
    [L('handoff.price'), L('handoff.priceValue', { key: fmtInt(LEGEND_PRICE_KEY, lang()), keys: fmtKeys(LEGEND_PRICE_KEY, lang(), 2) })],
    [L('yourKeys'), fmtKeys(game.balances.key, lang(), 2)],
    [L('handoff.pal'), fmtInt(game.keyboards.filter((k) => k.tier === 'pal' && k.trialEndsAt == null && !k.legend).length, lang())],
  ],
  'legend.shield': ({ game, now }) => {
    const yours = game.legend.chain[0]?.you === true
    const shielded = yours ? (game.legend.playerProtectedUntil ?? 0) > now : game.legend.botProtected
    return [
      [L('shield.today'), shielded ? L('shield.protected') : L('shield.vulnerable')],
      [L('shield.cutoff'), fmtDuration(nextCutoffAt(game.competition.windowStart) - now)],
      [L('shield.daily'), fmtKeys(PROTECTION_KEY, lang(), 0)],
    ]
  },
  'legend.weight': ({ game }) => {
    const held = game.keyboards.find((k) => k.legend)
    return held ? [[L('legend.weight'), fmtKeys(held.keysSpent, lang(), 2)]] : []
  },
  'council.seats': ({ game, now, server }) => {
    const { seats } = council(palOwners(game.worldSeed, dayIndex(now)))
    const last = seats[COUNCIL_SEATS - 1]
    // KARAR 21: no seat, no line; never "0 days" for a seat nobody holds. The player's streak is the server's one counter.
    return [[L('council.streak'), server.streak ? fmtDaysT(server.streak.currentStreak) : UNKNOWN], ...(last ? [[L('council.lastSeat', { n: fmtInt(COUNCIL_SEATS, lang()) }), fmtDaysT(last.streak)] as [string, string]] : [])]
  },
  'vote.page': ({ now }) => [[L('vote.closesIn'), span(voteWeek(now).endsAt - now)]],
  'vote.weight': voteWeight,
  'vote.lock': voteWeight,
  'hall.season': (ctx) => {
    const { live } = hallOfChampions(ctx.game.worldSeed, anchorDay(ctx), DEMO.seasons.lengthDays)
    const day = Math.min(DEMO.seasons.lengthDays, Math.floor((ctx.now - live.from) / DAY_MS) + 1)
    return [
      [L('season.live'), L('season.liveValue', { season: fmtInt(live.season, lang()), day: fmtInt(day, lang()), length: fmtInt(DEMO.seasons.lengthDays, lang()) })],
      [L('season.endsIn'), span(live.to - ctx.now)],
    ]
  },
  'hall.dispute': (ctx) => {
    const season = hallOfChampions(ctx.game.worldSeed, anchorDay(ctx), DEMO.seasons.lengthDays).seasons[0]
    if (!season) return []
    const left = season.to + DEMO.seasons.disputeDays * DAY_MS - ctx.now
    return [
      [L('season.reward', { season: fmtInt(season.season, lang()) }), `${fmtInt(DEMO.seasons.championKeys, lang())} KEYS`],
      [L('dispute.window'), left > 0 ? L('dispute.left', { left: span(left) }) : L('dispute.closed')],
    ]
  },
}
