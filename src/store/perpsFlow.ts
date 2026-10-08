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

// The Jupiter Perps flow at runtime: one book for the whole app, stepped every second while the panel is on screen.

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
