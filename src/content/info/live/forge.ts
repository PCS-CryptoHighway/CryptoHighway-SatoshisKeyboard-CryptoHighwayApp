import { DEMO } from '@ch/sk-core/config/demo-params'
import { FORGE_PARAMS } from '@ch/sk-core/config/forge'
import { KEY_PER_KEYS, fmtAmount, fmtDays, fmtDuration, fmtInt, fmtKeys, fmtNum, fmtUsd } from '@ch/sk-core/core/format'
import { COUNCIL_SEATS, council, dayIndex, hallOfChampions, palOwners, voteWeek } from '@ch/sk-core/rules/community'
import { DAY_MS, nextCutoffAt, utcMidnight } from '@ch/sk-core/rules/competition'
import { globalLevel, keysForFullCurve, nextStep, stepCost } from '@ch/sk-core/rules/forge'
import { TIER_BY_ID, displayName, fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { LEGEND_PRICE_KEY, PROTECTION_KEY, daysHeld, worldKeepers } from '@ch/sk-core/rules/legend'
import { mintCostH2O } from '@ch/sk-core/rules/nft'
import type { LiveCtx, LiveFn, LiveMap } from './types'

// The demo world is fixed to the day the player connected a wallet (or started the trial), as on the legend, vote and hall pages.
const anchorDay = ({ game, now }: LiveCtx) => utcMidnight(game.wallet?.connectedAt ?? game.trialStartedAt ?? now)

// Spans longer than a day: 3 days 4:05:12.
const span = (ms: number) => {
  const left = Math.max(0, ms)
  return `${fmtDays(Math.floor(left / DAY_MS))} ${fmtDuration(left % DAY_MS)}`
}

// The Core NFT mint, priced in H2O from the live SOL price.
const mintCost: LiveFn = ({ game, quote }) => {
  const solUsd = quote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback
  return [
    ['SOL price', fmtUsd(solUsd, 'en')],
    ['Mint cost now', `${fmtAmount(mintCostH2O(DEMO.nft.mintSol, solUsd, DEMO.nft.h2oUsd, DEMO.nft.marginPct), 'en', 1)} H2O`],
    ['Your H2O', fmtAmount(game.balances.h2o, 'en', 1)],
  ]
}

// The verifiable dice the forge and the packs share.
const dice: LiveFn = ({ game }) => {
  const every = DEMO.forge.seedRotateEvery
  return [
    ['Committed seed hash', `${game.dice.hash.slice(0, 16)}…`],
    ['Your seed', game.dice.clientSeed],
    ['Next nonce', fmtInt(game.dice.nonce, 'en')],
    ['Rolls until the seed is revealed', fmtInt(every - (game.dice.nonce % every), 'en')],
  ]
}

// Vote weight as the vote page counts it: the keyboards' forge KEYS plus locked KEYS.
const voteWeight: LiveFn = ({ game }) => {
  const forgeKey = game.keyboards.filter((k) => k.trialEndsAt == null).reduce((n, k) => n + k.keysSpent, 0)
  const lockedKey = game.votes.filter((v) => !v.returned).reduce((n, v) => n + v.lockedKey, 0)
  return [
    ['Keyboards’ forge KEYS', fmtKeys(forgeKey, 'en', 2)],
    ['Locked for votes', fmtKeys(lockedKey, 'en', 2)],
    ['KEYS in wallet', fmtKeys(game.balances.key, 'en', 2)],
  ]
}

// Whoever holds Satoshi's Keyboard now: the player's own chain first, then the demo world's history.
const keeper: LiveFn = (ctx) => {
  const current = ctx.game.legend.chain[0] ?? worldKeepers(ctx.game.worldSeed, anchorDay(ctx))[0]
  if (!current) return []
  return [
    ['Keeper', `No. ${fmtInt(current.no, 'en')} · ${current.handle}`],
    ['Held', fmtDays(daysHeld(current, ctx.now))],
  ]
}

// Live values for the forge, packs, inventory, legend and community sheets.
export const FORGE_LIVE: LiveMap = {
  'forge.recipe': ({ game }) => [
    ['Copy Scrolls', fmtInt(game.scrolls.copy + game.scrolls.copyNft, 'en')],
    ['Boost Scrolls', fmtInt(game.scrolls.boost + game.scrolls.boostNft, 'en')],
    ['gold', fmtAmount(game.balances.gold, 'en')],
    ['Virtual $', fmtUsd(game.balances.usd, 'en')],
  ],
  'forge.keys': ({ game }) => [
    ['First KEYS step', fmtKeys(Math.round(FORGE_PARAMS.keysFirst * KEY_PER_KEYS), 'en', 4)],
    ['Ratio per step', fmtNum(FORGE_PARAMS.keysRatio, 'en', 5)],
    ['One full curve', `${fmtInt(keysForFullCurve(FORGE_PARAMS), 'en')} KEYS`],
    ['Your KEYS', fmtKeys(game.balances.key, 'en', 4)],
  ],
  'forge.master': ({ game }) => {
    const master = game.masters[0]
    if (!master) return []
    const key = stepCost(nextStep(master), FORGE_PARAMS).key
    return [
      ['Master', `${tierName(master.tier)} +${fmtInt(master.plus, 'en')}`],
      ['Caps items at level', fmtInt(globalLevel(master), 'en')],
      ['KEYS for its next step', key > 0 ? fmtKeys(key, 'en', 4) : 'none'],
    ]
  },
  'forge.dice': dice,
  'forge.transform': ({ game }) => {
    const kb = game.keyboards.find((k) => k.id === game.equippedId && k.trialEndsAt == null)
    if (!kb) return []
    return [
      ['Equipped keyboard', displayName(kb)],
      ['Leverage', fmtLeverage(leverageOf(kb.tier, kb.plus), 'en')],
      ['Levels before it transforms', kb.tier === 'pal' ? 'none: the top of the ladder' : fmtInt(TIER_BY_ID[kb.tier].levels - kb.plus, 'en')],
    ]
  },
  'forge.nft': mintCost,
  'forge.hot': ({ game }) => [['Successes in a row', fmtInt(game.forgeHot, 'en')]],
  'packs.odds': dice,
  'packs.currency': ({ game }) => [
    ['gold', fmtAmount(game.balances.gold, 'en')],
    ['H2O', fmtAmount(game.balances.h2o, 'en')],
    ['KEYS', fmtKeys(game.balances.key, 'en', 2)],
  ],
  'packs.gift': ({ game }) => [['Gift pack', game.giftPackOpened ? 'opened' : 'not opened yet']],
  'inventory.weight': ({ game }) => [
    ['Keyboards’ forge KEYS', fmtKeys(game.keyboards.filter((k) => k.trialEndsAt == null).reduce((n, k) => n + k.keysSpent, 0), 'en', 4)],
    ['Master’s forge KEYS, not counted', fmtKeys(game.masters[0]?.keysSpent ?? 0, 'en', 4)],
  ],
  'inventory.nft': mintCost,
  'inventory.cosmetics': ({ game }) => [
    ['Owned', fmtInt(game.cosmetics.length, 'en')],
    ['Converted to Core NFTs', fmtInt(game.cosmetics.filter((c) => c.nft != null).length, 'en')],
  ],
  'legend.page': keeper,
  'legend.keeper': keeper,
  'legend.handoff': ({ game }) => [
    ['Price', `${fmtInt(LEGEND_PRICE_KEY, 'en')} key (${fmtKeys(LEGEND_PRICE_KEY, 'en', 2)})`],
    ['Your KEYS', fmtKeys(game.balances.key, 'en', 2)],
    ['Your Primal Ancient Legendary keyboards', fmtInt(game.keyboards.filter((k) => k.tier === 'pal' && k.trialEndsAt == null && !k.legend).length, 'en')],
  ],
  'legend.shield': ({ game, now }) => {
    const yours = game.legend.chain[0]?.you === true
    const shielded = yours ? (game.legend.playerProtectedUntil ?? 0) > now : game.legend.botProtected
    return [
      ['Keeper today', shielded ? 'protected' : 'vulnerable'],
      ['Next cutoff in', fmtDuration(nextCutoffAt(game.competition.windowStart) - now)],
      ['Daily shield', fmtKeys(PROTECTION_KEY, 'en', 0)],
    ]
  },
  'legend.weight': ({ game }) => {
    const held = game.keyboards.find((k) => k.legend)
    return held ? [['Its weight now', fmtKeys(held.keysSpent, 'en', 2)]] : []
  },
  'council.seats': ({ game, now }) => {
    const { seats } = council(palOwners(game.worldSeed, dayIndex(now)))
    const last = seats[COUNCIL_SEATS - 1]
    // KARAR 21: no seat, no line; never "0 days" for a seat nobody holds.
    return [['Your Daily Streak', fmtDays(game.streak.days)], ...(last ? [['Seat 21 holds', fmtDays(last.streak)] as [string, string]] : [])]
  },
  'vote.page': ({ now }) => [['Closes in', span(voteWeek(now).endsAt - now)]],
  'vote.weight': voteWeight,
  'vote.lock': voteWeight,
  'hall.season': (ctx) => {
    const { live } = hallOfChampions(ctx.game.worldSeed, anchorDay(ctx), DEMO.seasons.lengthDays)
    const day = Math.min(DEMO.seasons.lengthDays, Math.floor((ctx.now - live.from) / DAY_MS) + 1)
    return [
      ['Live season', `Season ${fmtInt(live.season, 'en')} · day ${fmtInt(day, 'en')} of ${fmtInt(DEMO.seasons.lengthDays, 'en')}`],
      ['Ends in', span(live.to - ctx.now)],
    ]
  },
  'hall.dispute': (ctx) => {
    const season = hallOfChampions(ctx.game.worldSeed, anchorDay(ctx), DEMO.seasons.lengthDays).seasons[0]
    if (!season) return []
    const left = season.to + DEMO.seasons.disputeDays * DAY_MS - ctx.now
    return [
      [`Season ${fmtInt(season.season, 'en')} reward`, `${fmtInt(DEMO.seasons.championKeys, 'en')} KEYS`],
      ['Dispute window', left > 0 ? `${span(left)} left` : 'closed'],
    ]
  },
}
