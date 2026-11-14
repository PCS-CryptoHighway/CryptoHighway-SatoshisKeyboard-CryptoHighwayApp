// Web küçükler 5 vitrin (not shipped: outside src/, served by the dev server only). Real components on the local API's
// real feed (Binance via Server 3000); each section is labelled.
//   X144 · TRAIN   the Train chart (TrainChart) on JUP, PAXG and SOL 1m: a quiet coin shows LAST TRADE in the corner, no fade.
//   X165 · CARD    the local terminal's position cards on SOL and JUP: a Play position opened by the rules' own openPosition at the
//                  first live JUP price (a vitrin fixture: the position is the vitrin's; the price is live). When the price
//                  is older than 5 s, the PnL fades with «last seen · N s».
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/700.css'
import '../../../src/styles/app.css'
import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { openPosition } from '@ch/sk-core/rules/perps'
import { setLang } from '../../../src/i18n'
import { TrainChart } from '../../../src/screens/train/chart/TrainChart'
import { PositionPanel } from '../../../src/screens/terminal/PositionPanel'
import { StatusBadge } from '../../../src/components/layout/StatusBadge'
import { useFeedStatus, useQuote, useWatchSymbols } from '../../../src/store/prices'
import { useGame } from '../../../src/store/store'

const lang = new URLSearchParams(location.search).get('lang') === 'tr' ? 'tr' : 'en'
setLang(lang)
document.documentElement.lang = lang

const label = (s: string) => <p className="text-[10px] tracking-[0.2em] text-amber-faint">{s}</p>

function Feed({ symbol }: { symbol: string }) {
  useWatchSymbols([symbol])
  const status = useFeedStatus(symbol)
  return (
    <span className="flex items-center gap-2 text-[10px] text-amber-dim" data-feed={symbol} data-status={status}>
      {symbol} <StatusBadge status={status} />
    </span>
  )
}

function Card() {
  useWatchSymbols(['JUPUSDT', 'SOLUSDT'])
  const jup = useQuote('JUPUSDT')
  const sol = useQuote('SOLUSDT')
  const ids = useGame((s) => s.positions.map((p) => p.id).join(','))
  useEffect(() => {
    const kb = useGame.getState().keyboards[0]
    const add = (id: string, market: typeof MARKET_BY_ID.JUP, price: number) =>
      useGame.setState((s) => ({ positions: [...s.positions, openPosition({ id, market, side: 'long', margin: 100, leverage: 5, markPrice: price, now: Date.now(), keyboardId: kb?.id ?? 'vitrin' })] }))
    if (sol && !ids.includes('vitrin-sol')) add('vitrin-sol', MARKET_BY_ID.SOL, sol.price)
    if (jup && !ids.includes('vitrin-jup')) add('vitrin-jup', MARKET_BY_ID.JUP, jup.price)
  }, [ids, jup, sol])
  return <PositionPanel />
}

function Vitrin() {
  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-6 p-4">
      <section className="flex flex-col gap-2" data-section="x144-train">
        {label('X144 · TRAIN · TrainChart JUPUSDT 1m (live feed)')}
        <Feed symbol="JUPUSDT" />
        <TrainChart symbol="JUPUSDT" interval="1m" />
        {label('X144 · TRAIN · TrainChart PAXGUSDT 1m (live feed)')}
        <Feed symbol="PAXGUSDT" />
        <TrainChart symbol="PAXGUSDT" interval="1m" />
        {label('X144 · TRAIN · TrainChart SOLUSDT 1m (live feed)')}
        <Feed symbol="SOLUSDT" />
        <TrainChart symbol="SOLUSDT" interval="1m" />
      </section>
      <section className="flex flex-col gap-2" data-section="x165-card">
        {label('X165 · local position cards, SOL + JUP Play 5x (vitrin position, live price)')}
        <Card />
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Vitrin />
  </StrictMode>,
)
