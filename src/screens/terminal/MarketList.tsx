import { Info } from '../../components/info/Info'
import { MARKETS, type Market } from '@ch/sk-core/config/markets'
import { fmtPrice } from '@ch/sk-core/core/format'
import { useFeedStatus, usePrices, useQuote, useWatchSymbols } from '../../store/prices'
import { useTerminal } from './terminalStore'
import { useTranslation } from '../../i18n'
import { currentLang } from '../../i18n/lang'
import { useActiveInView } from '../../components/layout/activeInView'

const SYMBOLS = MARKETS.map((m) => m.symbol)

function MarketRow({ market, active }: { market: Market; active: boolean }) {
  const { t } = useTranslation('terminalScreen')
  const quote = useQuote(market.symbol)
  const status = useFeedStatus(market.symbol)
  const down = quote != null && quote.price < quote.prev
  return (
    <button
      type="button"
      aria-pressed={active}
      onPointerDown={() => useTerminal.getState().setMarket(market.id)}
      className={`flex min-w-[124px] shrink-0 items-center justify-between gap-2 rounded-sm border px-2 py-1.5 text-left lg:min-w-0 ${
        active ? 'border-amber bg-amber/10' : 'border-line hover:border-amber-dim'
      }`}
    >
      <span>
        <span className="block text-xs font-bold text-amber">{market.id}</span>
        <span className="block text-[10px] text-amber-dim">{market.name}</span>
      </span>
      <span className="text-right">
        <span className={`block text-xs tabular-nums ${down ? 'text-ember' : 'text-data'}`}>{quote ? `$${fmtPrice(quote.price, currentLang())}` : '—'}</span>
        {status === 'offline' && <span className="block text-[9px] tracking-[0.2em] text-ember">{t('feed.offline')}</span>}
        {status === 'lastTrade' && <span className="block text-[9px] tracking-[0.2em] text-amber-dim">{t('feed.lastTrade')}</span>}
      </span>
    </button>
  )
}

export function MarketList() {
  const { t } = useTranslation('terminalScreen')
  const marketId = useTerminal((s) => s.marketId)
  // Blok 501: below lg the row scrolls sideways; the chosen market stays in view.
  const rowRef = useActiveInView<HTMLDivElement>(marketId)
  useWatchSymbols(SYMBOLS)
  // A quiet coin (LAST TRADE) is on a live feed: the header counts it with LIVE, never as OFFLINE.
  const live = usePrices((s) => SYMBOLS.filter((symbol) => s.status[symbol] === 'live' || s.status[symbol] === 'lastTrade').length)
  const offline = usePrices((s) => SYMBOLS.filter((symbol) => s.status[symbol] === 'offline').length)
  return (
    <section>
      <h2 className="mb-1.5 flex items-center gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('terminal:markets')} <Info id="terminal.markets" />
        <span className="ml-auto flex items-center gap-1.5">
          {offline > 0 ? t('feed.offlineCount', { n: offline }) : live === SYMBOLS.length ? t('feed.live') : t('feed.connecting')} <Info id="terminal.feed" />
        </span>
      </h2>
      <div ref={rowRef} className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {MARKETS.map((m) => (
          <MarketRow key={m.id} market={m} active={m.id === marketId} />
        ))}
      </div>
    </section>
  )
}
