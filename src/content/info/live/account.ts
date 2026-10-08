import { DEMO } from '@ch/sk-core/config/demo-params'
import { WALLET_ROLE, brand } from '../../../i18n/brands'
import { fmtAgo, fmtAmount, fmtClock, fmtDays, fmtDuration, fmtInt, fmtKeys, fmtLeverageText, fmtNum, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd, KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { DAY_MS } from '@ch/sk-core/rules/competition'
import { nextMilestone, streakGold } from '@ch/sk-core/rules/growth'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { displayName, leverageOf, tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import { mintCostH2O, networkFeeInH2O } from '@ch/sk-core/rules/nft'
import { TOKEN_ACCOUNT_RENT_SOL, rentInKeys } from '@ch/sk-core/rules/rewards'
import { trialPhase } from '@ch/sk-core/rules/trial'
import { TRIAL_PARAGON_ID, utcDayKey, type NftInfo, type WalletKind } from '../../../store/store'
import type { LiveCtx, LiveMap, LiveRows } from './types'

// Live values for the landing, First Strike, wallet, top bar and account sheets.

type Game = LiveCtx['game']

const SIGN_IN_LABEL: Partial<Record<WalletKind, string>> = {
  passkey: 'Passkey',
  'social-google': 'Google sign-in',
  'social-x': 'X sign-in',
  'social-apple': 'Apple sign-in',
}

// Wallet apps by role, never by brand (KARAR 22).
const walletLabel = (kind: WalletKind): string => {
  const role = WALLET_ROLE[kind]
  return role ? brand(role, true) : (SIGN_IN_LABEL[kind] ?? kind)
}

const lev = (tier: Tier, plus: number) => fmtLeverageText(leverageOf(tier, plus), 'en')

// The SOL price the prototype converts with: the last one seen, or the demo fallback.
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
    ['BTC feed', (c.quote('BTCUSDT')?.status ?? 'connecting').toUpperCase()],
    ['Saved trades', fmtInt(c.game.history.length, 'en')],
    ['Wallet', c.game.wallet ? 'in this browser' : 'not connected'],
  ],
  'landing.keyboard': (c) => {
    const k = c.game.keyboards.find((x) => x.id === c.game.equippedId)
    if (!k) return [['Equipped', 'none yet']]
    return [
      ['Equipped', displayName(k)],
      ['Leverage', lev(k.tier, k.plus)],
      ['Keyboards', fmtInt(c.game.keyboards.length, 'en')],
    ]
  },
  'landing.price': (c) => {
    const q = c.quote('BTCUSDT')
    if (!q) return [['Status', 'CONNECTING'], ['Stream', 'btcusdt@aggTrade']]
    return [
      ['Price', `$${fmtPrice(q.price, 'en')}`],
      ['Last tick', q.prev > 0 ? fmtPct((q.price / q.prev - 1) * 100, 'en', 4) : '—'],
      ['Status', q.status.toUpperCase()],
      ['Stream', 'btcusdt@aggTrade'],
    ]
  },

  'strike.offer': (c) => {
    const q = c.quote('BTCUSDT')
    const { margin, trial, rewardGold } = DEMO.firstStrike
    return [
      ['BTC', q ? `$${fmtPrice(q.price, 'en')}` : '—'],
      ['Position size', fmtUsd(margin * leverageOf(trial.tier, trial.plus), 'en')],
      ['Strike gold', c.game.firstStrikeRewarded ? 'already paid' : `+${fmtInt(rewardGold.win, 'en')} win · +${fmtInt(rewardGold.loss, 'en')} otherwise`],
    ]
  },
  'strike.trial': (c) => {
    const k = c.game.keyboards.find((x) => x.id === TRIAL_PARAGON_ID)
    if (!k || k.trialEndsAt == null) return [['Status', c.game.trialEndedAt != null ? 'ended' : 'starts with the First Strike']]
    return [
      ['Remaining', fmtClock(k.trialEndsAt - c.now)],
      ['Leverage', lev(k.tier, k.plus)],
    ]
  },

  'wallet.connect': (c) => {
    const w = c.game.wallet
    if (w) return [['Connected with', walletLabel(w.kind)], ['Handle', w.handle]]
    const { usd, gold, h2o } = DEMO.starterPack
    return [
      ['gold waiting', `${fmtAmount(c.game.balances.gold, 'en')} gold`],
      ['Starter pack', `${fmtUsd(usd, 'en')} · ${fmtInt(gold, 'en')} gold · ${fmtInt(h2o, 'en')} H2O`],
    ]
  },
  'wallet.passkey': (c) => (c.game.wallet ? [['Signed in with', walletLabel(c.game.wallet.kind)]] : []),
  'wallet.session': (c) => {
    const w = c.game.wallet
    if (!w) return [['Session', 'none until you connect']]
    const last = c.game.history[0]
    return [
      ['Scope', 'trading only'],
      ['Time left', w.sessionExpiresAt > c.now ? fmtDuration(w.sessionExpiresAt - c.now) : 'passed, not enforced here'],
      ['Signed trades', fmtInt(c.game.history.length, 'en')],
      ['Session key', last ? last.sessionKeyId.slice(0, 12) : '—'],
    ]
  },
  'wallet.handle': (c) => (c.game.wallet ? [['Handle', c.game.wallet.handle], ['Address', shortAddress(c.game.wallet.address)]] : [['Handle', 'none until you connect']]),
  'wallet.starter': (c) => [
    ['Status', c.game.wallet ? 'received' : 'waiting for a wallet'],
    ['Virtual dollars now', fmtUsd(c.game.balances.usd, 'en')],
  ],

  'bar.usd': (c) => [
    ['Free', fmtUsd(c.game.balances.usd, 'en')],
    ['In open positions', fmtUsd(c.game.positions.reduce((n, p) => n + p.margin, 0), 'en')],
    ['At the day’s start', fmtUsd(c.game.competition.startBalance, 'en')],
  ],
  'bar.gold': (c) => {
    const rows: LiveRows = [['Balance', `${fmtAmount(c.game.balances.gold, 'en', 1)} gold`]]
    const k = c.game.keyboards.find((x) => x.id === c.game.equippedId)
    if (k) {
      const x = leverageOf(k.tier, k.plus)
      rows.push(['Play battery', `${fmtAmount(x, 'en', 1)} gold`], ['Craft battery', `${fmtAmount(x, 'en', 1)} gold + ${fmtAmount(x, 'en', 1)} H2O`])
    }
    return rows
  },
  'bar.h2o': (c) => [
    ['Balance', `${fmtAmount(c.game.balances.h2o, 'en', 2)} H2O`],
    [`Value at $${fmtNum(DEMO.nft.h2oUsd, 'en', 2)} (fixed in-game price)`, fmtUsd(c.game.balances.h2o * DEMO.nft.h2oUsd, 'en')],
    ['Won at cutoffs', `${fmtAmount(c.game.cutoffs.reduce((n, r) => n + r.h2o, 0), 'en', 2)} H2O`],
  ],
  'bar.trial': (c) => {
    const p = trialPhase(c.game.trialStartedAt, c.now)
    if (!p) return [['Status', 'starts with the First Strike']]
    if (p.ended || c.game.trialEndedAt != null) return [['Status', 'ended: back to the forge']]
    return [
      ['Remaining', fmtClock(p.remaining)],
      ['Unlocked', p.unlocked.map((u) => tierName(u.tier)).join(', ')],
      ['Next', p.next ? `${tierName(p.next.tier)} in ${fmtClock(p.next.atMs - p.elapsed)}` : 'none'],
    ]
  },
  'bar.streak': (c) => {
    const s = c.game.streak
    const kept = s.lastDay === utcDayKey(c.now)
    const alive = kept || s.lastDay === utcDayKey(c.now - DAY_MS)
    const days = alive ? s.days : 0
    const milestone = nextMilestone(days)
    return [
      ['Streak', fmtDays(days)],
      ['Kept today', kept ? 'yes' : `not yet · ${fmtDuration(DAY_MS - (c.now % DAY_MS))} left`],
      [kept ? 'Tomorrow pays' : 'Today pays', `${fmtInt(streakGold(days + 1), 'en')} gold`],
      ['Next milestone', milestone ? `day ${fmtInt(milestone.day, 'en')}` : 'all reached'],
    ]
  },
  'bar.wallet': (c) => {
    const w = c.game.wallet
    if (!w) return [['Wallet', 'not connected']]
    return [
      ['Address', shortAddress(w.address)],
      ['KEYS', fmtKeys(c.game.balances.key, 'en', 2)],
      ['H2O', `${fmtAmount(c.game.balances.h2o, 'en', 2)} H2O`],
      ['NFTs', fmtInt(nftCount(c.game), 'en')],
    ]
  },
  'bar.standard': (c) => {
    const own = c.game.keyboards.filter((x) => x.trialEndsAt == null)
    const k = own.find((x) => x.id === c.game.equippedId) ?? own[0]
    if (!k) return [['Your keyboard', 'arrives when you connect']]
    const m = c.game.masters[0]
    const { copy, copyNft, boost, boostNft } = c.game.scrolls
    return [
      ['Your keyboard', displayName(k)],
      ['Leverage', lev(k.tier, k.plus)],
      ['Master', m ? `${tierName(m.tier)} +${m.plus}` : 'none'],
      ['Copy · Boost Scrolls', `${fmtInt(copy + copyNft, 'en')} · ${fmtInt(boost + boostNft, 'en')}`],
    ]
  },

  'wallet.page': (c) => {
    const { key, h2o } = c.game.balances
    return [
      ['KEYS', fmtKeys(key, 'en', 2)],
      ['H2O', `${fmtAmount(h2o, 'en', 2)} H2O`],
      ['NFTs', fmtInt(nftCount(c.game), 'en')],
      ['At fixed in-game prices', fmtUsd((key / KEY_PER_KEYS) * DEMO.rewards.keysUsd + h2o * DEMO.nft.h2oUsd, 'en')],
    ]
  },
  'wallet.value': (c) => {
    const keys = (c.game.balances.key / KEY_PER_KEYS) * DEMO.rewards.keysUsd
    const h2o = c.game.balances.h2o * DEMO.nft.h2oUsd
    return [
      [`KEYS at $${fmtNum(DEMO.rewards.keysUsd, 'en', 2)}`, fmtUsd(keys, 'en')],
      [`H2O at $${fmtNum(DEMO.nft.h2oUsd, 'en', 2)}`, fmtUsd(h2o, 'en')],
      ['Total', fmtUsd(keys + h2o, 'en')],
    ]
  },
  'wallet.keys': (c) => [
    ['Balance', fmtKeys(c.game.balances.key, 'en', 2)],
    ['In key', fmtInt(c.game.balances.key, 'en')],
    ['Won at cutoffs', fmtKeys(c.game.cutoffs.reduce((n, r) => n + r.totalKey, 0), 'en', 2)],
    ['Token account', c.game.competition.firstKeysPaid ? 'open' : 'opens with your first reward'],
  ],
  'wallet.sol': (c) => {
    const sol = solUsd(c)
    return [
      ['SOL balance', '0'],
      ['SOL price', c.quote('SOLUSDT') ? `$${fmtPrice(sol, 'en')}` : `$${fmtPrice(sol, 'en')} (fallback)`],
      ['Craft battery fee', `${fmtAmount(networkFeeInH2O(sol, DEMO.nft.h2oUsd, DEMO.nft.marginPct), 'en', 2)} H2O`],
    ]
  },
  'wallet.rent': (c) => {
    if (c.game.competition.firstKeysPaid) {
      return [
        ['Token account', 'open'],
        ['Rent paid', fmtKeys(c.game.cutoffs.reduce((n, r) => n + r.rentKey, 0), 'en', 4)],
      ]
    }
    return [
      ['Token account', 'not open yet'],
      ['Rent', `${TOKEN_ACCOUNT_RENT_SOL} SOL`],
      ['In KEYS now', `${fmtNum(rentInKeys(solUsd(c), DEMO.rewards.keysUsd), 'en', 4)} KEYS`],
    ]
  },
  'wallet.nfts': (c) => {
    const minted = mintedItems(c.game)
    return [
      ['NFTs', fmtInt(nftCount(c.game), 'en')],
      ['H2O paid for item mints', `${fmtAmount(minted.reduce((n, x) => n + x.h2oPaid, 0), 'en', 2)} H2O`],
      ['Mint cost now', `${fmtAmount(mintCostH2O(DEMO.nft.mintSol, solUsd(c), DEMO.nft.h2oUsd, DEMO.nft.marginPct), 'en', 1)} H2O`],
    ]
  },
  'wallet.activity': (c) => {
    const rewards = c.game.cutoffs.filter((r) => r.totalKey > 0 || r.h2o > 0)
    const last = rewards[0]
    return [
      ['Reward transfers', fmtInt(rewards.length, 'en')],
      ['Item mints', fmtInt(mintedItems(c.game).length, 'en')],
      ['Last reward', last ? `${fmtAgo(c.now - last.cutoffAt)} ago · confirmed in ${fmtNum(last.confirmMs / 1000, 'en', 1)} s` : 'none yet'],
    ]
  },

  'profile.page': (c) => {
    const s = tradeStats(c.game)
    return [
      ['Closed trades', fmtInt(s.n, 'en')],
      ['Win rate', s.n ? `${fmtInt((s.wins / s.n) * 100, 'en')}%` : '—'],
      ['Open positions, not shown', fmtInt(c.game.positions.length, 'en')],
    ]
  },
  'profile.stats': (c) => {
    const s = tradeStats(c.game)
    return [
      ['Net PnL', fmtSignedUsd(s.net, 'en')],
      ['Average trade', s.n ? fmtPct(s.avgPct, 'en') : '—'],
      ['Volume', fmtUsd(s.volume, 'en')],
      ['Liquidations', fmtInt(s.liquidations, 'en')],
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
      ['Cumulative net', fmtSignedUsd(sum, 'en')],
      ['Peak', fmtSignedUsd(peak, 'en')],
      ['Lowest', fmtSignedUsd(low, 'en')],
      ['Steps', fmtInt(c.game.history.length, 'en')],
    ]
  },
  'profile.card': (c) => {
    const s = tradeStats(c.game)
    const last = c.game.history[0]
    return [
      ['Signed trades', fmtInt(s.n, 'en')],
      ['Session key', last ? last.sessionKeyId.slice(0, 12) : '—'],
      ['Best trade', s.best != null ? fmtPct(s.best, 'en') : '—'],
    ]
  },
}
