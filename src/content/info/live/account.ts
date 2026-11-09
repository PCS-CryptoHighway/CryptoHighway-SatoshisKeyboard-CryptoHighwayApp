import { DEMO } from '@ch/sk-core/config/demo-params'
import { WALLET_ROLE, brand } from '../../../i18n/brands'
import { fmtAmount, fmtClock, fmtDuration, fmtInt, fmtKeys, fmtLeverageText, fmtNum, fmtNumber, fmtPct, fmtPercent, fmtPrice, fmtSignedUsd, fmtUsd, KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { fmtDaysT } from '../../../i18n/days'
import { DAY_MS } from '@ch/sk-core/rules/competition'
import { streakGold } from '@ch/sk-core/rules/growth'
import { displayName, leverageOf, tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import { mintCostH2O, networkFeeInH2O } from '@ch/sk-core/rules/nft'
import { TOKEN_ACCOUNT_RENT_SOL, rentInKeys } from '@ch/sk-core/rules/rewards'
import type { NftInfo, WalletKind } from '../../../store/store'
import { goldOf, h2oOf, keysOf, keysRow, keyUnitsOf, unit, usdOf } from './balances'
import { serverTierName, UNKNOWN } from './growth'
import { TERMINAL_SOURCE, useServerTerminal } from '../../../store/sunucu/terminal'
import { lang, liveT } from './lt'
import type { LiveCtx, LiveMap, LiveRows } from './types'
import { fmtAgoT } from '../../../i18n/ago'

// Live values for the landing, First Strike, wallet, top bar and account sheets.

type Game = LiveCtx['game']

const L = liveT('liveAccount')
const LT = liveT('liveTerminal')

// The game server's signed record, as live/terminal.ts `terminal.history` reads it. The browser's own records are nobody's
// signature (core/imza.ts): they are not counted as signed trades, and their HMAC key is not a session key shown here.
const signedRecordRows = (): LiveRows => {
  if (TERMINAL_SOURCE !== 'server') return []
  const page = useServerTerminal.getState().trades?.data
  if (!page) return []
  return [
    [LT('history.shown'), fmtInt(page.items.length, lang())],
    [LT('history.signingKey'), page.items[0]?.signatureKeyId ?? '—'],
  ]
}

// Sign-in kinds by catalog key (`liveAccount:signIn.<id>`).
const SIGN_IN_LABEL: Partial<Record<WalletKind, string>> = {
  passkey: 'passkey',
  'social-google': 'google',
  'social-x': 'x',
  'social-apple': 'apple',
}

// Wallet apps by role, never by brand (KARAR 22).
const walletLabel = (kind: WalletKind): string => {
  const role = WALLET_ROLE[kind]
  const signIn = SIGN_IN_LABEL[kind]
  return role ? brand(role, true) : signIn ? L(`signIn.${signIn}`) : kind
}

const lev = (tier: Tier, plus: number) => fmtLeverageText(leverageOf(tier, plus), lang())

// The SOL price the prototype converts with: the last one seen, or the demo fallback.
const gold = (n: string) => L('unit.gold', { n })

const solUsd = (c: LiveCtx) => c.quote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback

// Items that became NFTs and carry a mint record.
const mintedItems = (g: Game): NftInfo[] => [...g.keyboards, ...g.masters, ...g.cosmetics, ...g.lfa.items].flatMap((i) => (i.nft ? [i.nft] : []))

// Converted scrolls are NFTs too, kept as counts without a mint record.
const nftCount = (g: Game) => mintedItems(g).length + g.scrolls.copyNft + g.scrolls.boostNft

function tradeStats(g: Game) {
  let wins = 0
  let net = 0
  let pct = 0
  let volume = 0
  let liquidations = 0
  let best: number | null = null
  for (const t of g.history) {
    if (t.pnlNet > 0) wins++
    net += t.pnlNet
    pct += t.pnlPct
    volume += t.size
    if (t.reason === 'liquidation') liquidations++
    if (best == null || t.pnlPct > best) best = t.pnlPct
  }
  const n = g.history.length
  return { n, wins, net, avgPct: n ? pct / n : 0, volume, liquidations, best }
}

export const ACCOUNT_LIVE: LiveMap = {
  'landing.prototype': (c) => [
    [L('landing.btcFeed'), L(`feed.${c.quote('BTCUSDT')?.status ?? 'connecting'}`)],
    [L('landing.savedTrades'), fmtInt(c.game.history.length, lang())],
    [L('wallet'), c.game.wallet ? L('landing.inThisBrowser') : L('notConnected')],
  ],
  'landing.keyboard': (c) => {
    const k = c.game.keyboards.find((x) => x.id === c.game.equippedId)
    if (!k) return [[L('equipped'), L('noneYet')]]
    return [
      [L('equipped'), displayName(k)],
      [L('leverage'), lev(k.tier, k.plus)],
      [L('landing.keyboards'), fmtInt(c.game.keyboards.length, lang())],
    ]
  },
  'landing.price': (c) => {
    const q = c.quote('BTCUSDT')
    if (!q) return [[L('status'), L('feed.connecting')], [L('price.stream'), 'btcusdt@aggTrade']]
    return [
      [L('price.price'), `$${fmtPrice(q.price, lang())}`],
      [L('price.lastTick'), q.prev > 0 ? fmtPct((q.price / q.prev - 1) * 100, lang(), 4) : '—'],
      [L('status'), L(`feed.${q.status}`)],
      [L('price.stream'), 'btcusdt@aggTrade'],
    ]
  },

  'strike.offer': (c) => {
    const q = c.quote('BTCUSDT')
    const { margin, trial, rewardGold } = DEMO.firstStrike
    return [
      ['BTC', q ? `$${fmtPrice(q.price, lang())}` : '—'],
      [L('strike.positionSize'), fmtUsd(margin * leverageOf(trial.tier, trial.plus), lang())],
      // The server's word only (ServerProgress.firstStrike): paid · the rule still stands · not known.
      [L('strike.gold'), c.server.firstStrike === 'paid' ? L('strike.alreadyPaid') : c.server.firstStrike === 'open' ? L('strike.goldOffer', { win: fmtInt(rewardGold.win, lang()), loss: fmtInt(rewardGold.loss, lang()) }) : UNKNOWN],
    ]
  },
  // The Paragon on loan: the server's trial keyboard (GET /sk/path `trial.keyboards`), the one the guide draws.
  'strike.trial': (c) => {
    const guide = c.server.guide
    if (!guide) return [[L('status'), UNKNOWN]]
    const t = guide.trial
    if (!t) return [[L('status'), L('trial.startsWithStrike')]]
    const k = t.keyboards.find((x) => x.tier === 'paragon' && x.trialEndsAt != null && Date.parse(x.trialEndsAt) > c.now)
    if (!k || k.trialEndsAt == null) return [[L('status'), L('trial.ended')]]
    return [
      [L('trial.remaining'), fmtClock(Date.parse(k.trialEndsAt) - c.now)],
      [L('leverage'), lev(k.tier as Tier, k.plus)],
    ]
  },

  'wallet.connect': (c) => {
    const w = c.game.wallet
    if (w) return [[L('connect.connectedWith'), walletLabel(w.kind)], [L('handle'), w.handle]]
    const { usd, gold: starterGold, h2o } = DEMO.starterPack
    return [
      [L('connect.goldWaiting'), unit(goldOf(c.server.balances), gold)],
      [L('connect.starterPack'), L('connect.starterValue', { usd: fmtUsd(usd, lang()), gold: fmtInt(starterGold, lang()), h2o: fmtInt(h2o, lang()) })],
    ]
  },
  'wallet.passkey': (c) => (c.game.wallet ? [[L('passkey.signedInWith'), walletLabel(c.game.wallet.kind)]] : []),
  'wallet.session': (c) => {
    const w = c.game.wallet
    if (!w) return [[L('session.session'), L('noneUntilConnect')]]
    return [
      [L('session.scope'), L('session.tradingOnly')],
      [L('session.timeLeft'), w.sessionExpiresAt > c.now ? fmtDuration(w.sessionExpiresAt - c.now) : L('session.passed')],
      ...signedRecordRows(),
    ]
  },
  // KARAR 75 (a): no address row — the game server keeps no wallet address (sk-cuzdan); `address` stays in the catalog.
  'wallet.handle': (c) => (c.game.wallet ? [[L('handle'), c.game.wallet.handle]] : [[L('handle'), L('noneUntilConnect')]]),
  'wallet.starter': (c) => [
    [L('status'), c.game.wallet ? L('starter.received') : L('starter.waiting')],
    [L('starter.virtualNow'), usdOf(c.server.balances)],
  ],

  'bar.usd': (c) => [
    [L('usd.free'), usdOf(c.server.balances)],
    [L('usd.inPositions'), fmtUsd(c.game.positions.reduce((n, p) => n + p.margin, 0), lang())],
    [L('usd.dayStart'), fmtUsd(c.game.competition.startBalance, lang())],
  ],
  'bar.gold': (c) => {
    const rows: LiveRows = [[L('balance'), unit(goldOf(c.server.balances, 1), gold)]]
    const k = c.game.keyboards.find((x) => x.id === c.game.equippedId)
    if (k) {
      const x = leverageOf(k.tier, k.plus)
      const n = fmtAmount(x, lang(), 1)
      rows.push([L('gold.playBattery'), gold(n)], [L('gold.craftBattery'), L('gold.craftValue', { gold: n, h2o: n })])
    }
    return rows
  },
  // KARAR 75 (a): no dollar value at the design H2O price (`h2o.valueAt` stays in the catalog).
  'bar.h2o': (c) => [
    [L('balance'), unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`)],
    [L('wonAtCutoffs'), c.server.cutoffs ? `${fmtAmount(c.server.cutoffs.reduce((n, r) => n + r.h2o, 0), lang(), 2)} H2O` : UNKNOWN],
  ],
  // The trial on the game server's clock (GET /sk/path `trial`), the same the guide draws; "—" before it answers.
  'bar.trial': (c) => {
    const guide = c.server.guide
    if (!guide) return [[L('status'), UNKNOWN]]
    const t = guide.trial
    if (!t) return [[L('status'), L('trial.startsWithStrike')]]
    const left = Date.parse(t.endsAt) - c.now
    if (t.ended || left <= 0) return [[L('status'), L('trial.backToForge')]]
    const elapsed = c.now - Date.parse(t.startedAt)
    return [
      [L('trial.remaining'), fmtClock(left)],
      [L('trial.unlocked'), t.unlocked.map((u) => serverTierName(u.tier)).join(', ')],
      [L('trial.next'), t.next ? L('trial.nextIn', { tier: serverTierName(t.next.tier), time: fmtClock(Math.max(0, t.next.atMs - elapsed)) }) : L('none')],
    ]
  },
  // The streak: the server's one counter (GET /sk/streak), the same Day N the top bar's flame and the Streak screen show.
  'bar.streak': (c) => {
    const s = c.server.streak
    if (!s) return [[L('streak.streak'), UNKNOWN]]
    return [
      [L('streak.streak'), fmtDaysT(s.currentStreak)],
      [L('streak.keptToday'), s.todayCounted ? L('yes') : L('streak.notYet', { left: fmtDuration(DAY_MS - (c.now % DAY_MS)) })],
      [s.todayCounted ? L('streak.tomorrowPays') : L('streak.todayPays'), gold(fmtInt(s.todayCounted ? streakGold(s.currentStreak + 1) : s.goldToday, lang()))],
      [L('streak.nextMilestone'), s.next ? L('streak.day', { day: fmtInt(s.next.day, lang()) }) : L('streak.allReached')],
    ]
  },
  // KARAR 75 (a): no NFT count — nothing is minted on the game server (M2 §9 D8).
  // KARAR 75 (a): no address row — the game server keeps no wallet address (sk-cuzdan); `address` stays in the catalog.
  'bar.wallet': (c) => {
    if (!c.game.wallet) return [[L('wallet'), L('notConnected')]]
    return [
      ...keysRow('KEYS', keysOf(c.server.balances)),
      ['H2O', unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`)],
    ]
  },
  // KARAR 75 (a): scrolls without the NFT-converted ones (no mint on the game server).
  'bar.standard': (c) => {
    const own = c.game.keyboards.filter((x) => x.trialEndsAt == null)
    const k = own.find((x) => x.id === c.game.equippedId) ?? own[0]
    if (!k) return [[L('standard.yourKeyboard'), L('standard.arrives')]]
    const m = c.game.masters[0]
    const { copy, boost } = c.game.scrolls
    return [
      [L('standard.yourKeyboard'), displayName(k)],
      [L('leverage'), lev(k.tier, k.plus)],
      [L('standard.master'), m ? `${tierName(m.tier)} +${fmtInt(m.plus, lang())}` : L('none')],
      [L('standard.scrolls'), `${fmtInt(copy, lang())} · ${fmtInt(boost, lang())}`],
    ]
  },

  // KARAR 75 (a): no NFT count and no dollar value at the design prices (`page.atFixedPrices` stays in the catalog).
  // The balances are the server's (GET /sk/wallet), as the wallet screen draws them.
  'wallet.page': (c) => [...keysRow('KEYS', keysOf(c.server.balances)), ['H2O', unit(h2oOf(c.server.balances, 2), (n) => `${n} H2O`)]],
  'wallet.value': (c) => {
    const keys = (c.game.balances.key / KEY_PER_KEYS) * DEMO.rewards.keysUsd
    const h2o = c.game.balances.h2o * DEMO.nft.h2oUsd
    return [
      [L('value.keysAt', { price: fmtNum(DEMO.rewards.keysUsd, lang(), 2) }), fmtUsd(keys, lang())],
      [L('value.h2oAt', { price: fmtNum(DEMO.nft.h2oUsd, lang(), 2) }), fmtUsd(h2o, lang())],
      [L('value.total'), fmtUsd(keys + h2o, lang())],
    ]
  },
  'wallet.keys': (c) => [
    ...keysRow(L('balance'), keysOf(c.server.balances)),
    ...keysRow(L('keys.inKey'), keyUnitsOf(c.server.balances)),
    [L('wonAtCutoffs'), c.server.cutoffs ? fmtKeys(c.server.cutoffs.reduce((n, r) => n + r.totalKeyUnits, 0), lang()) : UNKNOWN],
    [L('tokenAccount.label'), c.server.keysAccountOpen == null ? UNKNOWN : c.server.keysAccountOpen ? L('tokenAccount.open') : L('tokenAccount.opensWithReward')],
  ],
  'wallet.sol': (c) => {
    const sol = solUsd(c)
    return [
      [L('sol.balance'), fmtInt(0, lang())],
      [L('sol.price'), c.quote('SOLUSDT') ? `$${fmtPrice(sol, lang())}` : L('sol.priceFallback', { price: fmtPrice(sol, lang()) })],
      [L('sol.craftFee'), `${fmtAmount(networkFeeInH2O(sol, DEMO.nft.h2oUsd, DEMO.nft.marginPct), lang(), 2)} H2O`],
    ]
  },
  // The KEYS token account as the server opens it (with the first KEYS cutoff record); "—" until the server has said,
  // and then the rent it has paid reads "—" too unless the records are there.
  'wallet.rent': (c) => {
    if (c.server.keysAccountOpen !== false) {
      return [
        [L('tokenAccount.label'), c.server.keysAccountOpen ? L('tokenAccount.open') : UNKNOWN],
        [L('rent.paid'), c.server.cutoffs ? fmtKeys(c.server.cutoffs.reduce((n, r) => n + r.rentKeyUnits, 0), lang()) : UNKNOWN],
      ]
    }
    return [
      [L('tokenAccount.label'), L('tokenAccount.notOpenYet')],
      [L('rent.rent'), `${fmtNumber(TOKEN_ACCOUNT_RENT_SOL, lang(), { min: 0, max: 8 })} SOL`],
      [L('rent.inKeysNow'), fmtKeys(Math.round(rentInKeys(solUsd(c), DEMO.rewards.keysUsd) * KEY_PER_KEYS), lang())],
    ]
  },
  'wallet.nfts': (c) => {
    const minted = mintedItems(c.game)
    return [
      ['NFTs', fmtInt(nftCount(c.game), lang())],
      [L('nfts.h2oPaid'), `${fmtAmount(minted.reduce((n, x) => n + x.h2oPaid, 0), lang(), 2)} H2O`],
      [L('nfts.mintCostNow'), `${fmtAmount(mintCostH2O(DEMO.nft.mintSol, solUsd(c), DEMO.nft.h2oUsd, DEMO.nft.marginPct), lang(), 1)} H2O`],
    ]
  },
  // The reward transfers: the server's cutoff records that paid (GET /sk/cutoff/history, newest first). The record
  // carries when the server credited it (`paidAt`), not a chain confirmation time: the row says only when.
  // KARAR 75 (a): no item mints row (`activity.itemMints` stays in the catalog) until the server has a mint record.
  'wallet.activity': (c) => {
    const rewards = c.server.cutoffs?.filter((r) => r.totalKeyUnits > 0 || r.h2o > 0 || r.goldPaid > 0) ?? null
    const last = rewards?.[0]
    return [
      [L('activity.rewardTransfers'), rewards ? fmtInt(rewards.length, lang()) : UNKNOWN],
      [L('activity.lastReward'), !rewards ? UNKNOWN : last ? L('activity.lastRewardAgo', { ago: fmtAgoT(c.now - Date.parse(last.cutoffAt)) }) : L('noneYet')],
    ]
  },

  'profile.page': (c) => {
    const s = tradeStats(c.game)
    return [
      [L('profile.closedTrades'), fmtInt(s.n, lang())],
      [L('profile.winRate'), s.n ? fmtPercent((s.wins / s.n) * 100, lang()) : '—'],
      [L('profile.openNotShown'), fmtInt(c.game.positions.length, lang())],
    ]
  },
  'profile.stats': (c) => {
    const s = tradeStats(c.game)
    return [
      [L('profile.netPnl'), fmtSignedUsd(s.net, lang())],
      [L('profile.averageTrade'), s.n ? fmtPct(s.avgPct, lang()) : '—'],
      [L('profile.volume'), fmtUsd(s.volume, lang())],
      [L('profile.liquidations'), fmtInt(s.liquidations, lang())],
    ]
  },
  'profile.chart': (c) => {
    let sum = 0
    let peak = 0
    let low = 0
    for (const t of [...c.game.history].sort((a, b) => a.closedAt - b.closedAt)) {
      sum += t.pnlNet
      peak = Math.max(peak, sum)
      low = Math.min(low, sum)
    }
    return [
      [L('chart.cumulative'), fmtSignedUsd(sum, lang())],
      [L('chart.peak'), fmtSignedUsd(peak, lang())],
      [L('chart.lowest'), fmtSignedUsd(low, lang())],
      [L('chart.steps'), fmtInt(c.game.history.length, lang())],
    ]
  },
  'profile.card': (c) => {
    if (TERMINAL_SOURCE === 'server') return signedRecordRows()
    const s = tradeStats(c.game)
    return [[L('profile.bestTrade'), s.best != null ? fmtPct(s.best, lang()) : '—']]
  },
}
