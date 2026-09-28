import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { CandleChart } from '../components/charts/CandleChart'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { DEMO } from '../config/demo-params'
import { clock } from '../core/clock'
import { fmtAgo, fmtCompact, fmtInt, fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { CURVE, buyCurve, curvePrice, feeBpsAt, graduationProgress, marketCap, newCurve, sellCurve } from '../sim/bonding-curve'
import { RUG_DROP, recentChange, rugDrop, tokenStatus, type TokenDef, type TokenState, type TokenStatus, type TradeKind } from '../sim/launchpad'
import { useGame, type LaunchResult } from '../store/store'
import { feedTokens, findTokenDef, tokenStateAt } from '../store/tokens'
import { palette } from '../theme/palette'

const STATUS: Record<TokenStatus, { label: string; className: string }> = {
  new: { label: 'NEW', className: 'border-amber text-amber' },
  pumping: { label: 'PUMPING', className: 'border-amber bg-amber/15 text-amber' },
  dumping: { label: 'DUMPING', className: 'border-ember/70 text-ember' },
  bonding: { label: 'ON THE CURVE', className: 'border-line text-amber-dim' },
  graduated: { label: 'GRADUATED', className: 'border-data bg-data/10 text-data' },
  rugged: { label: 'RUGGED', className: 'border-ember bg-ember text-ink' },
}

const KIND: Record<TradeKind, { label: string; className: string }> = {
  dev: { label: 'DEV', className: 'text-amber' },
  sniper: { label: 'SNIPER', className: 'text-ember' },
  crowd: { label: '', className: '' },
  whale: { label: 'WHALE', className: 'text-data' },
  rug: { label: 'RUG', className: 'bg-ember text-ink' },
  you: { label: 'YOU', className: 'bg-amber text-ink' },
}

const GLYPH = ['border-amber text-amber', 'border-data text-data', 'border-ember text-ember'] as const

const LAUNCH_ERROR: Record<Exclude<LaunchResult['status'], 'ok'>, string> = {
  'no-wallet': 'Connect a wallet to launch',
  'bad-name': 'Name: 2 to 24 letters, digits or spaces',
  'bad-ticker': 'Ticker: 2 to 6 letters or digits',
  taken: 'That ticker is taken',
  'no-gold': `Launching costs ${DEMO.manipulation.launchFeeGold} gold`,
  'no-funds': 'Not enough virtual dollars for the dev buy',
}

const fmtFee = (bps: number) => `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 1)}%`

function RocketGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg viewBox="0 0 12 16" width={size} height={Math.round(size * 1.33)} aria-hidden="true">
      <path d="M6 0c2.4 2.2 3.4 5 3.4 8v3H2.6V8C2.6 5 3.6 2.2 6 0z" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4.4 12h3.2L6 16z" fill={palette.flame.outer} />
    </svg>
  )
}

function StatusChip({ status }: { status: TokenStatus }) {
  const s = STATUS[status]
  return (
    <span className={`flex shrink-0 items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[9px] font-bold tracking-[0.15em] ${s.className}`}>
      {status === 'pumping' && <Flame className="-my-1" />}
      {status === 'graduated' && <RocketGlyph />}
      {s.label}
    </span>
  )
}

