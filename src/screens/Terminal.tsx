import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { MARKET_BY_ID } from '../config/markets'
import { fmtPrice } from '../core/format'
import type { AgentAction } from '../sim/agent'
import { useQuote } from '../store/prices'
import { useGame } from '../store/store'
import { AiPanel } from './terminal/AiPanel'
import { BoardPanel } from './terminal/BoardPanel'
import { CraftPanel } from './terminal/CraftPanel'
import { KeyboardDock } from './terminal/KeyboardDock'
import { MarketList } from './terminal/MarketList'
import { ModeSwitch } from './terminal/ModeSwitch'
import { OrderPanel } from './terminal/OrderPanel'
import { PositionPanel } from './terminal/PositionPanel'
import { PriceChart } from './terminal/PriceChart'
import { TokenCard } from './terminal/TokenCard'
import { TradeHistory } from './terminal/TradeHistory'
import { useTerminal } from './terminal/terminalStore'

function applyAgentAction(action: AgentAction) {
  const t = useTerminal.getState()
  if (action.type === 'prefill') {
    if (action.marketId) t.setMarket(action.marketId)
    t.patchForm({ ...(action.side ? { side: action.side } : {}), ...(action.margin ? { margin: String(action.margin) } : {}) })
  } else if (action.type === 'triggers') {
    t.patchForm({
      ...(action.tp != null ? { tp: String(action.tp) } : {}),
      ...(action.sl != null ? { sl: String(action.sl) } : {}),
      ...(action.trailPct != null ? { trailPct: String(action.trailPct) } : {}),
    })
  } else {
    t.armClose()
  }
}

function ChartHeader() {
  const marketId = useTerminal((s) => s.marketId)
  const market = MARKET_BY_ID[marketId]
  const live = useQuote(market.symbol)
  const down = live != null && live.price < live.prev
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-3 py-2">
      <div>
        <div className="text-[10px] tracking-[0.22em] text-amber-dim">{market.id} / USDT · 1 MIN</div>
        <div className={`text-xl font-bold tabular-nums sm:text-2xl ${down ? 'text-ember' : 'text-data'}`}>{live ? `$${fmtPrice(live.price)}` : '—'}</div>
      </div>
      <div className="flex items-center gap-2">
        {live?.status === 'live' && (
          <span className="flex items-center gap-1.5 rounded-sm border border-data-dim px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-data">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
            LIVE
          </span>
        )}
        {live?.status === 'sim' && <span className="rounded-sm border border-amber-faint px-1.5 py-0.5 text-[10px] tracking-[0.2em] text-amber-dim">SIM</span>}
        <Info id="terminal.chart" />
      </div>
    </div>
  )
}

export function Terminal() {
  const marketId = useTerminal((s) => s.marketId)
  const craft = useGame((s) => s.terminalMode === 'craft')
  return (
    <div className={`min-h-dvh transition-colors duration-700 ${craft ? 'bg-black' : ''}`}>
      <AppBar />
      <main className="mx-auto grid max-w-[1600px] gap-3 px-3 py-3 lg:grid-cols-[230px_minmax(0,1fr)_300px] xl:grid-cols-[250px_minmax(0,1fr)_330px]">
        <aside className="order-2 flex flex-col gap-3 lg:order-1">
          <div className="hidden lg:block">
            <MarketList />
          </div>
          <KeyboardDock />
          <TokenCard />
        </aside>

        <section className="order-1 flex min-w-0 flex-col gap-3 lg:order-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ModeSwitch />
            <span className="text-[10px] tracking-[0.3em] text-amber-dim">{craft ? 'QUIET · NO CHAT · NO SOCIAL FEED' : 'OPEN · SOCIAL · FUN'}</span>
          </div>
          <div className="lg:hidden">
            <MarketList />
          </div>
          <ChartHeader />
          <div className="h-[320px] rounded-md border border-line bg-panel p-1 sm:h-[420px]">
            <PriceChart marketId={marketId} />
          </div>
          <div className="grid gap-3 xl:grid-cols-2">
            <OrderPanel />
            <PositionPanel />
          </div>
          <TradeHistory />
        </section>

        <aside className="order-3 flex flex-col gap-3">
          {craft ? (
            <>
              <CraftPanel />
              <AiPanel key="craft-ai" onAction={applyAgentAction} defaultOpen={false} />
            </>
          ) : (
            <>
              <AiPanel key="play-ai" onAction={applyAgentAction} />
              <BoardPanel />
            </>
          )}
        </aside>
      </main>
    </div>
  )
}
