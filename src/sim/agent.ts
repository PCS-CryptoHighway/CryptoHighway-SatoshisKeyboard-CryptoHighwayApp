import { DEMO } from '../config/demo-params'
import { MARKETS, type MarketId } from '../config/markets'
import { fmtAmount, fmtClock, fmtKeys, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '../core/format'
import type { Candle } from './candles'
import { fmtLeverage, tierName, type Tier } from './keyboard'
import type { Side } from './perps'

// The keyboard's AI. In the product a small open model runs in the player's browser; in this prototype a
// scripted parser stands in for it. It turns commands into filled order forms, answers questions, reads the
// market and runs the game. It never opens or closes a position: the player always presses the key.

export type AgentScope = { watches: number; conditions: number; deep: boolean; crossMarket: boolean }

// The same quality on every keyboard; the scope grows with the tier (demo numbers).
export const AGENT_SCOPE: Record<Tier, AgentScope> = {
  standard: { watches: 1, conditions: 0, deep: false, crossMarket: false },
  paragon: { watches: 2, conditions: 1, deep: false, crossMarket: false },
  ancient: { watches: 3, conditions: 2, deep: true, crossMarket: false },
  legendary: { watches: 4, conditions: 3, deep: true, crossMarket: false },
  'ancient-legendary': { watches: 4, conditions: 5, deep: true, crossMarket: true },
  primal: { watches: 4, conditions: 8, deep: true, crossMarket: true },
  pal: { watches: 4, conditions: 12, deep: true, crossMarket: true },
}

export function scopeOf(tier: Tier | null | undefined): AgentScope {
  return AGENT_SCOPE[tier ?? 'standard']
}

export type AgentCondition = { id: string; market: MarketId; op: 'above' | 'below'; price: number; then: Side | null; createdAt: number }

export type RealToken = 'SOL' | 'USDC' | 'H2O' | 'KEYS' | 'JUP'
export type RealTxRequest = { from: RealToken; to: RealToken; amount: number; amountIn: 'from' | 'to' }

export type AgentRoute =
  | '/terminal'
  | '/arcade'
  | '/events'
  | '/manipulation'
  | '/launch'
  | '/lfk'
  | '/merge-fall'
  | '/arena/duel'
  | '/arena/royale'
  | '/forge'
  | '/packs'
  | '/inventory'
  | '/leaderboards'
  | '/legend'
  | '/council'
  | '/vote'
  | '/hall'
  | '/streak'
  | '/invite'
  | '/wallet'
  | '/profile'
  | '/transparency'

export type AgentAction =
  | { type: 'prefill'; marketId?: MarketId; side?: Side; margin?: number }
  | { type: 'triggers'; tp?: number; sl?: number; trailPct?: number }
  | { type: 'close' }
  | { type: 'mode'; to: 'fun' | 'ranked' }
  | { type: 'navigate'; to: AgentRoute }
  | { type: 'watch'; markets: MarketId[] }
  | { type: 'unwatch'; markets: MarketId[] }
  | { type: 'condition'; condition: Omit<AgentCondition, 'id' | 'createdAt'> }
  | { type: 'clear-conditions' }
  | { type: 'analyze'; marketId: MarketId }
  | { type: 'realtx'; tx: RealTxRequest }

export type AgentReply = { reply: string; action: AgentAction | null; suggest?: { to: AgentRoute; label: string } }

export type AgentContext = {
  leverage: number | null
  keyboardName: string | null
  tier?: Tier | null
  mode?: 'fun' | 'ranked'
  marketId?: MarketId
  prices?: Partial<Record<MarketId, number>>
  balances?: { usd: number; gold: number; h2o: number; key: number }
  positions?: ReadonlyArray<{ marketId: MarketId; side: Side; leverage: number; pnlNet: number; pnlPct: number; liqPrice: number; price: number }>
  watches?: readonly MarketId[]
  conditions?: readonly AgentCondition[]
  quests?: ReadonlyArray<{ title: string; value: number; goal: number; gold: number; claimed: boolean }>
  trial?: { tier: Tier; leftMs: number } | null
  trialKeyboard?: boolean
  // The first steps: how many are done and what the next one is.
  guide?: { done: number; total: number; next: { title: string; body: string; route: AgentRoute | null } | null }
}

const ROUTES: ReadonlyArray<{ to: AgentRoute; label: string; words: RegExp }> = [
  { to: '/arena/royale', label: 'the battle royale lobby', words: /\broyale\b/ },
  { to: '/arena/duel', label: 'the PvP Arena', words: /\bduels?\b|\barena\b|\bpvp\b/ },
  { to: '/merge-fall', label: 'Merge Fall', words: /\bmerge ?fall\b/ },
  { to: '/lfk', label: 'Laser Focus Again', words: /\blfk\b|\blfa\b|\blaser focus\b/ },
  { to: '/launch', label: 'the token launchpad', words: /\blaunch(pad)?\b/ },
  { to: '/manipulation', label: 'manipulation mode', words: /\bmanipulation\b/ },
  { to: '/events', label: 'event markets', words: /\bevent markets?\b|\bevents\b/ },
  { to: '/arcade', label: 'the Arcade', words: /\barcade\b/ },
  { to: '/forge', label: 'the forge', words: /\bforge\b|\banvil\b/ },
  { to: '/packs', label: 'packs', words: /\bpacks?\b|\bcrates?\b/ },
  { to: '/inventory', label: 'your inventory', words: /\binventory\b|\bitems\b/ },
  { to: '/leaderboards', label: 'the leaderboards', words: /\bleaderboards?\b|\bboards?\b|\branks?\b/ },
  { to: '/legend', label: 'Satoshi’s Keyboard', words: /\blegend\b|\bkeeper\b|\bthrone\b/ },
  { to: '/council', label: 'the council', words: /\bcouncil\b/ },
  { to: '/vote', label: 'the vote', words: /\bvote\b|\bvoting\b/ },
  { to: '/hall', label: 'the Hall of Champions', words: /\bhall\b|\bchampions\b/ },
  { to: '/streak', label: 'streak and quests', words: /\bstreak\b/ },
  { to: '/invite', label: 'invites and gifts', words: /\binvites?\b|\bgifts?\b/ },
  { to: '/wallet', label: 'your wallet', words: /\bwallet\b/ },
  { to: '/profile', label: 'your profile', words: /\bprofile\b/ },
  { to: '/transparency', label: 'the transparency panel', words: /\btransparency\b|\btreasury\b/ },
  { to: '/terminal', label: 'the terminal', words: /\bterminal\b/ },
]

const GLOSSARY: ReadonlyArray<{ words: RegExp; answer: (ctx: AgentContext) => string }> = [
  { words: /\bh2o\b|\bwater\b/, answer: () => 'H2O is the water that cools me, like a data center cools its chips. A Craft battery takes 1 H2O per 1x; Play modules pay it out.' },
  { words: /\bkeys?\b/, answer: () => 'KEYS are my own keys. They come only from Craft’s cryptomarket leaderboards. 1 KEYS is 100,000,000 key.' },
  { words: /\bgold\b/, answer: () => 'gold is fuel. A Play battery costs 1 gold per 1x of leverage; a Craft battery adds 1 H2O per 1x.' },
  { words: /\bleverage\b/, answer: (c) => `Leverage is equipment, not a slider: every + on a keyboard adds 0.1x, from 1x on Standard to 250x on Primal Ancient Legendary.${c.leverage != null ? ` I open at ${c.leverage.toFixed(1)}x right now.` : ''}` },
  { words: /\bbatter(y|ies)\b/, answer: () => 'One battery opens one position, win or lose. Play: 1 gold per 1x. Craft: 1 gold and 1 H2O per 1x.' },
  { words: /\bliquidat/, answer: () => 'Liquidation is the price where the margin is gone. The order form shows it before you open; a notification comes when three quarters of the way is covered.' },
  { words: /\bforge\b|\bscrolls?\b|\bmaster\b/, answer: () => 'The forge restores my power: every + adds 0.1x across 2,490 levels. Items never burn; a failed strike keeps the item.' },
  { words: /\bpacks?\b/, answer: () => 'Packs show their odds before you open them, and you can sell back at 85% the moment one opens.' },
  { words: /\bcutoff\b/, answer: () => `Every day at ${String(DEMO.cutoffUtcHour).padStart(2, '0')}:00 UTC the boards freeze and rewards land in winners’ wallets within seconds.` },
  { words: /\bcraft\b/, answer: () => 'Craft is quiet and private. KEYS come only from its cryptomarket leaderboards. Trial keyboards don’t count there: the forge cost is the defense.' },
  { words: /\bplay\b/, answer: () => 'Play is open and loud. Its modules pay H2O, gold and cosmetics, never KEYS.' },
  { words: /\broyale\b/, answer: () => 'Twenty players, one market. The lowest PnL is out every minute; the last one standing wins.' },
  { words: /\bduels?\b|\belo\b/, answer: () => 'A duel is 1, 3 or 5 minutes on the same market and balance, each side with its own keyboard’s leverage. ELO starts at 1,200.' },
  { words: /\barcade\b/, answer: () => `Up or down for the next round, ${DEMO.arcade.entryGold} gold to enter. Winners split the pool; when the smaller side wins, it’s a jackpot.` },
  { words: /\blfa\b|\blaser\b/, answer: () => 'Laser Focus Again: lit targets on my keycaps for your reflexes, then a focus session on one coin.' },
  { words: /\bmerge ?fall\b/, answer: () => 'Falling keycaps merge into the next tier. Fall speed follows BTC’s live one-minute volatility.' },
  { words: /\bmanipulation\b|\blaunch\b/, answer: () => 'Manipulation mode is a simulated market where your orders really move the price, with virtual token launches, pumps and rugs.' },
  { words: /\bkeeper\b|\bthrone\b|\bsatoshi’?s keyboard\b/, answer: () => 'There is one Satoshi’s Keyboard. It changes hands for a Primal Ancient Legendary and 21,000,000 key, on a day its keeper’s shield is down.' },
  { words: /\bperps\b|\bflow\b/, answer: () => 'The Perps flow shows big positions opening and liquidations on Jupiter Perps, beside the chart. Everyone sees the same flow.' },
  { words: /\bchat\b/, answer: () => 'Play chat is open, with emoji reactions. Craft has no chat.' },
  { words: /\bnotifications?\b/, answer: () => 'Three notifications: liquidation getting close, rewards landing, dropping out of the top 100.' },
]

const toNumber = (word: string) => Number(word.replace(/[$,%x]/gi, ''))

function parsePrice(word: string): number {
  const w = word.replace(/^[<>]=?/, '')
  if (!/^\$?\d[\d,]*(\.\d+)?k?$/.test(w)) return Number.NaN
  const n = Number(w.replace(/[$,k]/g, ''))
  return w.endsWith('k') ? n * 1_000 : n
}

function marketsIn(words: readonly string[]): MarketId[] {
  return MARKETS.filter((m) => words.includes(m.id.toLowerCase()) || words.includes(m.name.toLowerCase())).map((m) => m.id)
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function watchCapacity(scope: AgentScope): string {
  return scope.watches >= MARKETS.length ? 'every market' : plural(scope.watches, 'market', 'markets')
}

function helpText(ctx: AgentContext): string {
  const scope = scopeOf(ctx.tier)
  const tier = tierName(ctx.tier ?? 'standard')
  return [
    'I fill orders, answer questions, read markets and run the game. I never pull the trigger.',
    'Orders · long sol 250 · short btc · tp 210 · sl 180 · trail 1% · close',
    'Game · gold · quests · my position · trial · craft · open forge',
    `Market · brief sol · watch eth · my ${tier} scope watches ${watchCapacity(scope)}`,
    scope.conditions > 0 ? `Conditions · alert sol above 100 then long · ${plural(scope.conditions, 'condition', 'conditions')} at a time` : 'Conditions · open at Paragon',
    'Real money · buy 10 H2O on Jupiter · your wallet signs',
  ].join('\n')
}

function balanceText(ctx: AgentContext): string {
  const b = ctx.balances
  if (!b) return 'Connect a wallet and I’ll count for you.'
  const lev = ctx.leverage ?? 1
  const batteries = Math.floor((b.gold + 1e-9) / lev)
  return `${fmtUsd(b.usd)} virtual · ${fmtAmount(b.gold, 1)} gold · ${fmtAmount(b.h2o, 1)} H2O · ${fmtKeys(b.key)}.\nThat gold loads ${plural(batteries, 'Play battery', 'Play batteries')} at ${fmtLeverage(lev)}.`
}

function positionText(ctx: AgentContext): string {
  const positions = ctx.positions ?? []
  if (positions.length === 0) return 'No open position. I’m cool and waiting.'
  return positions
    .map((p) => {
      const away = (Math.abs(p.price - p.liqPrice) / p.price) * 100
      return `${p.side.toUpperCase()} ${p.marketId} ${fmtLeverage(p.leverage)} · ${fmtSignedUsd(p.pnlNet)} (${fmtPct(p.pnlPct)}) · liquidation $${fmtPrice(p.liqPrice)}, ${away.toFixed(2)}% away${away < 1.5 ? '. Tight: say "close" and I arm the key.' : ''}`
    })
    .join('\n')
}

function questsText(ctx: AgentContext): string {
  const quests = ctx.quests ?? []
  if (quests.length === 0) return 'Connect a wallet and your quests appear.'
  return ['Quests, gold for each:', ...quests.map((q) => `· ${q.title}: ${q.claimed ? 'claimed' : q.value >= q.goal ? 'done, claim it' : `${Math.min(q.value, q.goal)}/${q.goal}`} · ${q.gold} gold`)].join('\n')
}

function trialText(ctx: AgentContext): string {
  if (!ctx.trial) return 'No trial running. The first 30 minutes lend Paragon, then Ancient at minute 10 and Legendary at minute 20.'
  return `Trial ${tierName(ctx.trial.tier)} for ${fmtClock(ctx.trial.leftMs)} more. Play modules only; when time is up it turns to embers and flows back to the forge.`
}

// Real swaps go through Jupiter and the player's own wallet, never through a game order.
export function parseRealTx(text: string): RealTxRequest | null {
  const TOKEN: Record<string, RealToken> = { sol: 'SOL', usdc: 'USDC', h2o: 'H2O', keys: 'KEYS', key: 'KEYS', jup: 'JUP' }
  const num = (s: string) => Number(s.replace(/[$,]/g, ''))
  const valid = (from: RealToken | undefined, to: RealToken | undefined, amount: number) => from != null && to != null && from !== to && amount > 0
  let m = text.match(/\bswap\s+\$?([\d.,]+)\s+([a-z0-9]+)\s+(?:to|for|into)\s+([a-z0-9]+)/)
  if (m) {
    const from = TOKEN[m[2]!]
    const to = TOKEN[m[3]!]
    const amount = num(m[1]!)
    return valid(from, to, amount) ? { from: from!, to: to!, amount, amountIn: 'from' } : null
  }
  m = text.match(/\bbuy\s+\$?([\d.,]+)\s+([a-z0-9]+)(?:\s+with\s+([a-z0-9]+))?/)
  if (m) {
    const to = TOKEN[m[2]!]
    const from = m[3] ? TOKEN[m[3]] : to === 'SOL' ? 'USDC' : 'SOL'
    const amount = num(m[1]!)
    return valid(from, to, amount) ? { from: from!, to: to!, amount, amountIn: 'to' } : null
  }
  m = text.match(/\bsell\s+\$?([\d.,]+)\s+([a-z0-9]+)(?:\s+for\s+([a-z0-9]+))?/)
  if (m) {
    const from = TOKEN[m[2]!]
    const to = m[3] ? TOKEN[m[3]] : from === 'SOL' ? 'USDC' : 'SOL'
    const amount = num(m[1]!)
    return valid(from, to, amount) ? { from: from!, to: to!, amount, amountIn: 'from' } : null
  }
  return null
}

export function describeTx(tx: RealTxRequest): string {
  return tx.amountIn === 'to' ? `a swap for ${fmtAmount(tx.amount, 4)} ${tx.to}, paid in ${tx.from}` : `a swap of ${fmtAmount(tx.amount, 4)} ${tx.from} into ${tx.to}`
}

export const REAL_TX = {
  slippageBps: 50,
  networkFeeSol: 0.000015,
  // Price impact per dollar swapped, in percent (demo depth).
  impactPctPerUsd: { SOL: 0.0000004, USDC: 0, H2O: 0.00002, KEYS: 0.00003, JUP: 0.000002 } as Record<RealToken, number>,
}

export type RealTxQuote = { payAmount: number; payToken: RealToken; getAmount: number; getToken: RealToken; minReceived: number; priceImpactPct: number; route: RealToken[]; networkFeeSol: number; usdValue: number }

export function quoteRealTx(tx: RealTxRequest, usdPrice: Record<RealToken, number>): RealTxQuote | null {
  const pFrom = usdPrice[tx.from]
  const pTo = usdPrice[tx.to]
  if (!(pFrom > 0) || !(pTo > 0)) return null
  const usdValue = tx.amountIn === 'to' ? tx.amount * pTo : tx.amount * pFrom
  const priceImpactPct = Math.min(5, usdValue * (REAL_TX.impactPctPerUsd[tx.from] + REAL_TX.impactPctPerUsd[tx.to]))
  const getAmount = tx.amountIn === 'to' ? tx.amount : (usdValue / pTo) * (1 - priceImpactPct / 100)
  const payAmount = tx.amountIn === 'from' ? tx.amount : (usdValue / pFrom) * (1 + priceImpactPct / 100)
  const route: RealToken[] = tx.from === 'USDC' || tx.to === 'USDC' ? [tx.from, tx.to] : [tx.from, 'USDC', tx.to]
  return { payAmount, payToken: tx.from, getAmount, getToken: tx.to, minReceived: getAmount * (1 - REAL_TX.slippageBps / 10_000), priceImpactPct, route, networkFeeSol: REAL_TX.networkFeeSol, usdValue }
}

function conditionReply(text: string, words: readonly string[], ctx: AgentContext): AgentReply {
  const scope = scopeOf(ctx.tier)
  const tier = tierName(ctx.tier ?? 'standard')
  if (scope.conditions === 0) return { reply: `Conditions open at Paragon. My ${tier} scope answers, fills orders and watches ${watchCapacity(scope)}.`, action: null }
  const market = marketsIn(words)[0] ?? ctx.marketId
  const price = words.map(parsePrice).find((n) => n > 0)
  if (!market || price == null) return { reply: 'Give me a market and a price, like "alert sol above 100".', action: null }
  if ((ctx.conditions?.length ?? 0) >= scope.conditions) {
    return { reply: `My ${tier} scope holds ${plural(scope.conditions, 'condition', 'conditions')} at a time. Say "clear alerts" first; higher tiers hold more.`, action: null }
  }
  const current = ctx.prices?.[market]
  const op: 'above' | 'below' = /\b(above|over|breaks)\b|>/.test(text) ? 'above' : /\b(below|under|loses)\b|</.test(text) ? 'below' : current != null && price < current ? 'below' : 'above'
  const then: Side | null = /\bthen\s+(long|buy)\b|\bprefill\s+(a\s+)?long\b/.test(text) ? 'long' : /\bthen\s+(short|sell)\b|\bprefill\s+(a\s+)?short\b/.test(text) ? 'short' : null
  const already = current != null && (op === 'above' ? current >= price : current <= price)
  const now = current != null ? ` (now $${fmtPrice(current)})` : ''
  const after = then ? `When it hits, I fill a ${then.toUpperCase()} and wait for your key.` : 'When it hits, I tell you.'
  return { reply: `Waiting for ${market} ${op} $${fmtPrice(price)}${now}. ${after}${already ? ' It’s already there, so expect a ping.' : ''}`, action: { type: 'condition', condition: { market, op, price, then } } }
}

export function parseCommand(input: string, ctx: AgentContext): AgentReply {
  const text = input
    .toLowerCase()
    .replace(/[?!.,;:]+(?=\s|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const words = text.split(' ').filter(Boolean)
  const scope = scopeOf(ctx.tier)
  const tier = tierName(ctx.tier ?? 'standard')
  if (words.length === 0) return { reply: 'Say something like "long sol 250" or "help".', action: null }

  if (text === 'help' || text === '?' || /\bwhat can you do\b|\bcommands\b/.test(text)) return { reply: helpText(ctx), action: null }

  if (/\bfor me\b|\bauto ?trade\b|\bautopilot\b|\bby yourself\b|\bon your own\b/.test(text)) {
    return { reply: 'I never pull the trigger. I fill the order and the key is yours: that keeps the leaderboards a human race.', action: null }
  }

  const tradeVerb = /\b(buy|sell|swap)\b/.test(text)
  if (tradeVerb && /\bjupiter\b|\bon-?chain\b|\bmy wallet\b|\breal\b/.test(text)) {
    const tx = parseRealTx(text)
    if (!tx) return { reply: 'Tell me the amount and the tokens, like "buy 10 H2O on Jupiter" or "swap 0.5 SOL to KEYS on Jupiter".', action: null }
    return { reply: `I prepared ${describeTx(tx)} with Jupiter’s Trading MCP. It’s unsigned. Check the red screen, then sign in your wallet or cancel. I hold no keys.`, action: { type: 'realtx', tx } }
  }
  if (tradeVerb && /\b(h2o|keys|usdc)\b/.test(text)) {
    return { reply: 'Game or real? In the game, gold loads batteries and opens packs. For a real swap from your own wallet say "buy 10 H2O on Jupiter".', action: null }
  }

  if (/\bguide\b|\bwhat next\b|\bwhat should i do\b|\bfirst steps?\b|\bnext step\b/.test(text)) {
    const guide = ctx.guide
    if (!guide || guide.total === 0) return { reply: 'Your first steps begin with the First Strike on the landing page.', action: null }
    if (!guide.next) return { reply: `All ${guide.total} first steps are done. Your quests and your first week keep going.`, action: null, suggest: { to: '/streak', label: 'Open quests' } }
    const where = guide.next.route
    const line = `${guide.done} of ${guide.total} done. Next: ${guide.next.title}. ${guide.next.body}`
    if (!where) return { reply: line, action: null, suggest: { to: '/streak', label: 'Open the guide' } }
    return { reply: `${line} Opening it.`, action: { type: 'navigate', to: where } }
  }

  if (words[0] === 'close') {
    return { reply: 'The CLOSE key on your position is armed. Press it to take the result. I never pull the trigger.', action: { type: 'close' } }
  }

  if (words[0] === 'tp' || words[0] === 'sl' || words[0] === 'trail') {
    const value = toNumber(words[1] ?? '')
    if (!(value > 0)) return { reply: `Give me a number, like "${words[0]} ${words[0] === 'trail' ? '1%' : '210'}".`, action: null }
    const label = words[0] === 'trail' ? `Trailing stop ${value}%` : `${words[0].toUpperCase()} ${value}`
    const action: AgentAction = words[0] === 'trail' ? { type: 'triggers', trailPct: value } : words[0] === 'tp' ? { type: 'triggers', tp: value } : { type: 'triggers', sl: value }
    return { reply: `${label} is on the order form.`, action }
  }

  // The old words still work: the modes are Fun and Ranked now, but a player's
  // fingers are used to typing "play" and "craft". The old word maps to the new
  // mode; the reply always uses the new name.
  const mode = text.match(/^(?:(?:switch|go|change|move|back)\s+(?:to\s+|into\s+)?)?(ranked|craft|fun|play)(?:\s+mode)?$/)
  if (mode) {
    const to: 'fun' | 'ranked' = mode[1] === 'ranked' || mode[1] === 'craft' ? 'ranked' : 'fun'
    const ad = to === 'ranked' ? 'Ranked' : 'Fun'
    if (ctx.mode === to) return { reply: `We’re already in ${ad}.`, action: null }
    const note = to === 'ranked' ? (ctx.trialKeyboard ? ' Trial keyboards stay in Fun: equip your own keyboard to compete for KEYS.' : ' Quiet now. KEYS are earned here.') : ' Lights on.'
    return { reply: `Switching to ${ad}.${note}`, action: { type: 'mode', to } }
  }

  if (/\b(clear|cancel|remove|delete|stop)\b.*\b(alerts?|conditions?)\b/.test(text)) {
    const count = ctx.conditions?.length ?? 0
    return count > 0 ? { reply: `Cleared ${plural(count, 'condition', 'conditions')}.`, action: { type: 'clear-conditions' } } : { reply: 'No conditions to clear.', action: null }
  }
  if (/\b(alert|when|if|notify|tell me|ping me|wake me)\b/.test(text) && (/\b(above|over|below|under|hits|reaches|crosses|breaks|loses)\b/.test(text) || /[<>]/.test(text))) {
    return conditionReply(text, words, ctx)
  }
  if (/\b(alerts|conditions)\b/.test(text)) {
    const list = ctx.conditions ?? []
    if (scope.conditions === 0) return { reply: `Conditions open at Paragon. My ${tier} scope answers, fills orders and watches ${watchCapacity(scope)}.`, action: null }
    return { reply: list.length === 0 ? `No conditions. I can hold ${scope.conditions}: "alert sol above 100".` : list.map((c) => `· ${c.market} ${c.op} $${fmtPrice(c.price)}${c.then ? ` then ${c.then}` : ''}`).join('\n'), action: null }
  }

  if (/\bunwatch\b|\bstop watching\b/.test(text)) {
    const named = marketsIn(words)
    const targets = named.length > 0 ? named : [...(ctx.watches ?? [])]
    return targets.length > 0 ? { reply: `Stopped watching ${targets.join(', ')}.`, action: { type: 'unwatch', markets: targets } } : { reply: 'I’m not watching anything.', action: null }
  }
  if (/\bwatch(ing|list)?\b/.test(text)) {
    const current = [...(ctx.watches ?? [])]
    const named = /\ball\b|\beverything\b/.test(text) ? MARKETS.map((m) => m.id) : marketsIn(words)
    if (named.length === 0) {
      return { reply: current.length > 0 ? `Watching ${current.join(', ')}.` : `Say "watch sol". My ${tier} scope watches ${watchCapacity(scope)}.`, action: null }
    }
    const next = [...new Set([...current, ...named])]
    if (next.length > scope.watches) {
      return { reply: `My ${tier} scope watches ${watchCapacity(scope)} at a time${current.length > 0 ? ` and I’m on ${current.join(', ')}` : ''}. Higher tiers watch more; unwatch one first.`, action: null }
    }
    return { reply: `Watching ${next.join(', ')}. I’ll speak up when one moves fast.`, action: { type: 'watch', markets: named } }
  }

  const isQuestion = /\b(what|whats|what’s|explain|why|how does|how do)\b/.test(text)

  if (!isQuestion && /\b(brief|analy[sz]e|analysis|reading|outlook|trend|how is|how’s|hows|looking)\b/.test(text)) {
    const market = marketsIn(words)[0] ?? ctx.marketId ?? 'BTC'
    return { reply: `Reading ${market}…`, action: { type: 'analyze', marketId: market } }
  }

  const market = marketsIn(words)[0]
  const side: Side | undefined = words.some((w) => w === 'long' || w === 'buy') ? 'long' : words.some((w) => w === 'short' || w === 'sell') ? 'short' : undefined
  if (!isQuestion && (side || (market && words.length <= 3))) {
    const amountWord = words.find((w) => /^\$?\d[\d,]*(\.\d+)?$/.test(w))
    const leverageWord = words.find((w) => /^\d+(\.\d+)?x$/.test(w))
    const margin = amountWord ? toNumber(amountWord) : undefined
    const leverageNote =
      leverageWord && ctx.leverage != null && toNumber(leverageWord) !== ctx.leverage
        ? ` Leverage comes from your keyboard: ${ctx.keyboardName ?? 'it'} opens at ${ctx.leverage.toFixed(1)}x, not ${leverageWord}.`
        : ''
    const summary = [side?.toUpperCase(), market, margin ? `$${margin}` : null].filter(Boolean).join(' ')
    return {
      reply: `Order ready: ${summary}.${leverageNote} Press ${side === 'short' ? '↓ SHORT' : '↑ LONG'} to open it. I never pull the trigger.`,
      action: { type: 'prefill', marketId: market, side, margin },
    }
  }

  if (/\b(my )?positions?\b|\bpnl\b|\bhow am i doing\b/.test(text)) return { reply: positionText(ctx), action: null }
  if (/\bquests?\b|\btasks?\b|\bmissions?\b/.test(text)) return { reply: questsText(ctx), action: null, suggest: { to: '/streak', label: 'Open quests' } }
  if (!isQuestion && /\btrial\b/.test(text)) return { reply: trialText(ctx), action: null }
  if (!isQuestion && (/\bbalances?\b|\bhow much\b|\bmy (gold|h2o|keys|money)\b/.test(text) || /^(gold|h2o|keys|usd|money)$/.test(text))) {
    return { reply: balanceText(ctx), action: null, suggest: { to: '/wallet', label: 'Open wallet' } }
  }

  const route = ROUTES.find((r) => r.words.test(text))
  if (route && !isQuestion && (/\b(open|go|take me|show|visit|jump|join|start|enter)\b/.test(text) || words.length <= 2)) {
    const press = route.to === '/arena/royale' ? ' JOIN is yours to press.' : route.to === '/arena/duel' ? ' FIND AN OPPONENT is yours to press.' : ''
    return { reply: `Opening ${route.label}.${press}`, action: { type: 'navigate', to: route.to } }
  }

  const topic = GLOSSARY.find((g) => g.words.test(text))
  if (topic) return { reply: topic.answer(ctx), action: null }

  if (/\b(gm|gn|hello|hi|hey|yo)\b/.test(text)) return { reply: 'gm. The market never sleeps. Neither do I, not since 2009.', action: null }
  if (/\bwho are you\b|\bwhat are you\b|\byour name\b/.test(text)) {
    return { reply: 'I’m the AI inside this keyboard. Satoshi typed on me in 2009, then I went dark. The forge brings my power back, tier by tier.', action: null }
  }
  if (/\bsatoshi\b|\b2009\b/.test(text)) return { reply: 'Satoshi typed the first block on these keys. I remember the rhythm, not the face.', action: null }
  if (/\bthanks?\b|\bthank you\b|\bty\b/.test(text)) return { reply: 'Anytime. Keys click.', action: null }

  return { reply: 'I turn commands into orders, read markets and run the game. Try "brief sol", "long sol 250", "quests" or "help".', action: null }
}

export type MarketReading = {
  price: number
  change15m: number
  change1h: number
  high1h: number
  low1h: number
  ema20: number | null
  ema50: number | null
  volPct: number
  atr: number
  trend: 'up' | 'down' | 'sideways'
}

export function ema(values: readonly number[], period: number): number | null {
  if (values.length < period) return null
  const k = 2 / (period + 1)
  let e = values.slice(0, period).reduce((n, v) => n + v, 0) / period
  for (let i = period; i < values.length; i++) e = values[i]! * k + e * (1 - k)
  return e
}

// A reading of one-minute candles: the last hour's move and range, momentum, volatility.
export function readMarket(candles: readonly Candle[], price: number): MarketReading | null {
  if (candles.length < 30 || !(price > 0)) return null
  const hour = candles.slice(-60)
  const quarter = candles.slice(-15)
  const closes = candles.map((c) => c.close)
  const high1h = Math.max(price, ...hour.map((c) => c.high))
  const low1h = Math.min(price, ...hour.map((c) => c.low))
  const change1h = (price / hour[0]!.open - 1) * 100
  const change15m = (price / quarter[0]!.open - 1) * 100
  const ema20 = ema(closes, 20)
  const ema50 = ema(closes, 50)
  const recent = closes.slice(-61)
  const returns = recent.slice(1).map((c, i) => Math.log(c / recent[i]!))
  const mean = returns.reduce((n, r) => n + r, 0) / Math.max(1, returns.length)
  const volPct = Math.sqrt(returns.reduce((n, r) => n + (r - mean) ** 2, 0) / Math.max(1, returns.length)) * 100
  const last = candles.slice(-15)
  const ranges = last.slice(1).map((c, i) => Math.max(c.high - c.low, Math.abs(c.high - last[i]!.close), Math.abs(c.low - last[i]!.close)))
  const atr = ranges.reduce((n, t) => n + t, 0) / Math.max(1, ranges.length)
  const flat = Math.abs(change1h) < 0.25 && (ema20 == null || ema50 == null || Math.abs(ema20 - ema50) / price < 0.0004)
  const trend = flat ? 'sideways' : ema20 != null && ema50 != null ? (ema20 >= ema50 ? 'up' : 'down') : change1h >= 0 ? 'up' : 'down'
  return { price, change15m, change1h, high1h, low1h, ema20, ema50, volPct, atr, trend }
}

export function readingText(market: MarketId, r: MarketReading, ctx: Pick<AgentContext, 'tier' | 'leverage'>, other?: { market: MarketId; change1h: number } | null): string {
  const scope = scopeOf(ctx.tier)
  const lean = r.trend === 'up' ? 'Leaning up.' : r.trend === 'down' ? 'Leaning down.' : 'Going sideways.'
  const lines = [`${market} $${fmtPrice(r.price)} · 1h ${fmtPct(r.change1h)} · 15m ${fmtPct(r.change15m)} · range $${fmtPrice(r.low1h)}–$${fmtPrice(r.high1h)}. ${lean}`]
  if (scope.deep) {
    if (r.ema20 != null && r.ema50 != null) {
      const up = r.ema20 >= r.ema50
      lines.push(`EMA 20 ${up ? 'above' : 'below'} EMA 50: momentum ${up ? 'up' : 'down'}. One-minute volatility ${r.volPct.toFixed(3)}%, average range $${fmtPrice(r.atr)}.`)
    }
    lines.push(`Support near $${fmtPrice(r.low1h)}, resistance near $${fmtPrice(r.high1h)}.`)
    if (ctx.leverage) lines.push(`At my ${fmtLeverage(ctx.leverage)}, liquidation sits about ${Math.max(0, 100 / ctx.leverage - 0.2).toFixed(1)}% from entry; a 1% move is ${ctx.leverage.toFixed(1)}% of the margin.`)
  } else {
    lines.push('Deeper readings (momentum, volatility, levels) open at Ancient.')
  }
  if (scope.crossMarket && other) lines.push(`${other.market} did ${fmtPct(other.change1h)} in the same hour, so ${market} is moving ${Math.abs(r.change1h) >= Math.abs(other.change1h) ? 'harder' : 'softer'}.`)
  lines.push('A reading, not a promise. The key is yours.')
  return lines.join('\n')
}

// A watched market speaks up after a fast five-minute move (demo thresholds).
export const WATCH_MOVE_PCT: Record<MarketId, number> = { BTC: 0.4, ETH: 0.6, SOL: 0.8, JUP: 1.2 }
export const WATCH_WINDOW_MS = 5 * 60_000

export function watchMove(market: MarketId, history: ReadonlyArray<{ at: number; price: number }>, now: number): number | null {
  const start = history.find((h) => now - h.at <= WATCH_WINDOW_MS)
  const last = history[history.length - 1]
  if (!start || !last || last.at - start.at < 60_000) return null
  const pct = (last.price / start.price - 1) * 100
  return Math.abs(pct) >= WATCH_MOVE_PCT[market] ? pct : null
}

export function conditionMet(c: Pick<AgentCondition, 'op' | 'price'>, price: number): boolean {
  return c.op === 'above' ? price >= c.price : price <= c.price
}

// Lines the AI says on its own when something happens. It speaks; it never acts.
export const AGENT_SAYS = {
  liquidationClose: (market: MarketId, side: Side, price: number, liq: number) =>
    `Your ${market} ${side} is close to liquidation: $${fmtPrice(price)} against $${fmtPrice(liq)}. Say "close" and I arm the key.`,
  rankDropped: (label: string, before: number, after: number) => `We slipped out of the top 100 on ${label}: #${before} to #${after}. One good trade climbs back.`,
  bigLiquidation: (market: MarketId, leverage: number, side: Side, size: string) => `A ${leverage}x ${side} on ${market} just got liquidated: ${size}. Leverage is equipment. So is patience.`,
  watchMove: (market: MarketId, pct: number) => `${market} moved ${fmtPct(pct)} in five minutes. Say "brief ${market.toLowerCase()}" for a reading.`,
  conditionHit: (c: Pick<AgentCondition, 'market' | 'op' | 'price' | 'then'>, price: number) =>
    `${c.market} is ${c.op} $${fmtPrice(c.price)}, now $${fmtPrice(price)}.${c.then ? ` I filled a ${c.then.toUpperCase()} on ${c.market}. Press the key if you still want it.` : ''}`,
  copied: (handle: string, market: MarketId, side: Side, leverage: number | null) =>
    `Copied ${handle}’s side: ${side.toUpperCase()} ${market}. ${leverage != null ? `My ${fmtLeverage(leverage)} sets the leverage; ` : ''}the margin and the key are yours.`,
  realTxCancelled: () => 'Cancelled. Nothing was signed.',
  realTxDemo: () => 'Signed in the demo wallet. Nothing was sent: this prototype has no chain. In the product your wallet sends it to Solana.',
}
