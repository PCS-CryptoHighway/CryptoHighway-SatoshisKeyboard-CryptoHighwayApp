import { useEffect } from 'react'
import { create } from 'zustand'
import { MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { clock } from '../core/clock'
import { fmtUsdShort } from '@ch/sk-core/core/format'
import { play } from '../fx/audio'
import { AGENT_SAYS } from '@ch/sk-core/rules/agent'
import { FLOW_MARKETS, PERPS_FLOW, startFlow, stepFlow, whaleLiquidation, type FlowEvent, type FlowMomentum, type FlowPrices, type FlowState } from '@ch/sk-core/rules/perps-flow'
import { agentSay } from './agentRuntime'
import { chatReact } from './chatRuntime'
import { getQuote, useWatchSymbols } from './prices'
import { useGame } from './store'
import { currentLang } from '../i18n/lang'
import type { ApiFailure, ApiResult } from '../api/client'
import { holdPoll } from '../api/poll'
import { fetchFlow, fetchFlowLiquidations, fetchFlowTotals, type Flow, type FlowLiquidations, type FlowTotals } from '../api/sk'
import { onFrame, wantTopic } from '../api/ws'
import type { FeedStatus } from '../sim/prices'

// ── the game server's flow (DERSLER KARAR 135 a) ────────────────────────────────────────────────────────────────
// The panel's one source: GET /sk/flow, this game's own big positions and liquidations (anonymous, size as a band),
// asked while the panel is on screen and at once when the server says the flow moved (WS `sk` topic, `sk:update`
// with `tur: 'sk:flow'`). 404 is the server's SK_FLOW_ENABLED off ('closed'); no answer is OFFLINE. Nothing is filled
// in: an empty flow is empty.

export const FLOW_POLL_MS = 10_000

export const useServerFlow = create<{ answer: ApiResult<Flow> | undefined; flashId: string | null }>()(() => ({ answer: undefined, flashId: null }))

// The two other flow endpoints (KARAR 181): /sk/flow/totals (open big positions, counts) beside the panel's rows and
// /sk/flow/liquidations (24 h, at most 20) for the ⓘ live page. Same states: 404 closed, no answer OFFLINE.
export const useServerFlowTotals = create<{ answer: ApiResult<FlowTotals> | undefined }>()(() => ({ answer: undefined }))
export const useServerFlowLiquidations = create<{ answer: ApiResult<FlowLiquidations> | undefined }>()(() => ({ answer: undefined }))
const applyTotals = (answer: ApiResult<FlowTotals>) => useServerFlowTotals.setState({ answer })
const applyLiquidations = (answer: ApiResult<FlowLiquidations>) => useServerFlowLiquidations.setState({ answer })

export type FlowView =
  | { state: 'asking' }
  | { state: 'failed'; failure: { reason: ApiFailure; code?: string } }
  | { state: 'empty'; flow: Flow }
  | { state: 'flow'; flow: Flow }

export function flowView(answer: ApiResult<Flow> | undefined): FlowView {
  if (answer === undefined) return { state: 'asking' }
  if (!answer.ok) return { state: 'failed', failure: { reason: answer.reason, ...(answer.code ? { code: answer.code } : {}) } }
  return answer.data.items.length === 0 ? { state: 'empty', flow: answer.data } : { state: 'flow', flow: answer.data }
}

// LIVE only on the server's answer, OFFLINE only when there was none; closed, signed out or still asking say neither.
export function flowBadge(answer: ApiResult<Flow> | undefined): FeedStatus {
  if (answer?.ok) return 'live'
  return answer && answer.reason === 'offline' ? 'offline' : 'connecting'
}

const applyFlow = (answer: ApiResult<Flow>) => useServerFlow.setState({ answer })

// A big liquidation on the socket: the row shakes and, in Fun, the clang plays. The world chat line is the server's.
function onFlowFrame(payload: unknown) {
  const f = payload as { tur?: unknown; kind?: unknown; large?: unknown; id?: unknown } | null
  if (f?.tur !== 'sk:flow') return
  if (f.kind === 'liquidation' && f.large === true && typeof f.id === 'string') {
    useServerFlow.setState({ flashId: f.id })
    if (useGame.getState().terminalMode !== 'ranked') play('clang', { gain: 0.25, rate: 1.3 })
  }
  void fetchFlow().then(applyFlow)
  void fetchFlowTotals().then(applyTotals)
  void fetchFlowLiquidations().then(applyLiquidations)
}

export function startFlowWatch(): () => void {
  const stopPoll = holdPoll('sk/flow', FLOW_POLL_MS, fetchFlow, applyFlow, true)
  const stopTotals = holdPoll('sk/flow/totals', FLOW_POLL_MS, fetchFlowTotals, applyTotals, true)
  const stopLiquidations = holdPoll('sk/flow/liquidations', FLOW_POLL_MS, fetchFlowLiquidations, applyLiquidations, true)
  const stopTopic = wantTopic('sk')
  const stopFrames = onFrame('sk:update', onFlowFrame)
  return () => {
    stopPoll()
    stopTotals()
    stopLiquidations()
    stopTopic()
    stopFrames()
  }
}

// ── the browser's generated book (rules/perps-flow) ─────────────────────────────────────────────────────────────
// Kept for the presenter's whale (PresenterPanel); no screen starts it and the panel never draws it.

export const usePerpsFeed = create<{ events: FlowEvent[]; flashId: string | null }>()(() => ({ events: [], flashId: null }))

const FLOW_SYMBOLS = FLOW_MARKETS.map((m) => MARKET_BY_ID[m].symbol)

let flow: FlowState | null = null
let runners = 0
let timer: number | null = null
let lastAgentLine = 0
const history = new Map<MarketId, Array<{ at: number; price: number }>>()

function pricesNow(): FlowPrices {
  const prices: FlowPrices = {}
  for (const m of FLOW_MARKETS) {
    const q = getQuote(MARKET_BY_ID[m].symbol)
    if (q) prices[m] = q.price
  }
  return prices
}

function momentumNow(prices: FlowPrices): FlowMomentum {
  const real = Date.now()
  const momentum: FlowMomentum = {}
  for (const m of FLOW_MARKETS) {
    const price = prices[m]
    if (price == null) continue
    const h = history.get(m) ?? []
    h.push({ at: real, price })
    while (h.length > 0 && real - h[0]!.at > 70_000) h.shift()
    history.set(m, h)
    const start = h[0]
    if (start && real - start.at >= 50_000) momentum[m] = price / start.price - 1
  }
  return momentum
}

// Big liquidations get a sound, the chat talks and the AI remarks now and then. Craft stays quiet.
function announce(fresh: readonly FlowEvent[]) {
  const liquidations = fresh.filter((e): e is Extract<FlowEvent, { kind: 'liquidation' }> => e.kind === 'liquidation')
  if (liquidations.length === 0) return
  const top = [...liquidations].sort((a, b) => b.position.sizeUsd - a.position.sizeUsd)[0]!
  usePerpsFeed.setState({ flashId: top.id })
  if (useGame.getState().terminalMode === 'ranked' || top.position.sizeUsd < PERPS_FLOW.bigUsd) return
  const p = top.position
  play('clang', { gain: 0.25, rate: 1.3 })
  chatReact({ kind: 'liquidation', market: p.market, side: p.side, leverage: p.leverage, sizeUsd: p.sizeUsd, lossUsd: top.lossUsd }, top.id)
  if (Date.now() - lastAgentLine > 120_000) {
    lastAgentLine = Date.now()
    agentSay(AGENT_SAYS.bigLiquidation(p.market, p.leverage, p.side, fmtUsdShort(p.sizeUsd, currentLang())), { kind: 'alert' })
  }
}

function tick() {
  const prices = pricesNow()
  if (FLOW_MARKETS.some((m) => prices[m] == null)) return
  const momentum = momentumNow(prices)
  const now = clock.now()
  const seed = useGame.getState().worldSeed
  if (!flow) flow = startFlow(seed, prices, now)
  const { state, fresh } = stepFlow(seed, flow, prices, momentum, now)
  flow = state
  if (fresh.length === 0) return
  usePerpsFeed.setState({ events: state.events })
  announce(fresh)
}

export function usePerpsFlow() {
  useWatchSymbols(FLOW_SYMBOLS)
  useEffect(() => {
    runners += 1
    if (runners === 1) {
      tick()
      timer = window.setInterval(tick, 1_000)
    }
    return () => {
      runners -= 1
      if (runners === 0 && timer != null) {
        window.clearInterval(timer)
        timer = null
      }
    }
  }, [])
}

// Presenter: a whale's 250x long liquidated right now.
export function forceWhaleLiquidation(market: MarketId = 'SOL'): boolean {
  const q = getQuote(MARKET_BY_ID[market].symbol)
  if (!q) return false
  const event = whaleLiquidation(useGame.getState().worldSeed, market, q.price, clock.now())
  if (!event) return false
  if (flow) flow = { ...flow, events: [event, ...flow.events].slice(0, PERPS_FLOW.keep) }
  usePerpsFeed.setState((s) => ({ events: [event, ...s.events].slice(0, PERPS_FLOW.keep) }))
  announce([event])
  return true
}
