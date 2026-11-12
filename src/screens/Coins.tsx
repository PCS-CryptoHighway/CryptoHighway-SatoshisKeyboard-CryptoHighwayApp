import { useEffect, useMemo, useState } from 'react'
import { pushToast } from '../components/fx/toastStore'
import { AppBar } from '../components/layout/AppBar'
import { SymbolStatusBadge } from '../components/layout/StatusBadge'
import { fmtPrice } from '@ch/sk-core/core/format'
import { MARKETS } from '@ch/sk-core/config/markets'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { useTranslation } from '../i18n'
import { useSession } from '../api/session'
import { currentLang } from '../i18n/lang'
import type { ApiResult } from '../api/client'
import { DESK_MINIMUM_P1X, checkDesk, e8ToCoin, p1xToUsd, type CoinPair, type DeskCheck, type DeskSide, type DeskTrade } from '../api/coins'
import { centsToUsd } from '../api/ekonomi'
import { useFeedStatus, useQuote, useWatchSymbols } from '../store/prices'
import { useServerBalances } from '../store/sunucu/ekonomi'
import { deskTrade, holdingOf, moreDeskHistory, useCoinsScreen } from '../store/sunucu/coins'
import { ServerLine } from './forge/ServerLine'
import { fmtAgoT } from '../i18n/ago'

// COINS · LIVE PRICE DESK — the web twin of iOS Item Terminal › COINS (SKCoinsGovdesi + SKKasaSayfasi). Every coin the
// server lists: its live price from the game server (the feed's own OFFLINE, per-coin threshold), the book of real
// player orders (honestly empty when empty), the holding when the server counts it, and the desk: BUY or SELL at the
// live price, reviewed, confirmed, one request. The estimate uses the server's own rounding (api/coins deskAmount);
// the receipt is the server's answer. No live price → no estimate and no key (no stand-in price).

// No session: nothing is asked; the screen says why it is empty.
const SIGNED_OUT = { reason: 'signed-out' } as const
const symbolOf = (coin: string) => `${coin}USDT`
// The coin's name from the terminal's own market table (one source for names); a coin it does not list shows its symbol.
const coinName = (coin: string): string | null => MARKETS.find((m) => m.id === coin)?.name ?? null
const newKey = () => globalThis.crypto.randomUUID()

function refusalText(r: Extract<ApiResult<unknown>, { ok: false }>, t: (k: string, o?: Record<string, unknown>) => string): string {
  if (r.code && t(`coins:desk.error.${r.code}`, { defaultValue: '' })) return t(`coins:desk.error.${r.code}`)
  if (r.reason === 'closed') return t('coins:desk.closed')
  if (r.reason === 'signed-out') return t('account:server.signedOut')
  if (r.reason === 'offline') return t('coins:desk.error.network')
  return t('account:server.refused', { code: r.code ?? r.reason })
}

function checkLine(c: DeskCheck, t: (k: string, o?: Record<string, unknown>) => string): string | null {
  switch (c.kind) {
    case 'malformed':
      return t('coins:desk.error.COIN_AMOUNT_INVALID')
    case 'belowStep':
      return t('coins:desk.error.COIN_AMOUNT_BELOW_MINIMUM')
    case 'offStep':
      return t('coins:desk.error.COIN_PRECISION')
    case 'belowMinimum':
      return t('coins:desk.error.COIN_NOTIONAL_BELOW_MINIMUM')
    case 'noPrice':
      return t('coins:desk.error.PRICE_OFFLINE')
    default:
      return null
  }
}

