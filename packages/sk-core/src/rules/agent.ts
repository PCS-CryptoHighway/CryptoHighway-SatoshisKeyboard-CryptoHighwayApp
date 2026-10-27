import type { TFunction } from 'i18next'
import { DEMO } from '../config/demo-params'
import { MARKETS, type MarketId } from '../config/markets'
import { fmtAmount, fmtClock, fmtKeys, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd, type MoneyLang } from '../core/format'
import i18next from 'i18next'
import { msg, renderMsg, type Msg } from '../content/msg'
import type { Candle } from './candles'
import { fmtLeverage, tierName, type Tier } from './keyboard'
import type { Side } from './perps'

// The shared i18next instance (a peer dependency): the client initialises it with the `agent` catalog.
const t: TFunction = i18next.t.bind(i18next)

// The keyboard's AI. In the product a small open model runs in the player's browser; in this prototype a
// scripted parser stands in for it. It turns commands into filled order forms, answers questions, reads the
// market and runs the game. It never opens or closes a position: the player always presses the key.

// What the AI says is made here as messages (`agent:` keys) and turned into words where it is shown, so a
// language switch reaches lines already in the feed. A line may carry other messages in its params, and a
// list of lines is joined with a newline. `agentText(t, x)` renders the whole tree.
export type AgentText = Msg | readonly AgentText[]

const isText = (v: unknown): v is AgentText =>
  Array.isArray(v) || (typeof v === 'object' && v != null && typeof (v as { key?: unknown }).key === 'string')

export function agentText(tr: TFunction, x: AgentText): string {
  if (typeof x === 'string') return x
  if (Array.isArray(x)) return (x as readonly AgentText[]).map((line) => agentText(tr, line)).join('\n')
  const m = x as Exclude<Msg, string>
  if (!m.params) return renderMsg(tr, m)
  const params = Object.fromEntries(Object.entries(m.params).map(([k, v]) => [k, isText(v) ? agentText(tr, v) : v]))
  return renderMsg(tr, { key: m.key, params })
}

const say = (key: string, params?: Record<string, unknown>): Msg => msg(`agent:${key}`, params)
const sideWord = (side: Side): Msg => say(`side.${side}`)
const opWord = (op: 'above' | 'below'): Msg => say(`op.${op}`)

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

// `reply` and `suggest.label` are the words in the current language (what the tests read); `text` and
// `suggest.labelMsg` are the same as messages, for a feed that re-renders on a language switch.
export type AgentReply = { reply: string; text: AgentText; action: AgentAction | null; suggest?: { to: AgentRoute; label: string; labelMsg: Msg } }

type Said = { reply: AgentText; action: AgentAction | null; suggest?: { to: AgentRoute; label: Msg } }

