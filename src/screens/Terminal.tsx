import { useEffect } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { SymbolStatusBadge } from '../components/layout/StatusBadge'
import { Badge } from './train/parts'
import { ChatPanel } from '../components/social/ChatPanel'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { fmtPrice } from '@ch/sk-core/core/format'
import { useTranslation } from '../i18n'
import { useFeedStatus, useQuote } from '../store/prices'
import { newerSeen, useChartSeen } from '../store/chartSeen'
import { useGame } from '../store/store'
import { startServerTerminal } from '../store/sunucu/terminal'
import { AiPanel } from './terminal/AiPanel'
import { BoardPanel } from './terminal/BoardPanel'
import { CraftPanel } from './terminal/CraftPanel'
import { KeyboardDock } from './terminal/KeyboardDock'
import { MarketList } from './terminal/MarketList'
import { ModeSwitch } from './terminal/ModeSwitch'
import { OrderPanel } from './terminal/OrderPanel'
import { PerpsFlowPanel } from './terminal/PerpsFlowPanel'
import { PositionPanel } from './terminal/PositionPanel'
import { PriceChart } from './terminal/PriceChart'
import { TokenCard } from './terminal/TokenCard'
import { TradeHistory } from './terminal/TradeHistory'
import { useTerminal } from './terminal/terminalStore'
import { currentLang } from '../i18n/lang'

function ChartHeader() {
  const { t } = useTranslation('terminalScreen')
  const marketId = useTerminal((s) => s.marketId)
  const market = MARKET_BY_ID[marketId]
  const tick = useQuote(market.symbol)
  const status = useFeedStatus(market.symbol)
  // X144 (iOS SKGrafikBasligi · X135): LAST TRADE → the big value is the last trade's price, dimmed (its age is in the
  // chart's corner line). A page opened while the coin is quiet has no tick: the chart's own last real point, not «—».
  const point = useChartSeen((s) => s[market.symbol])
  const quiet = status === 'lastTrade'
  const live = quiet ? newerSeen(point, tick) : tick
  const down = !quiet && tick != null && tick.price < tick.prev
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-line bg-panel px-3 py-2">
      <div>
        <div className="whitespace-nowrap text-[10px] tracking-[0.22em] text-amber-dim">{t('terminal:grafik.baslik', { p1: market.id })}</div>
        <div className={`text-xl font-bold tabular-nums sm:text-2xl ${quiet ? 'text-amber-dim' : down ? 'text-ember' : 'text-data'}`} data-chart-header-price>{live ? `$${fmtPrice(live.price, currentLang())}` : '—'}</div>
      </div>
      <div className="flex items-center gap-2">
        <SymbolStatusBadge symbol={market.symbol} />
        <Badge>{t('account:game.usd')}</Badge>
        <Info id="terminal.chart" />
      </div>
    </div>
  )
}

export function Terminal() {
  const { t } = useTranslation('terminalScreen')
  const marketId = useTerminal((s) => s.marketId)
  const craft = useGame((s) => s.terminalMode === 'ranked')
  // The terminal on the game server (VITE_SK_TERMINAL=server): held while this screen is up; nothing without a session.
  useEffect(() => startServerTerminal(), [])
  return (
    <div className={`min-h-dvh transition-colors duration-700 ${craft ? 'bg-black' : ''}`}>
      <AppBar />
      <main className="mx-auto grid grid-cols-[minmax(0,1fr)] max-w-[1600px] gap-3 px-3 py-3 lg:grid-cols-[230px_minmax(0,1fr)_300px] xl:grid-cols-[250px_minmax(0,1fr)_330px]">
        <aside className="order-2 flex flex-col gap-3 lg:order-1">
          <div className="hidden lg:block">
            <MarketList />
          </div>
          <KeyboardDock />
          <PerpsFlowPanel />
          <TokenCard />
        </aside>

        <section className="order-1 flex min-w-0 flex-col gap-3 lg:order-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ModeSwitch />
            <span className="text-[10px] tracking-[0.3em] text-amber-dim">{craft ? t('mode.ranked.tagline') : t('mode.fun.tagline')}</span>
          </div>
          <div className="lg:hidden">
            <MarketList />
          </div>
          <ChartHeader />
          <div className="h-[320px] rounded-lg border border-line bg-panel p-1 sm:h-[420px]">
            <PriceChart marketId={marketId} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-2">
            <OrderPanel />
            <PositionPanel />
          </div>
          <TradeHistory />
        </section>

        <aside className="order-3 flex flex-col gap-3">
          {craft ? (
            <>
              <CraftPanel />
              <AiPanel key="craft-ai" mode="ranked" />
            </>
          ) : (
            <>
              <AiPanel key="play-ai" mode="fun" />
              <BoardPanel />
              <ChatPanel />
            </>
          )}
        </aside>
      </main>
    </div>
  )
}