// The desk for one coin: side, amount, live price, estimate, REVIEW → confirm → one trade.
function Desk({ pair, side: initial, onClose }: { pair: CoinPair; side: DeskSide; onClose: () => void }) {
  const { t } = useTranslation('coins')
  const coin = pair.coinSymbol
  const quote = useQuote(symbolOf(coin))
  const status = useFeedStatus(symbolOf(coin))
  const { balances } = useServerBalances()
  const [side, setSide] = useState<DeskSide>(initial)
  const [input, setInput] = useState('')
  const [key, setKey] = useState(newKey)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const live = status === 'live' && quote != null
  const check = checkDesk(input, pair.minQuantityCoin, live ? quote.price : null, side)
  const ready = check.kind === 'ready'
  // A new amount or side is a new trade: a new key (the same key with other numbers is 409 CLIENT_KEY_REUSED).
  useEffect(() => {
    setKey(newKey())
    setConfirming(false)
  }, [input, side])

  const trade = async () => {
    if (!ready || busy) return
    setBusy(true)
    const r = await deskTrade({ coinSymbol: coin, side, quantity: e8ToCoin(check.amountE8), clientKey: key })
    setBusy(false)
    setConfirming(false)
    if (!r.ok) {
      play('tick', { gain: 0.4 })
      pushToast({ tone: 'risk', title: refusalText(r, t) })
      return
    }
    play('chime', { gain: 0.5 })
    const d = r.data
    pushToast({
      tone: 'good',
      title: t(d.side === 'BUY' ? 'desk.receipt.buy' : 'desk.receipt.sell', { amount: d.quantity, coin: d.coinSymbol }),
      body: t(d.side === 'BUY' ? 'desk.receipt.paid' : 'desk.receipt.received', { net: p1xToUsd(d.netP1x, currentLang()), fee: p1xToUsd(d.feeP1x, currentLang()) }),
    })
    setInput('')
    onClose()
  }

  const amount = ready ? check.amount : null
  const problem = checkLine(check, t)
  return (
    <div className="mt-2 rounded-md border border-amber/60 bg-panel-2 p-3 text-xs" data-desk={coin}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-forge text-sm font-bold tracking-[0.12em] text-amber">{t('desk.name')}</span>
        <span className="flex gap-1">
          {(['BUY', 'SELL'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={side === s}
              onPointerDown={() => setSide(s)}
              className={`rounded-sm border px-2.5 py-1 font-bold tracking-[0.15em] ${side === s ? (s === 'BUY' ? 'border-data bg-data/15 text-data' : 'border-ember bg-ember/15 text-ember') : 'border-line text-amber-dim'}`}
            >
              {t(s === 'BUY' ? 'desk.buy' : 'desk.sell')}
            </button>
          ))}
        </span>
      </div>
      <dl className="mt-2 space-y-1 tabular-nums">
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('desk.livePrice')}</dt>
          <dd className={live ? 'text-data' : 'text-amber-faint'}>{live ? `$${fmtPrice(quote.price, currentLang())}` : '—'}</dd>
        </div>
      </dl>
      <label className="mt-2 flex items-center gap-2 rounded-sm border border-line bg-ink px-2 focus-within:border-amber-dim">
        <span className="text-[10px] tracking-[0.15em] text-amber-dim">{t('desk.amount')}</span>
        <input
          inputMode="decimal"
          value={input}
          onChange={(e) => setInput(e.target.value.replace(/[^0-9.,]/g, ''))}
          placeholder={pair.minQuantityCoin ?? '0'}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-right text-sm text-amber focus:outline-none"
          aria-label={t('desk.amount')}
        />
        <span className="text-amber-dim">{coin}</span>
      </label>
      {pair.minQuantityCoin && <p className="mt-1 text-[10px] text-amber-faint">{t('desk.hint', { step: pair.minQuantityCoin, minimum: p1xToUsd(DESK_MINIMUM_P1X, currentLang()) })}</p>}
      <dl className="mt-2 space-y-1 tabular-nums">
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('desk.value')}</dt>
          <dd>{amount ? p1xToUsd(amount.grossP1x, currentLang()) : '—'}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-amber-dim">{t('desk.fee')}</dt>
          <dd className="text-amber-dim">{amount ? p1xToUsd(amount.feeP1x, currentLang()) : '—'}</dd>
        </div>
        <div className="flex justify-between gap-2 font-bold">
          <dt className="text-amber">{t(side === 'BUY' ? 'desk.youPay' : 'desk.youReceive')}</dt>
          <dd className="text-amber">{amount ? p1xToUsd(amount.netP1x, currentLang()) : '—'}</dd>
        </div>
        {side === 'BUY' && balances && (
          <div className="flex justify-between gap-2">
            <dt className="text-amber-dim">{t('desk.balance')}</dt>
            <dd>{p1xToUsd(BigInt(balances.usdCents), currentLang())}</dd>
          </div>
        )}
      </dl>
      {problem && input.trim() !== '' && <p className="mt-2 text-[11px] text-ember">{problem}</p>}
      {!confirming ? (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={!ready || !live || busy} onPointerDown={() => setConfirming(true)} className="pressable flex-1 rounded-md bg-amber px-3 py-2 font-bold tracking-[0.15em] text-ink disabled:opacity-40" data-desk-review>
            {t('desk.review')}
          </button>
          <button type="button" onPointerDown={onClose} className="rounded-md border border-line px-3 py-2 text-amber-dim">
            {t('desk.cancel')}
          </button>
        </div>
      ) : (
        amount && (
          <div role="alertdialog" aria-label={t(side === 'BUY' ? 'desk.confirm.titleBuy' : 'desk.confirm.titleSell', { amount: e8ToCoin(check.kind === 'ready' ? check.amountE8 : 0n), coin })} className="mt-3 rounded-md border border-amber bg-amber/5 p-2.5">
            <p className="font-bold text-amber">{t(side === 'BUY' ? 'desk.confirm.titleBuy' : 'desk.confirm.titleSell', { amount: e8ToCoin(check.kind === 'ready' ? check.amountE8 : 0n), coin })}</p>
            <p className="mt-1 text-amber-dim">{t(side === 'BUY' ? 'desk.confirm.bodyBuy' : 'desk.confirm.bodySell', { net: p1xToUsd(amount.netP1x, currentLang()), fee: p1xToUsd(amount.feeP1x, currentLang()) })}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onPointerDown={() => void trade()} className="pressable flex-1 rounded-md bg-amber px-3 py-1.5 font-bold text-ink disabled:opacity-50" data-desk-confirm>
                {busy ? t('desk.filling') : t(side === 'BUY' ? 'desk.confirm.buy' : 'desk.confirm.sell')}
              </button>
              <button type="button" disabled={busy} onPointerDown={() => setConfirming(false)} className="rounded-md border border-line px-3 py-1.5 text-amber-dim">
                {t('desk.cancel')}
              </button>
            </div>
          </div>
        )
      )}
    </div>
  )
}