export type AgentContext = {
  // The interface language: money in replies is written the way the reply is read (KARAR 52, no default).
  lang: MoneyLang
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

const ROUTES: ReadonlyArray<{ to: AgentRoute; label: Msg; words: RegExp }> = [
  { to: '/arena/royale', label: say('route.royale'), words: /\broyale\b/ },
  { to: '/arena/duel', label: say('route.duel'), words: /\bduels?\b|\barena\b|\bpvp\b/ },
  { to: '/merge-fall', label: say('route.mergeFall'), words: /\bmerge ?fall\b/ },
  { to: '/lfk', label: say('route.lfk'), words: /\blfk\b|\blfa\b|\blaser focus\b/ },
  { to: '/launch', label: say('route.launch'), words: /\blaunch(pad)?\b/ },
  { to: '/manipulation', label: say('route.manipulation'), words: /\bmanipulation\b/ },
  { to: '/events', label: say('route.events'), words: /\bevent markets?\b|\bevents\b/ },
  { to: '/arcade', label: say('route.arcade'), words: /\barcade\b/ },
  { to: '/forge', label: say('route.forge'), words: /\b(?:re)?forge\b|\banvil\b/ },
  { to: '/packs', label: say('route.packs'), words: /\bpacks?\b|\bcrates?\b/ },
  { to: '/inventory', label: say('route.inventory'), words: /\binventory\b|\bitems\b/ },
  { to: '/leaderboards', label: say('route.leaderboards'), words: /\bleaderboards?\b|\bboards?\b|\branks?\b/ },
  { to: '/legend', label: say('route.legend'), words: /\blegend\b|\bkeeper\b|\bthrone\b/ },
  { to: '/council', label: say('route.council'), words: /\bcouncil\b/ },
  { to: '/vote', label: say('route.vote'), words: /\bvote\b|\bvoting\b/ },
  { to: '/hall', label: say('route.hall'), words: /\bhall\b|\bchampions\b/ },
  { to: '/streak', label: say('route.streak'), words: /\bstreak\b/ },
  { to: '/invite', label: say('route.invite'), words: /\binvites?\b|\bgifts?\b/ },
  { to: '/wallet', label: say('route.wallet'), words: /\bwallet\b/ },
  { to: '/profile', label: say('route.profile'), words: /\bprofile\b/ },
  { to: '/transparency', label: say('route.transparency'), words: /\btransparency\b|\btreasury\b/ },
  { to: '/terminal', label: say('route.terminal'), words: /\bterminal\b/ },
]

const GLOSSARY: ReadonlyArray<{ words: RegExp; answer: (ctx: AgentContext) => AgentText }> = [
  { words: /\bh2o\b|\bwater\b/, answer: () => say('glossary.h2o') },
  { words: /\bkeys?\b/, answer: () => say('glossary.keys') },
  { words: /\bgold\b/, answer: () => say('glossary.gold') },
  { words: /\bleverage\b/, answer: (c) => say('glossary.leverage', { now: c.leverage != null ? say('glossary.leverageNow', { lev: c.leverage.toFixed(1) }) : '' }) },
  { words: /\bbatter(y|ies)\b/, answer: () => say('glossary.battery') },
  { words: /\bliquidat/, answer: () => say('glossary.liquidation') },
  { words: /\b(?:re)?forge\b|\bscrolls?\b|\bmaster\b/, answer: () => say('glossary.forge') },
  { words: /\bpacks?\b/, answer: () => say('glossary.packs') },
  { words: /\bcutoff\b/, answer: () => say('glossary.cutoff', { hour: String(DEMO.cutoffUtcHour).padStart(2, '0') }) },
  { words: /\bcraft\b|\branked\b/, answer: () => say('glossary.craft') },
  { words: /\bplay\b|\bfun\b/, answer: () => say('glossary.play') },
  { words: /\broyale\b/, answer: () => say('glossary.royale') },
  { words: /\bduels?\b|\belo\b/, answer: () => say('glossary.duel') },
  { words: /\barcade\b/, answer: () => say('glossary.arcade', { gold: DEMO.arcade.entryGold }) },
  { words: /\blfa\b|\blaser\b/, answer: () => say('glossary.lfa') },
  { words: /\bmerge ?fall\b/, answer: () => say('glossary.mergeFall') },
  { words: /\bmanipulation\b|\blaunch\b/, answer: () => say('glossary.manipulation') },
  { words: /\bkeeper\b|\bthrone\b|\bsatoshi’?s keyboard\b/, answer: () => say('glossary.keeper') },
  { words: /\bperps\b|\bflow\b/, answer: () => say('glossary.perps') },
  { words: /\bchat\b/, answer: () => say('glossary.chat') },
  { words: /\bnotifications?\b/, answer: () => say('glossary.notifications') },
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

const plural = (n: number, one: string, many: string): Msg => say(`count.${n === 1 ? one : many}`, { n })

function watchCapacity(scope: AgentScope): Msg {
  return scope.watches >= MARKETS.length ? say('count.everyMarket') : plural(scope.watches, 'market', 'markets')
}

function helpText(ctx: AgentContext): AgentText {
  const scope = scopeOf(ctx.tier)
  const tier = tierName(ctx.tier ?? 'standard')
  return [
    say('help.intro'),
    say('help.orders'),
    say('help.game'),
    say('help.market', { tier, capacity: watchCapacity(scope) }),
    scope.conditions > 0 ? say('help.conditions', { held: plural(scope.conditions, 'condition', 'conditions') }) : say('help.conditionsLocked'),
    say('help.realMoney'),
  ]
}

function balanceText(ctx: AgentContext): AgentText {
  const b = ctx.balances
  if (!b) return say('balance.noWallet')
  const lev = ctx.leverage ?? 1
  const batteries = Math.floor((b.gold + 1e-9) / lev)
  return say('balance.line', {
    usd: fmtUsd(b.usd, ctx.lang),
    gold: fmtAmount(b.gold, ctx.lang, 1),
    h2o: fmtAmount(b.h2o, ctx.lang, 1),
    keys: fmtKeys(b.key, ctx.lang),
    batteries: plural(batteries, 'playBattery', 'playBatteries'),
    lev: fmtLeverage(lev, ctx.lang),
  })
}

function positionText(ctx: AgentContext): AgentText {
  const positions = ctx.positions ?? []
  if (positions.length === 0) return say('position.none')
  return positions.map((p) => {
    const away = (Math.abs(p.price - p.liqPrice) / p.price) * 100
    return say('position.line', {
      side: p.side.toUpperCase(),
      market: p.marketId,
      lev: fmtLeverage(p.leverage, ctx.lang),
      pnl: fmtSignedUsd(p.pnlNet, ctx.lang),
      pct: fmtPct(p.pnlPct, ctx.lang),
      liq: fmtPrice(p.liqPrice, ctx.lang),
      away: away.toFixed(2),
      tight: away < 1.5 ? say('position.tight') : '',
    })
  })
}

function questsText(ctx: AgentContext): AgentText {
  const quests = ctx.quests ?? []
  if (quests.length === 0) return say('quests.noWallet')
  return [
    say('quests.header'),
    ...quests.map((q) =>
      say('quests.line', {
        title: q.title,
        state: q.claimed ? say('quests.claimed') : q.value >= q.goal ? say('quests.claimable') : `${Math.min(q.value, q.goal)}/${q.goal}`,
        gold: q.gold,
      }),
    ),
  ]
}

function trialText(ctx: AgentContext): AgentText {
  if (!ctx.trial) return say('trial.none')
  return say('trial.running', { tier: tierName(ctx.trial.tier), left: fmtClock(ctx.trial.leftMs) })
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

// Lines built without a context (a reading, a line the AI says on its own, a transaction's description) write their
// numbers in the interface language at the moment they are built — the same rule as currentLang() on a screen.
const uiLang = (): MoneyLang => ((i18next.language ?? '').toLowerCase().startsWith('tr') ? 'tr' : 'en')

export function describeTx(tx: RealTxRequest): Msg {
  return say(tx.amountIn === 'to' ? 'tx.buy' : 'tx.swap', { amount: fmtAmount(tx.amount, uiLang(), 4), from: tx.from, to: tx.to })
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

function conditionReply(text: string, words: readonly string[], ctx: AgentContext): Said {
  const scope = scopeOf(ctx.tier)
  const tier = tierName(ctx.tier ?? 'standard')
  if (scope.conditions === 0) return { reply: say('cond.locked', { tier, capacity: watchCapacity(scope) }), action: null }
  const market = marketsIn(words)[0] ?? ctx.marketId
  const price = words.map(parsePrice).find((n) => n > 0)
  if (!market || price == null) return { reply: say('cond.needMarket'), action: null }
  if ((ctx.conditions?.length ?? 0) >= scope.conditions) {
    return { reply: say('cond.full', { tier, held: plural(scope.conditions, 'condition', 'conditions') }), action: null }
  }
  const current = ctx.prices?.[market]
  const op: 'above' | 'below' = /\b(above|over|breaks)\b|>/.test(text) ? 'above' : /\b(below|under|loses)\b|</.test(text) ? 'below' : current != null && price < current ? 'below' : 'above'
  const then: Side | null = /\bthen\s+(long|buy)\b|\bprefill\s+(a\s+)?long\b/.test(text) ? 'long' : /\bthen\s+(short|sell)\b|\bprefill\s+(a\s+)?short\b/.test(text) ? 'short' : null
  const already = current != null && (op === 'above' ? current >= price : current <= price)
  const now = current != null ? say('cond.now', { price: fmtPrice(current, ctx.lang) }) : ''
  const after = then ? say('cond.afterFill', { side: then.toUpperCase() }) : say('cond.afterTell')
  return {
    reply: say('cond.waiting', { market, op: opWord(op), price: fmtPrice(price, ctx.lang), now, after, already: already ? say('cond.already') : '' }),
    action: { type: 'condition', condition: { market, op, price, then } },
  }
}

export function parseCommand(input: string, ctx: AgentContext): AgentReply {
  const out = understand(input, ctx)
  return {
    reply: agentText(t, out.reply),
    text: out.reply,
    action: out.action,
    ...(out.suggest ? { suggest: { to: out.suggest.to, label: renderMsg(t, out.suggest.label), labelMsg: out.suggest.label } } : {}),
  }
}

function understand(input: string, ctx: AgentContext): Said {
  const text = input
    .toLowerCase()
    .replace(/[?!.,;:]+(?=\s|$)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const words = text.split(' ').filter(Boolean)
  const scope = scopeOf(ctx.tier)
  const tier = tierName(ctx.tier ?? 'standard')
  if (words.length === 0) return { reply: say('reply.empty'), action: null }

  if (text === 'help' || text === '?' || /\bwhat can you do\b|\bcommands\b/.test(text)) return { reply: helpText(ctx), action: null }

  if (/\bfor me\b|\bauto ?trade\b|\bautopilot\b|\bby yourself\b|\bon your own\b/.test(text)) {
    return { reply: say('reply.neverTrade'), action: null }
  }

  const tradeVerb = /\b(buy|sell|swap)\b/.test(text)
  if (tradeVerb && /\bjupiter\b|\bon-?chain\b|\bmy wallet\b|\breal\b/.test(text)) {
    const tx = parseRealTx(text)
    if (!tx) return { reply: say('realTx.how'), action: null }
    return { reply: say('realTx.prepared', { tx: describeTx(tx) }), action: { type: 'realtx', tx } }
  }
  if (tradeVerb && /\b(h2o|keys|usdc)\b/.test(text)) {
    return { reply: say('realTx.gameOrReal'), action: null }
  }

  if (/\bguide\b|\bwhat next\b|\bwhat should i do\b|\bfirst steps?\b|\bnext step\b/.test(text)) {
    const guide = ctx.guide
    if (!guide || guide.total === 0) return { reply: say('guide.none'), action: null }
    if (!guide.next) return { reply: say('guide.allDone', { total: guide.total }), action: null, suggest: { to: '/streak', label: say('suggest.openQuests') } }
    const where = guide.next.route
    const line = say('guide.line', { done: guide.done, total: guide.total, title: guide.next.title, body: guide.next.body })
    if (!where) return { reply: line, action: null, suggest: { to: '/streak', label: say('suggest.openGuide') } }
    return { reply: say('guide.opening', { line }), action: { type: 'navigate', to: where } }
  }

  if (words[0] === 'close') {
    return { reply: say('reply.closeArmed'), action: { type: 'close' } }
  }

  if (words[0] === 'tp' || words[0] === 'sl' || words[0] === 'trail') {
    const value = toNumber(words[1] ?? '')
    if (!(value > 0)) return { reply: say('reply.needNumber', { example: `${words[0]} ${words[0] === 'trail' ? '1%' : '210'}` }), action: null }
    const label = words[0] === 'trail' ? say('reply.trailingStop', { value }) : `${words[0].toUpperCase()} ${value}`
    const action: AgentAction = words[0] === 'trail' ? { type: 'triggers', trailPct: value } : words[0] === 'tp' ? { type: 'triggers', tp: value } : { type: 'triggers', sl: value }
    return { reply: say('reply.onForm', { label }), action }
  }

  // The old words still work: the modes are Fun and Ranked now, but a player's
  // fingers are used to typing "play" and "craft". The old word maps to the new
  // mode; the reply always uses the new name.
  const mode = text.match(/^(?:(?:switch|go|change|move|back)\s+(?:to\s+|into\s+)?)?(ranked|craft|fun|play)(?:\s+mode)?$/)
  if (mode) {
    const to: 'fun' | 'ranked' = mode[1] === 'ranked' || mode[1] === 'craft' ? 'ranked' : 'fun'
    const ad = say(`mode.${to}`)
    if (ctx.mode === to) return { reply: say('mode.already', { mode: ad }), action: null }
    const note = say(to === 'ranked' ? (ctx.trialKeyboard ? 'mode.noteTrial' : 'mode.noteRanked') : 'mode.noteFun')
    return { reply: say('mode.switching', { mode: ad, note }), action: { type: 'mode', to } }
  }

  if (/\b(clear|cancel|remove|delete|stop)\b.*\b(alerts?|conditions?)\b/.test(text)) {
    const count = ctx.conditions?.length ?? 0
    return count > 0 ? { reply: say('cond.cleared', { held: plural(count, 'condition', 'conditions') }), action: { type: 'clear-conditions' } } : { reply: say('cond.noneToClear'), action: null }
  }
  if (/\b(alert|when|if|notify|tell me|ping me|wake me)\b/.test(text) && (/\b(above|over|below|under|hits|reaches|crosses|breaks|loses)\b/.test(text) || /[<>]/.test(text))) {
    return conditionReply(text, words, ctx)
  }
  if (/\b(alerts|conditions)\b/.test(text)) {
    const list = ctx.conditions ?? []
    if (scope.conditions === 0) return { reply: say('cond.locked', { tier, capacity: watchCapacity(scope) }), action: null }
    return {
      reply:
        list.length === 0
          ? say('cond.listEmpty', { max: scope.conditions })
          : list.map((c) => say('cond.listLine', { market: c.market, op: opWord(c.op), price: fmtPrice(c.price, ctx.lang), then: c.then ? say('cond.listThen', { side: sideWord(c.then) }) : '' })),
      action: null,
    }
  }

  if (/\bunwatch\b|\bstop watching\b/.test(text)) {
    const named = marketsIn(words)
    const targets = named.length > 0 ? named : [...(ctx.watches ?? [])]
    return targets.length > 0 ? { reply: say('watch.stopped', { markets: targets.join(', ') }), action: { type: 'unwatch', markets: targets } } : { reply: say('watch.none'), action: null }
  }
  if (/\bwatch(ing|list)?\b/.test(text)) {
    const current = [...(ctx.watches ?? [])]
    const named = /\ball\b|\beverything\b/.test(text) ? MARKETS.map((m) => m.id) : marketsIn(words)
    if (named.length === 0) {
      return { reply: current.length > 0 ? say('watch.current', { markets: current.join(', ') }) : say('watch.hint', { tier, capacity: watchCapacity(scope) }), action: null }
    }
    const next = [...new Set([...current, ...named])]
    if (next.length > scope.watches) {
      return { reply: say('watch.full', { tier, capacity: watchCapacity(scope), on: current.length > 0 ? say('watch.on', { markets: current.join(', ') }) : '' }), action: null }
    }
    return { reply: say('watch.started', { markets: next.join(', ') }), action: { type: 'watch', markets: named } }
  }

  const isQuestion = /\b(what|whats|what’s|explain|why|how does|how do)\b/.test(text)

  if (!isQuestion && /\b(brief|analy[sz]e|analysis|reading|outlook|trend|how is|how’s|hows|looking)\b/.test(text)) {
    const market = marketsIn(words)[0] ?? ctx.marketId ?? 'BTC'
    return { reply: say('reading.start', { market }), action: { type: 'analyze', marketId: market } }
  }

  const market = marketsIn(words)[0]
  const side: Side | undefined = words.some((w) => w === 'long' || w === 'buy') ? 'long' : words.some((w) => w === 'short' || w === 'sell') ? 'short' : undefined
  if (!isQuestion && (side || (market && words.length <= 3))) {
    const amountWord = words.find((w) => /^\$?\d[\d,]*(\.\d+)?$/.test(w))
    const leverageWord = words.find((w) => /^\d+(\.\d+)?x$/.test(w))
    const margin = amountWord ? toNumber(amountWord) : undefined
    const leverageNote =
      leverageWord && ctx.leverage != null && toNumber(leverageWord) !== ctx.leverage
        ? say('order.leverageNote', { name: ctx.keyboardName ?? say('order.it'), lev: ctx.leverage.toFixed(1), asked: leverageWord })
        : ''
    const summary = [side?.toUpperCase(), market, margin ? `$${margin}` : null].filter(Boolean).join(' ')
    return {
      reply: say('order.ready', { summary, note: leverageNote, key: side === 'short' ? '↓ SHORT' : '↑ LONG' }),
      action: { type: 'prefill', marketId: market, side, margin },
    }
  }

  if (/\b(my )?positions?\b|\bpnl\b|\bhow am i doing\b/.test(text)) return { reply: positionText(ctx), action: null }
  if (/\bquests?\b|\btasks?\b|\bmissions?\b/.test(text)) return { reply: questsText(ctx), action: null, suggest: { to: '/streak', label: say('suggest.openQuests') } }
  if (!isQuestion && /\btrial\b/.test(text)) return { reply: trialText(ctx), action: null }
  if (!isQuestion && (/\bbalances?\b|\bhow much\b|\bmy (gold|h2o|keys|money)\b/.test(text) || /^(gold|h2o|keys|usd|money)$/.test(text))) {
    return { reply: balanceText(ctx), action: null, suggest: { to: '/wallet', label: say('suggest.openWallet') } }
  }

  const route = ROUTES.find((r) => r.words.test(text))
  if (route && !isQuestion && (/\b(open|go|take me|show|visit|jump|join|start|enter)\b/.test(text) || words.length <= 2)) {
    const press = route.to === '/arena/royale' ? say('route.pressJoin') : route.to === '/arena/duel' ? say('route.pressFind') : ''
    return { reply: say('route.opening', { label: route.label, press }), action: { type: 'navigate', to: route.to } }
  }

  const topic = GLOSSARY.find((g) => g.words.test(text))
  if (topic) return { reply: topic.answer(ctx), action: null }

  if (/\b(gm|gn|hello|hi|hey|yo)\b/.test(text)) return { reply: say('talk.gm'), action: null }
  if (/\bwho are you\b|\bwhat are you\b|\byour name\b/.test(text)) {
    return { reply: say('talk.who'), action: null }
  }
  if (/\bsatoshi\b|\b2009\b/.test(text)) return { reply: say('talk.satoshi'), action: null }
  if (/\bthanks?\b|\bthank you\b|\bty\b/.test(text)) return { reply: say('talk.thanks'), action: null }

  return { reply: say('talk.fallback'), action: null }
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

// The reading as words in the current language (what the tests read); `readingMsg` is the same as a message.
export function readingText(market: MarketId, r: MarketReading, ctx: Pick<AgentContext, 'tier' | 'leverage'>, other?: { market: MarketId; change1h: number } | null): string {
  return agentText(t, readingMsg(market, r, ctx, other))
}

export function readingMsg(market: MarketId, r: MarketReading, ctx: Pick<AgentContext, 'tier' | 'leverage'>, other?: { market: MarketId; change1h: number } | null): AgentText {
  const scope = scopeOf(ctx.tier)
  const lean = say(`reading.lean.${r.trend}`)
  const lines: AgentText[] = [
    say('reading.head', { market, price: fmtPrice(r.price, uiLang()), h1: fmtPct(r.change1h, uiLang()), m15: fmtPct(r.change15m, uiLang()), low: fmtPrice(r.low1h, uiLang()), high: fmtPrice(r.high1h, uiLang()), lean }),
  ]
  if (scope.deep) {
    if (r.ema20 != null && r.ema50 != null) {
      const up = r.ema20 >= r.ema50
      lines.push(say(up ? 'reading.emaUp' : 'reading.emaDown', { vol: r.volPct.toFixed(3), atr: fmtPrice(r.atr, uiLang()) }))
    }
    lines.push(say('reading.levels', { low: fmtPrice(r.low1h, uiLang()), high: fmtPrice(r.high1h, uiLang()) }))
    if (ctx.leverage) lines.push(say('reading.leverage', { lev: fmtLeverage(ctx.leverage, uiLang()), liq: Math.max(0, 100 / ctx.leverage - 0.2).toFixed(1), move: ctx.leverage.toFixed(1) }))
  } else {
    lines.push(say('reading.locked'))
  }
  if (scope.crossMarket && other) {
    lines.push(say(Math.abs(r.change1h) >= Math.abs(other.change1h) ? 'reading.crossHarder' : 'reading.crossSofter', { other: other.market, pct: fmtPct(other.change1h, uiLang()), market }))
  }
  lines.push(say('reading.footer'))
  return lines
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
  liquidationClose: (market: MarketId, side: Side, price: number, liq: number): AgentText =>
    say('says.liquidationClose', { market, side: sideWord(side), price: fmtPrice(price, uiLang()), liq: fmtPrice(liq, uiLang()) }),
  rankDropped: (label: string, before: number, after: number): AgentText => say('says.rankDropped', { label, before, after }),
  bigLiquidation: (market: MarketId, leverage: number, side: Side, size: string): AgentText => say('says.bigLiquidation', { leverage, side: sideWord(side), market, size }),
  watchMove: (market: MarketId, pct: number): AgentText => say('says.watchMove', { market, pct: fmtPct(pct, uiLang()), brief: market.toLowerCase() }),
  conditionHit: (c: Pick<AgentCondition, 'market' | 'op' | 'price' | 'then'>, price: number): AgentText =>
    say('says.conditionHit', {
      market: c.market,
      op: opWord(c.op),
      price: fmtPrice(c.price, uiLang()),
      now: fmtPrice(price, uiLang()),
      filled: c.then ? say('says.conditionFilled', { side: c.then.toUpperCase(), market: c.market }) : '',
    }),
  copied: (handle: string, market: MarketId, side: Side, leverage: number | null): AgentText =>
    say('says.copied', { handle, side: side.toUpperCase(), market, lev: leverage != null ? say('says.copiedLeverage', { lev: fmtLeverage(leverage, uiLang()) }) : '' }),
  realTxCancelled: (): AgentText => say('says.realTxCancelled'),
  realTxDemo: (): AgentText => say('says.realTxDemo'),
}