function TokenGlyph({ def, large = false }: { def: TokenDef; large?: boolean }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-md border-2 bg-panel-2 font-bold ${GLYPH[def.glyph % GLYPH.length]} ${large ? 'h-12 w-12 text-base' : 'h-9 w-9 text-[11px]'}`} aria-hidden="true">
      {def.ticker.slice(0, 2)}
    </span>
  )
}

function CardCrack() {
  return (
    <svg viewBox="0 0 200 80" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full opacity-50" aria-hidden="true">
      <path d="M120 0 112 22 126 34 108 52 118 80M112 22 80 30 52 12M126 34 160 44 196 30M108 52 70 64" fill="none" stroke={palette.crack} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function LaunchForm() {
  const wallet = useGame((s) => s.wallet)
  const usd = useGame((s) => s.balances.usd)
  const [name, setName] = useState('Amber Owl')
  const [ticker, setTicker] = useState('AMOWL')
  const [devBuy, setDevBuy] = useState<number>(1_000)
  const [antiSniper, setAntiSniper] = useState(true)
  const [vestPct, setVestPct] = useState<number>(0)

  const launch = (target: Element | null) => {
    const r = useGame.getState().launchToken({ name, ticker, devBuy, antiSniper, vestPct, now: clock.now() })
    if (r.status !== 'ok') {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: LAUNCH_ERROR[r.status] })
      return
    }
    play('whoosh', { gain: 0.7 })
    play('stamp', { gain: 0.5 })
    emitAt(target, 'ember', 40, 1.2)
    pushToast({ tone: 'good', title: `$${r.def.ticker} is live`, body: devBuy > 0 ? `Your dev buy of ${fmtUsd(devBuy)} went in first. Snipers come next.` : 'Snipers come next.' })
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        NEW VIRTUAL TOKEN <Info id="launch.page" />
      </p>
      <label className="block">
        <span className="text-amber-dim">Name</span>
        <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} className="mt-0.5 w-full rounded-sm border border-line bg-panel-2 px-2 py-1.5 text-amber outline-none focus:border-amber" />
      </label>
      <label className="mt-2 block">
        <span className="text-amber-dim">Ticker</span>
        <input
          value={ticker}
          maxLength={6}
          onChange={(e) => setTicker(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
          className="mt-0.5 w-full rounded-sm border border-line bg-panel-2 px-2 py-1.5 font-bold tracking-[0.15em] text-amber outline-none focus:border-amber"
        />
      </label>
      <p className="mt-3 flex items-center gap-1.5 text-amber-dim">
        Dev buy <Info id="launch.rug" />
      </p>
      <div className="mt-1 grid grid-cols-4 gap-1">
        {DEMO.manipulation.devBuys.map((a) => (
          <button key={a} type="button" onPointerDown={() => setDevBuy(a)} className={`rounded-sm border px-1 py-1 tabular-nums ${devBuy === a ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
            {a === 0 ? 'none' : `$${fmtInt(a)}`}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-amber-dim">
          Anti-sniper fee <Info id="launch.sniper" />
        </span>
        <button type="button" role="switch" aria-checked={antiSniper} onPointerDown={() => setAntiSniper(!antiSniper)} className={`rounded-sm border px-2 py-0.5 font-bold ${antiSniper ? 'border-data text-data' : 'border-line text-amber-dim'}`}>
          {antiSniper ? 'ON' : 'OFF'}
        </button>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-amber-dim">
        Vesting for you <Info id="launch.vesting" />
      </p>
      <div className="mt-1 grid grid-cols-5 gap-1">
        {DEMO.manipulation.vestPcts.map((v) => (
          <button key={v} type="button" onPointerDown={() => setVestPct(v)} className={`rounded-sm border px-1 py-1 tabular-nums ${vestPct === v ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
            {v}%
          </button>
        ))}
      </div>
      <p className="mt-3 tabular-nums text-amber-dim">
        Costs {DEMO.manipulation.launchFeeGold} gold (demo){devBuy > 0 ? ` + ${fmtUsd(devBuy)} dev buy` : ''}. Opens at ${fmtCompact(marketCap(newCurve(vestPct)))} market cap. <Info id="launch.curve" className="align-middle" />
      </p>
      <button type="button" disabled={!wallet || usd + 1e-9 < devBuy} onPointerDown={(e) => launch(e.currentTarget)} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2 font-bold tracking-[0.1em] text-ink disabled:opacity-40">
        {wallet ? `Launch $${ticker || '…'}` : 'Connect a wallet to launch'}
      </button>
    </section>
  )
}

function YourTokens({ now }: { now: number }) {
  const seed = useGame((s) => s.worldSeed)
  const launches = useGame((s) => s.manip.launches)
  const bags = useGame((s) => s.manip.bags)
  const trades = useGame((s) => s.manip.tokenTrades)
  const forced = useGame((s) => s.manip.forced)
  const handle = useGame((s) => s.wallet?.handle ?? 'you')
  const ids = [...new Set([...launches.map((d) => d.id), ...bags.map((b) => b.tokenId)])]
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        YOUR TOKENS <Info id="launch.bags" />
      </p>
      {ids.length === 0 ? (
        <p className="text-amber-dim">Your launches and bags show up here.</p>
      ) : (
        <ul className="space-y-0.5 tabular-nums">
          {ids.map((id) => {
            const def = findTokenDef(seed, id, launches)
            if (!def || def.launchedAt > now) return null
            const state = tokenStateAt(seed, def, now, trades, handle, forced)
            const mine = bags.filter((b) => b.tokenId === id)
            const tokens = mine.reduce((n, b) => n + b.tokens, 0)
            const cost = mine.reduce((n, b) => n + b.cost, 0)
            const value = tokens > 0 ? sellCurve(state.curve, tokens, feeBpsAt(def.launchedAt, def.antiSniper, now)).out : 0
            return (
              <li key={id}>
                <button type="button" onPointerDown={() => useGame.getState().selectLaunch(id)} className="flex w-full items-center justify-between gap-2 rounded-sm px-1 py-1 text-left hover:bg-amber/5">
                  <span className="min-w-0 truncate">
                    <b className="text-amber">${def.ticker}</b>{' '}
                    <span className="text-amber-dim">
                      {def.you ? 'your launch' : 'bag'} · {STATUS[tokenStatus(def, state, now)].label.toLowerCase()}
                    </span>
                  </span>
                  <span className={tokens === 0 ? 'text-amber-dim' : value >= cost ? 'text-data' : 'text-ember'}>{tokens > 0 ? `${fmtUsd(value)} (${fmtSignedUsd(value - cost)})` : 'sold'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function FeedCard({ def, state, now, selected }: { def: TokenDef; state: TokenState; now: number; selected: boolean }) {
  const status = tokenStatus(def, state, now)
  const change = recentChange(state, now, 5 * 60_000)
  const progress = graduationProgress(state.curve)
  return (
    <li>
      <button
        type="button"
        onPointerDown={() => useGame.getState().selectLaunch(def.id)}
        className={`relative w-full overflow-hidden rounded-lg border p-2.5 text-left text-xs ${selected ? 'border-amber bg-amber/5' : 'border-line bg-panel hover:border-amber-dim'}`}
      >
        {status === 'rugged' && <CardCrack />}
        <span className="relative flex items-center gap-2">
          <TokenGlyph def={def} />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <b className="text-amber">${def.ticker}</b>
              <span className="truncate text-amber-dim">{def.name}</span>
              {def.you && <span className="rounded-sm bg-amber px-1 text-[9px] font-bold text-ink">YOURS</span>}
            </span>
            <span className="block truncate text-[10px] text-amber-faint">
              by {def.you ? 'you' : def.creator} · {fmtAgo(now - def.launchedAt)} ago
            </span>
          </span>
          <StatusChip status={status} />
        </span>
        <span className="relative mt-2 flex items-center justify-between gap-2 tabular-nums">
          <span>
            mcap <b className="text-amber">${fmtCompact(marketCap(state.curve))}</b>
          </span>
          <span className="text-amber-dim">{fmtInt(state.holders)} holders</span>
          <span className={change >= 0 ? 'text-data' : 'text-ember'}>{fmtPct(change * 100, 1)} 5m</span>
        </span>
        <span className="relative mt-1.5 block h-1.5 overflow-hidden rounded-full bg-panel-2">
          <span className={`absolute inset-y-0 left-0 ${status === 'graduated' ? 'bg-data' : status === 'rugged' ? 'bg-ember' : 'bg-amber'}`} style={{ width: `${Math.max(2, progress * 100)}%` }} />
        </span>
        <span className="relative mt-1 flex flex-wrap gap-2 text-[9px] tracking-[0.15em] text-amber-dim">
          <span>{state.curve.graduated ? 'ON THE POOL' : `${Math.round(progress * 100)}% OF THE CURVE`}</span>
          {def.antiSniper && <span>ANTI-SNIPER</span>}
          {def.vestPct > 0 && <span>VESTED {def.vestPct}%</span>}
        </span>
      </button>
    </li>
  )
}

function TokenDetail({ def, state, now }: { def: TokenDef; state: TokenState; now: number }) {
  const wallet = useGame((s) => s.wallet)
  const usd = useGame((s) => s.balances.usd)
  const bags = useGame((s) => s.manip.bags)
  const claimed = useGame((s) => s.manip.feesClaimed[def.id] ?? 0)
  const [amount, setAmount] = useState<number>(250)
  const [confirmRug, setConfirmRug] = useState(false)
  useEffect(() => setConfirmRug(false), [def.id])

  const status = tokenStatus(def, state, now)
  const price = curvePrice(state.curve)
  const feeBps = feeBpsAt(def.launchedAt, def.antiSniper, now)
  const buyPreview = buyCurve(state.curve, amount, feeBps)
  const buyMove = curvePrice(buyPreview.curve) / price - 1
  const bag = bags.find((b) => b.tokenId === def.id && !b.dev) ?? null
  const launchBag = bags.find((b) => b.tokenId === def.id && b.dev) ?? null
  const bagValue = bag ? sellCurve(state.curve, bag.tokens, feeBps).out : 0
  const bagSale = launchBag ? sellCurve(state.curve, launchBag.tokens, feeBps) : null
  const launchBagValue = bagSale?.out ?? 0
  const bagDrop = bagSale ? curvePrice(bagSale.curve) / price - 1 : 0
  const isRug = bagDrop <= RUG_DROP - 1
  const fees = def.you ? Math.max(0, state.curve.creatorFees - claimed) : 0
  const toGraduate = Math.max(0, CURVE.graduationQuote - state.curve.raised)

  const trade = (args: { side: 'buy' | 'sell'; quote?: number; tokens?: number; dev?: boolean }, target: Element | null) => {
    const r = useGame.getState().tradeToken({ tokenId: def.id, ...args, now: clock.now() })
    if (r.status !== 'ok') {
      play('hiss', { gain: 0.4 })
      pushToast({ tone: 'risk', title: r.status === 'no-funds' ? 'Not enough virtual dollars' : r.status === 'no-tokens' ? 'Nothing to sell' : 'This token isn’t trading' })
      return
    }
    if (args.side === 'buy') {
      play('thock', { gain: 0.7 })
      emitAt(target, 'spark', 18, 0.9)
      return
    }
    const won = r.pnl != null && r.pnl >= 0
    play(won ? 'chime' : 'hiss', { gain: 0.45 })
    emitAt(target, won ? 'keycap' : 'steam', 16, 0.8)
    if (args.dev) setConfirmRug(false)
    if (r.pnl != null) pushToast({ tone: won ? 'good' : 'risk', title: `Sold $${def.ticker}`, body: `${fmtUsd(r.quote)} back · ${fmtSignedUsd(r.pnl)}` })
  }

  const claim = (target: Element | null) => {
    const n = useGame.getState().claimCreatorFees(def.id, clock.now())
    if (n <= 0) return
    play('chime', { gain: 0.5 })
    emitAt(target, 'keycap', 16, 0.8)
    pushToast({ tone: 'good', title: `Claimed ${fmtUsd(n)} in creator fees`, body: 'It counts on today’s manipulation board.' })
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs lg:col-span-2 xl:col-span-1">
      <div className="flex items-center gap-2.5">
        <TokenGlyph def={def} large />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2">
            <b className="text-lg text-amber">${def.ticker}</b>
            <span className="text-sm text-amber-dim">{def.name}</span>
            <StatusChip status={status} />
            <Info id="launch.status" />
          </p>
          <p className="text-[11px] text-amber-dim">
            by {def.you ? 'you' : def.creator} · {fmtAgo(now - def.launchedAt)} ago · virtual token, nothing minted
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 tabular-nums">
        <div>
          <p className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
            PRICE <Info id="launch.curve" />
          </p>
          <p className="font-bold text-amber">${fmtPrice(price)}</p>
        </div>
        <div>
          <p className="text-[10px] tracking-[0.15em] text-amber-dim">MARKET CAP</p>
          <p className="font-bold text-amber">${fmtCompact(marketCap(state.curve))}</p>
        </div>
        <div>
          <p className="text-[10px] tracking-[0.15em] text-amber-dim">HOLDERS</p>
          <p className="font-bold text-amber">{fmtInt(state.holders)}</p>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
          <span className="flex items-center gap-1.5 text-amber-dim">
            {state.curve.graduated ? 'Graduated · trading on the pool' : `${fmtUsd(state.curve.raised)} raised of ${fmtUsd(CURVE.graduationQuote)}`} <Info id="launch.graduation" />
          </span>
          {!state.curve.graduated && <span className="text-amber">{fmtUsd(toGraduate)} to go</span>}
        </div>
        <div className="relative mt-1.5 h-2.5 rounded-full bg-panel-2">
          <div className={`absolute inset-y-0 left-0 rounded-full ${state.curve.graduated ? 'bg-data' : status === 'rugged' ? 'bg-ember' : 'bg-amber'}`} style={{ width: `${Math.max(1.5, graduationProgress(state.curve) * 100)}%` }} />
          <span className={`absolute -right-1 -top-2 ${state.curve.graduated ? 'text-data' : 'text-amber-dim'}`}>
            <RocketGlyph size={12} />
          </span>
        </div>
      </div>

      <div className="mt-3 h-[190px]">
        <CandleChart candles={state.candles.slice(-120)} seriesKey={def.id} />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-dim">
        <span className="flex items-center gap-1">
          fee now <b className={feeBps > CURVE.feeBps ? 'text-ember' : 'text-amber'}>{fmtFee(feeBps)}</b>
          {feeBps > CURVE.feeBps ? ' anti-sniper' : ''} <Info id="launch.sniper" />
        </span>
        <span className="flex items-center gap-1">
          half to the creator <Info id="launch.fees" />
        </span>
        {def.vestPct > 0 && (
          <span className="flex items-center gap-1">
            {def.vestPct}% vested <Info id="launch.vesting" />
          </span>
        )}
      </div>

      <div className="mt-3 rounded-md border border-line p-2.5">
        <p className="flex justify-between text-[10px] tracking-[0.2em] text-amber-dim">
          <span>BUY ${def.ticker}</span>
          <span className="tabular-nums tracking-normal">balance {fmtUsd(usd)}</span>
        </p>
        <div className="mt-1.5 grid grid-cols-4 gap-1">
          {DEMO.manipulation.buys.map((a) => (
            <button key={a} type="button" onPointerDown={() => setAmount(a)} className={`rounded-sm border px-1 py-1 tabular-nums ${amount === a ? 'border-data bg-data text-ink' : 'border-line text-amber'}`}>
              ${fmtInt(a)}
            </button>
          ))}
        </div>
        <p className="mt-1.5 tabular-nums text-amber-dim">
          ≈ {fmtCompact(buyPreview.out)} tokens · moves the price {fmtPct(buyMove * 100, 1)}
          {buyPreview.graduatedNow ? ' · this buy graduates it' : ''} <Info id="launch.curve" className="align-middle" />
        </p>
        <button type="button" disabled={!wallet || usd + 1e-9 < amount} onPointerDown={(e) => trade({ side: 'buy', quote: amount }, e.currentTarget)} className="pressable mt-2 w-full rounded-md bg-data px-3 py-1.5 font-bold text-ink disabled:opacity-40">
          {wallet ? `Buy · ${fmtUsd(amount)}` : 'Connect a wallet to trade'}
        </button>
      </div>

      {bag && (
        <div className="mt-2 rounded-md border border-line p-2.5 tabular-nums">
          <p className="flex justify-between gap-2">
            <span className="text-[10px] tracking-[0.2em] text-amber-dim">YOUR BAG</span>
            <span>
              {fmtCompact(bag.tokens)} tokens · cost {fmtUsd(bag.cost)}
            </span>
          </p>
          <p className="mt-0.5 flex justify-between gap-2">
            <span className="flex items-center gap-1 text-amber-dim">
              if sold now <Info id="launch.bags" />
            </span>
            <b className={bagValue >= bag.cost ? 'text-data' : 'text-ember'}>
              {fmtUsd(bagValue)} ({fmtSignedUsd(bagValue - bag.cost)})
            </b>
          </p>
          <div className="mt-1.5 grid grid-cols-3 gap-1">
            {[0.25, 0.5, 1].map((f) => (
              <button key={f} type="button" onPointerDown={(e) => trade({ side: 'sell', tokens: bag.tokens * f }, e.currentTarget)} className="pressable rounded-sm border border-ember px-1 py-1 font-bold text-ember">
                Sell {f * 100}%
              </button>
            ))}
          </div>
        </div>
      )}

      {def.you && (
        <div className="mt-2 rounded-md border border-amber-dim p-2.5 tabular-nums">
          <p className="text-[10px] tracking-[0.2em] text-amber">YOUR LAUNCH</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-amber-dim">
              creator fees <Info id="launch.fees" />
            </span>
            <span className="flex items-center gap-2">
              <b className="text-amber">{fmtUsd(fees)}</b>
              <button type="button" disabled={fees < 0.01} onPointerDown={(e) => claim(e.currentTarget)} className="pressable rounded-sm border border-amber px-2 py-0.5 font-bold text-amber disabled:opacity-40">
                Claim
              </button>
            </span>
          </div>
          {launchBag ? (
            <>
              <p className="mt-2 flex justify-between gap-2">
                <span className="text-amber-dim">launch bag</span>
                <span>
                  {fmtCompact(launchBag.tokens)} tokens · {fmtUsd(launchBagValue)} ({fmtSignedUsd(launchBagValue - launchBag.cost)})
                </span>
              </p>
              <button
                type="button"
                onPointerDown={(e) => (confirmRug ? trade({ side: 'sell', tokens: launchBag.tokens, dev: true }, e.currentTarget) : setConfirmRug(true))}
                className={`pressable mt-1.5 w-full rounded-md border-2 px-3 py-1.5 font-bold ${confirmRug ? 'border-ember bg-ember text-ink' : 'border-ember text-ember'}`}
              >
                {confirmRug ? `Confirm: sell it all for ≈ ${fmtUsd(launchBagValue)}` : `${isRug ? 'Rug: sell' : 'Sell'} the launch bag · price ${fmtPct(bagDrop * 100, 0)}`}
              </button>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-amber-dim">
                {confirmRug ? (isRug ? 'Everyone who bought loses, and the sale shows as RUG on the trade list.' : 'The sale shows on the trade list as yours.') : 'A bag that knocks a fifth off the price in one sale is a rug.'} <Info id="launch.rug" />
              </p>
            </>
          ) : (
            <p className="mt-2 text-amber-dim">{def.devBuy > 0 ? 'Launch bag sold.' : 'No dev buy at launch.'}</p>
          )}
          {def.vestPct > 0 && (
            <p className="mt-1 text-[11px] text-amber-dim">
              {def.vestPct}% of the supply is locked for you: nothing unlocks for {DEMO.manipulation.vestCliffDays} days, then it unlocks over {DEMO.manipulation.vestDays} days.
            </p>
          )}
        </div>
      )}

      <div className="mt-3">
        <p className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
          TRADES · CROWD NAMES STAY HIDDEN <Info id="manip.records" />
        </p>
        <ul className="mt-1 space-y-px tabular-nums">
          {state.trades
            .slice(-10)
            .reverse()
            .map((t, i) => {
              const k = KIND[t.kind]
              const who = t.kind === 'you' ? 'you' : t.kind === 'dev' || t.kind === 'rug' ? (def.you ? 'you' : def.creator) : 'anon'
              return (
                <li key={`${t.at}-${i}`} className="flex items-center gap-2">
                  <span className="w-12 text-amber-faint">{fmtAgo(now - t.at)}</span>
                  <span className={`inline-block w-12 rounded-sm text-center text-[9px] font-bold tracking-[0.1em] ${k.className}`}>{k.label}</span>
                  <span className="min-w-0 flex-1 truncate text-amber-dim">{who}</span>
                  <span className={t.side === 'buy' ? 'text-data' : 'text-ember'}>
                    {t.side} {fmtUsd(t.quote)}
                  </span>
                </li>
              )
            })}
        </ul>
      </div>
    </section>
  )
}

export function Launch() {
  const seed = useGame((s) => s.worldSeed)
  const launches = useGame((s) => s.manip.launches)
  const trades = useGame((s) => s.manip.tokenTrades)
  const forced = useGame((s) => s.manip.forced)
  const selectedId = useGame((s) => s.launchSelected)
  const handle = useGame((s) => s.wallet?.handle ?? 'you')
  const now = useClockNow(1_000)
  const graduatedSeen = useRef<Set<string> | null>(null)

  const feed = feedTokens(seed, now, launches).map((def) => ({ def, state: tokenStateAt(seed, def, now, trades, handle, forced) }))
  const pickedDef = selectedId ? findTokenDef(seed, selectedId, launches) : null
  const selected = pickedDef && pickedDef.launchedAt <= now ? { def: pickedDef, state: tokenStateAt(seed, pickedDef, now, trades, handle, forced) } : (feed[0] ?? null)

  // The token on screen graduated or got rugged in the last seconds: the big moment, once.
  // The engine already gives it for tokens the player launched or holds.
  useEffect(() => {
    if (!selected) return
    const { def, state } = selected
    const game = useGame.getState()
    if (def.you || game.manip.bags.some((b) => b.tokenId === def.id)) return
    for (const kind of ['graduated', 'rugged'] as const) {
      const at = kind === 'graduated' ? state.graduatedAt : state.ruggedAt
      const key = `${kind}:${def.id}`
      if (at == null || now - at > 15_000 || game.manip.seen.includes(key)) continue
      game.markManipSeen(key)
      game.showManip({ kind, tokenId: def.id, ticker: def.ticker, name: def.name, role: 'watcher', marketCap: marketCap(state.curve), change: kind === 'rugged' ? rugDrop(state) : recentChange(state, now, 3 * 60_000), proceeds: null, at: now })
    }
  })

  // Other graduations in the feed get a quieter note.
  useEffect(() => {
    const first = graduatedSeen.current == null
    const known = graduatedSeen.current ?? new Set<string>()
    graduatedSeen.current = known
    for (const { def, state } of feed) {
      if (state.graduatedAt == null || known.has(def.id)) continue
      known.add(def.id)
      if (first || def.id === selected?.def.id) continue
      play('whoosh', { gain: 0.4 })
      pushToast({ tone: 'good', title: `$${def.ticker} graduated`, body: `Filled its curve and moved to the pool at $${fmtCompact(marketCap(state.curve))}.` })
    }
  })

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1320px] px-3 py-4">
        <header className="mb-4">
          <p className="flex flex-wrap items-center gap-2 text-[10px] tracking-[0.35em] text-amber-dim">
            MANIPULATION MODE · VIRTUAL TOKEN LAUNCH
            <span className="rounded-sm border border-dashed border-data px-1.5 py-0.5 tracking-[0.2em] text-data">VIRTUAL TOKENS</span>
            <Info id="launch.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">Launch a token</h1>
          <p className="mt-1 max-w-[72ch] text-sm text-amber/85">
            Jupiter Studio’s bonding-curve rules, with virtual dollars. Buys push the price up the curve, a full curve graduates to a pool, and the creator earns half the fees. Pumps, snipers and rugs, without minting anything real.{' '}
            <Link to="/manipulation" className="text-amber underline decoration-amber-dim underline-offset-2">
              The simulated market →
            </Link>
          </p>
        </header>
        <div className="grid gap-3 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_390px]">
          <div className="space-y-3">
            <LaunchForm />
            <YourTokens now={now} />
          </div>
          <section className="min-w-0">
            <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              LIVE LAUNCHES · LAST 90 MINUTES <Info id="launch.feed" />
            </p>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {feed.map(({ def, state }) => (
                <FeedCard key={def.id} def={def} state={state} now={now} selected={def.id === selected?.def.id} />
              ))}
            </ul>
          </section>
          {selected && <TokenDetail def={selected.def} state={selected.state} now={now} />}
        </div>
      </main>
    </div>
  )
}