function CoinCard({ pair, deskOpen, onDesk }: { pair: CoinPair; deskOpen: DeskSide | null; onDesk: (side: DeskSide | null) => void }) {
  const { t } = useTranslation('coins')
  const state = useCoinsScreen()
  const coin = pair.coinSymbol
  const quote = useQuote(symbolOf(coin))
  const status = useFeedStatus(symbolOf(coin))
  const book = state.books[coin]
  const holding = holdingOf(state, coin)
  const deskClosed = state.history?.failure?.reason === 'closed'
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs" data-coin={coin}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="font-forge text-base font-bold text-amber">{coin}</span> {coinName(coin) && <span className="text-amber-dim">{coinName(coin)}</span>}
        </div>
        <SymbolStatusBadge symbol={symbolOf(coin)} />
      </div>
      {/* LAST TRADE (X135): the big value is the last trade's price, dimmed; the badge above says so. */}
      <p className={`mt-1 text-xl font-bold tabular-nums ${status === 'lastTrade' ? 'text-amber-dim' : 'text-amber'}`}>{(status === 'live' || status === 'lastTrade') && quote ? `$${fmtPrice(quote.price, currentLang())}` : '—'}</p>
      {holding && (
        <p className="mt-1 tabular-nums text-amber-dim" data-holding={coin}>
          {t('holding', { amount: e8ToCoin(holding.quantityE8), coin })}
          {holding.availableE8 !== holding.quantityE8 && <span className="text-amber-faint"> · {t('holdingFree', { amount: e8ToCoin(holding.availableE8) })}</span>}
        </p>
      )}
      <div className="mt-2 rounded-sm border border-line px-2 py-1.5">
        <span className="text-[10px] tracking-[0.2em] text-amber-dim">{t('book')}</span>{' '}
        {!book ? (
          <span className="text-amber-faint">—</span>
        ) : book.bids.length + book.asks.length === 0 ? (
          <span className="text-amber-dim">{t('book.empty')}</span>
        ) : (
          <span className="tabular-nums">
            {book.bestBid && <span className="text-data">{t('book.bid', { price: p1xPriceText(book.bestBid) })}</span>}
            {book.bestBid && book.bestAsk && ' · '}
            {book.bestAsk && <span className="text-ember">{t('book.ask', { price: p1xPriceText(book.bestAsk) })}</span>}
            <span className="text-amber-dim"> · {t('book.orders', { n: book.orders })}</span>
          </span>
        )}
      </div>
      {deskClosed ? (
        <p className="mt-2 text-amber-dim">{t('desk.closed')}</p>
      ) : (
        <div className="mt-2 flex gap-2">
          {(['BUY', 'SELL'] as const).map((s) => (
            <button
              key={s}
              type="button"
              disabled={status !== 'live'}
              onPointerDown={() => onDesk(deskOpen === s ? null : s)}
              className={`flex-1 rounded-md border-2 py-1.5 font-bold tracking-[0.15em] disabled:opacity-40 ${s === 'BUY' ? 'border-data text-data' : 'border-ember text-ember'}`}
            >
              {t(s === 'BUY' ? 'desk.buy' : 'desk.sell')} <span className="block text-[9px] font-normal tracking-normal text-amber-dim">{t('desk.atLivePrice')}</span>
            </button>
          ))}
        </div>
      )}
      {deskOpen && !deskClosed && <Desk key={deskOpen} pair={pair} side={deskOpen} onClose={() => onDesk(null)} />}
    </section>
  )
}

