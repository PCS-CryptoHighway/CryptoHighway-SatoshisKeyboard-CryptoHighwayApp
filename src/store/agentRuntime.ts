import { useEffect, useMemo } from 'react'
import { create } from 'zustand'
import type { TFunction } from 'i18next'
import { t } from '../i18n'
import { msg, renderMsg, type Msg } from '../i18n/msg'
import { pushToast } from '../components/fx/toastStore'
import { MARKET_BY_ID, MARKETS, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { fmtPct, fmtPrice } from '@ch/sk-core/core/format'
import { play } from '../fx/audio'
import { useTerminal } from '../screens/terminal/terminalStore'
import {
  AGENT_SAYS,
  agentText,
  type AgentText,
  WATCH_WINDOW_MS,
  conditionMet,
  parseCommand,
  readMarket,
  readingText,
  scopeOf,
  watchMove,
  type AgentAction,
  type AgentContext,
  type AgentRoute,
} from '@ch/sk-core/rules/agent'
import { fetchCandles } from '../sim/candles'
import type { Candle } from '@ch/sk-core/rules/candles'
import { QUESTS } from '@ch/sk-core/rules/growth'
import { visiblePath } from '@ch/sk-core/rules/trial'
import { displayName, leverageOf } from '@ch/sk-core/rules/keyboard'
import { markPosition } from '@ch/sk-core/rules/perps'
import { getQuote, useWatchSymbols } from './prices'
import { pathCheck, questSnapshot } from './progress'
import { useRealTx } from './realTx'
import { useGame } from './store'
import { appPath } from '../core/appPath'
import { currentLang } from '../i18n/lang'

// The keyboard's AI at runtime: its message log, what its commands do, and what it keeps an eye on.

// `text` is the line in the language it was said in; `msg` (the AI's lines) is the same line as a message,
// so the feed can re-render it after a language switch: show it with `agentMessageText(t, m)`.
export type AgentMessage = {
  id: number
  from: 'ai' | 'you'
  text: string
  msg?: AgentText
  at: number
  kind?: 'reading' | 'alert' | 'tx'
  spark?: number[]
  suggest?: { to: AgentRoute; label: string; labelMsg?: Msg }
}

export function agentMessageText(tr: TFunction, m: Pick<AgentMessage, 'text' | 'msg'>): string {
  return m.msg != null ? agentText(tr, m.msg) : m.text
}

export function agentSuggestLabel(tr: TFunction, s: NonNullable<AgentMessage['suggest']>): string {
  return s.labelMsg != null ? renderMsg(tr, s.labelMsg) : s.label
}

export const useAgentFeed = create<{ messages: AgentMessage[]; typing: boolean; unread: number }>()(() => ({ messages: [], typing: false, unread: 0 }))

let seq = 1

function push(message: Omit<AgentMessage, 'id' | 'at'>) {
  useAgentFeed.setState((s) => ({
    messages: [...s.messages, { ...message, id: seq++, at: Date.now() }].slice(-60),
    unread: message.from === 'ai' ? s.unread + 1 : s.unread,
  }))
}

export function agentSay(text: AgentText, extra: Pick<AgentMessage, 'kind' | 'spark' | 'suggest'> = {}) {
  push({ from: 'ai', text: agentText(t, text), ...(typeof text === 'string' ? {} : { msg: text }), ...extra })
}

export function markAgentRead() {
  useAgentFeed.setState({ unread: 0 })
}

export function agentContext(): AgentContext {
  const s = useGame.getState()
  const now = clock.now()
  const kb = s.keyboards.find((k) => k.id === s.equippedId) ?? null
  const prices: Partial<Record<MarketId, number>> = {}
  for (const m of MARKETS) {
    const q = getQuote(m.symbol)
    if (q) prices[m.id] = q.price
  }
  const trials = s.keyboards.filter((k) => k.trialEndsAt != null && k.trialEndsAt > now)
  const trial = trials[trials.length - 1]
  const snapshot = questSnapshot(s)
  const steps = visiblePath()
  const check = pathCheck(s)
  const elapsedMin = s.trialStartedAt == null ? 0 : Math.max(0, ((s.trialEndedAt ?? now) - s.trialStartedAt) / 60_000)
  const doneSteps = steps.filter((step) => step.done(check, elapsedMin))
  const nextStep = steps.find((step) => !step.done(check, elapsedMin) && step.route != null) ?? null
  return {
    lang: currentLang(),
    leverage: kb ? leverageOf(kb.tier, kb.plus) : null,
    keyboardName: kb ? displayName(kb) : null,
    tier: kb?.tier ?? null,
    mode: s.terminalMode,
    marketId: useTerminal.getState().marketId,
    prices,
    balances: s.wallet ? s.balances : undefined,
    positions: s.positions.flatMap((p) => {
      const q = getQuote(MARKET_BY_ID[p.marketId].symbol)
      if (!q) return []
      const m = markPosition(p, q.price, now)
      return [{ marketId: p.marketId, side: p.side, leverage: p.leverage, pnlNet: m.pnlNet, pnlPct: m.pnlPct, liqPrice: m.liqPrice, price: q.price }]
    }),
    watches: s.agent.watches,
    conditions: s.agent.conditions,
    quests: s.wallet ? QUESTS.map((q) => ({ title: q.title, value: q.value(snapshot), goal: q.goal, gold: q.gold, claimed: s.questsClaimed.includes(q.id) })) : undefined,
    trial: trial?.trialEndsAt != null ? { tier: trial.tier, leftMs: trial.trialEndsAt - now } : null,
    trialKeyboard: kb?.trialEndsAt != null,
    guide: { done: doneSteps.length, total: steps.length, next: nextStep ? { title: nextStep.title, body: nextStep.body, route: nextStep.route } : null },
  }
}

const candleCache = new Map<MarketId, { at: number; candles: Candle[] }>()

// Candles from the game server; when it has none, there is no reading (OFFLINE), never a made-up one.
async function candlesFor(market: MarketId): Promise<{ candles: Candle[]; offline: boolean }> {
  const hit = candleCache.get(market)
  if (hit && Date.now() - hit.at < 30_000) return { candles: hit.candles, offline: false }
  const symbol = MARKET_BY_ID[market].symbol
  const live = await fetchCandles(symbol, 120).catch(() => null)
  if (live && live.length >= 30) {
    candleCache.set(market, { at: Date.now(), candles: live })
    return { candles: live, offline: false }
  }
  return { candles: [], offline: true }
}

async function analyze(market: MarketId) {
  useAgentFeed.setState({ typing: true })
  try {
    const ctx = agentContext()
    const { candles, offline } = await candlesFor(market)
    if (offline) {
      agentSay(`${market} is OFFLINE: the game server has no price record for it right now, so there is nothing to read.`)
      return
    }
    const price = getQuote(MARKET_BY_ID[market].symbol)?.price ?? candles[candles.length - 1]?.close ?? 0
    const reading = readMarket(candles, price)
    if (!reading) {
      agentSay(msg('agent:runtime.cantRead', { market }))
      return
    }
    let other: { market: MarketId; change1h: number } | null = null
    if (scopeOf(ctx.tier).crossMarket && market !== 'BTC') {
      const btc = await candlesFor('BTC')
      const btcPrice = getQuote(MARKET_BY_ID.BTC.symbol)?.price ?? btc.candles[btc.candles.length - 1]?.close
      const r = btcPrice ? readMarket(btc.candles, btcPrice) : null
      if (r) other = { market: 'BTC', change1h: r.change1h }
    }
    agentSay(readingText(market, reading, ctx, other), { kind: 'reading', spark: candles.slice(-60).map((c) => c.close) })
  } finally {
    useAgentFeed.setState({ typing: false })
  }
}

// What a command does. Filling forms, arming keys, switching screens and modes, watching: never a trade.
export function runAgentAction(action: AgentAction, navigate: (to: AgentRoute) => void) {
  const game = useGame.getState()
  const terminal = useTerminal.getState()
  switch (action.type) {
    case 'prefill':
      terminal.fillForm(
        { ...(action.marketId ? { marketId: action.marketId } : {}), ...(action.side ? { side: action.side } : {}), ...(action.margin ? { margin: String(action.margin) } : {}) },
        'SK·AI',
      )
      return
    case 'triggers':
      terminal.fillForm(
        {
          ...(action.tp != null ? { tp: String(action.tp) } : {}),
          ...(action.sl != null ? { sl: String(action.sl) } : {}),
          ...(action.trailPct != null ? { trailPct: String(action.trailPct) } : {}),
        },
        'SK·AI',
      )
      return
    case 'close':
      terminal.armClose()
      return
    case 'mode':
      terminal.requestMode(action.to)
      return
    case 'navigate':
      navigate(action.to)
      return
    case 'watch': {
      const kb = game.keyboards.find((k) => k.id === game.equippedId)
      game.setWatches([...new Set([...game.agent.watches, ...action.markets])].slice(0, scopeOf(kb?.tier).watches))
      return
    }
    case 'unwatch':
      game.setWatches(game.agent.watches.filter((m) => !action.markets.includes(m)))
      return
    case 'condition':
      game.addCondition({ ...action.condition, id: `cond-${Date.now()}-${seq}`, createdAt: clock.now() })
      return
    case 'clear-conditions':
      game.clearConditions()
      return
    case 'analyze':
      void analyze(action.marketId)
      return
    case 'realtx':
      useRealTx.getState().open(action.tx)
      return
  }
}

export function askAgent(input: string, navigate: (to: AgentRoute) => void) {
  const text = input.trim()
  if (!text) return
  push({ from: 'you', text })
  const out = parseCommand(text, agentContext())
  agentSay(out.text, out.suggest ? { suggest: out.suggest } : {})
  if (out.action) runAgentAction(out.action, navigate)
}

// Presenter: a watched-market alert right now.
export function demoWatchAlert(market: MarketId, pct: number) {
  agentSay(AGENT_SAYS.watchMove(market, pct), { kind: 'alert' })
  play('tick', { gain: 0.35 })
  if (appPath() !== '/terminal') pushToast({ tone: 'info', title: msg('agent:toast.watchMove', { market, pct: fmtPct(pct, currentLang()) }), body: msg('agent:toast.watchMoveBody') })
}

// Watched markets and waiting conditions, checked every second wherever the player is.
export function useAgentEngine() {
  const watches = useGame((s) => s.agent.watches)
  const conditionKey = useGame((s) => s.agent.conditions.map((c) => c.market).join(','))
  const symbols = useMemo(() => {
    const markets = new Set<MarketId>([...watches, ...(conditionKey ? (conditionKey.split(',') as MarketId[]) : [])])
    return [...markets].map((m) => MARKET_BY_ID[m].symbol)
  }, [watches, conditionKey])
  useWatchSymbols(symbols)

  useEffect(() => {
    const history = new Map<MarketId, Array<{ at: number; price: number }>>()
    const lastAlert = new Map<MarketId, number>()
    const id = window.setInterval(() => {
      const s = useGame.getState()
      const real = Date.now()
      for (const m of new Set<MarketId>([...s.agent.watches, ...s.agent.conditions.map((c) => c.market)])) {
        const q = getQuote(MARKET_BY_ID[m].symbol)
        if (!q) continue
        const h = history.get(m) ?? []
        h.push({ at: real, price: q.price })
        while (h.length > 0 && real - h[0]!.at > WATCH_WINDOW_MS + 5_000) h.shift()
        history.set(m, h)
      }
      for (const m of s.agent.watches) {
        const pct = watchMove(m, history.get(m) ?? [], real)
        if (pct == null || real - (lastAlert.get(m) ?? 0) < WATCH_WINDOW_MS) continue
        lastAlert.set(m, real)
        demoWatchAlert(m, pct)
      }
      for (const c of s.agent.conditions) {
        const q = getQuote(MARKET_BY_ID[c.market].symbol)
        if (!q || !conditionMet(c, q.price)) continue
        useGame.getState().removeCondition(c.id)
        if (c.then) useTerminal.getState().fillForm({ marketId: c.market, side: c.then }, 'SK·AI')
        agentSay(AGENT_SAYS.conditionHit(c, q.price), { kind: 'alert' })
        play('chime', { gain: 0.4 })
        pushToast({
          tone: 'info',
          title: msg(`agent:toast.condition.${c.op}`, { market: c.market, price: fmtPrice(c.price, currentLang()) }),
          body: c.then ? msg('agent:toast.conditionFilled', { side: c.then.toUpperCase(), market: c.market }) : msg('agent:toast.conditionNow', { price: fmtPrice(q.price, currentLang()) }),
        })
      }
    }, 1_000)
    return () => window.clearInterval(id)
  }, [])
}