// A book price is P1X per coin (it may carry a fraction: JUP 32.83) → "$0.3283".
function p1xPriceText(p1x: string): string {
  const n = Number(p1x)
  return Number.isFinite(n) ? `$${fmtPrice(centsToUsd(n), currentLang())}` : '—'
}

function DeskRecord() {
  const { t } = useTranslation('coins')
  const state = useCoinsScreen()
  const now = useClockNow(30_000)
  const h = state.history
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 text-[10px] tracking-[0.22em] text-amber-dim">{t('record.title')}</p>
      {!h?.data ? (
        h?.failure?.reason === 'closed' ? <p className="text-amber-dim">{t('desk.closed')}</p> : <ServerLine failure={h === undefined ? undefined : h.failure} className="border-0 bg-transparent p-0 text-xs" />
      ) : h.data.items.length === 0 ? (
        <p className="text-amber-dim">{t('record.empty')}</p>
      ) : (
        <>
          <ul className="space-y-1 tabular-nums">
            {h.data.items.map((x: DeskTrade) => (
              <li key={x.id} className="flex items-center justify-between gap-2" data-desk-row={x.id}>
                <span className={x.side === 'BUY' ? 'text-data' : 'text-ember'}>{t(x.side === 'BUY' ? 'record.buy' : 'record.sell', { amount: x.quantity, coin: x.coinSymbol })}</span>
                <span className="text-amber-dim">{t('record.at', { price: p1xPriceText(x.priceP1x) })}</span>
                <span className="text-amber">{t(x.side === 'BUY' ? 'record.paid' : 'record.received', { net: p1xToUsd(x.netP1x, currentLang()), fee: p1xToUsd(x.feeP1x, currentLang()) })}</span>
                <span className="w-12 text-right text-amber-faint">{fmtAgoT(now - Date.parse(x.createdAt))}</span>
              </li>
            ))}
          </ul>
          {h.data.next && (
            <button type="button" onPointerDown={() => void moreDeskHistory()} className="mt-2 text-amber underline-offset-2 hover:underline">
              {t('record.more')}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export function Coins() {
  const { t } = useTranslation('coins')
  const uid = useSession((s) => s.uid)
  const state = useCoinsScreen()
  const [desk, setDesk] = useState<{ coin: string; side: DeskSide } | null>(null)
  const pairs = state.pairs?.data ?? null
  useWatchSymbols(useMemo(() => (pairs ?? []).map((p) => symbolOf(p.coinSymbol)), [pairs]))

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('header.kicker')}</p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          <p className="mt-1 max-w-[62ch] text-sm text-amber/85">{t('header.lead')}</p>
        </header>
        {!uid ? (
          <ServerLine failure={SIGNED_OUT} />
        ) : !pairs ? (
          <ServerLine failure={state.pairs === undefined ? undefined : state.pairs.failure} />
        ) : pairs.length === 0 ? (
          <p className="rounded-lg border border-line bg-panel p-3 text-xs text-amber-dim">{t('none')}</p>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
            {pairs.map((p) => (
              <CoinCard key={p.id} pair={p} deskOpen={desk?.coin === p.coinSymbol ? desk.side : null} onDesk={(side) => setDesk(side ? { coin: p.coinSymbol, side } : null)} />
            ))}
          </div>
        )}
        {uid && pairs && pairs.length > 0 && (
          <div className="mt-3">
            <DeskRecord />
          </div>
        )}
      </main>
    </div>
  )
}
