import { motion, useReducedMotion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '../config/demo-params'
import { fmtAmount, fmtInt } from '../core/format'
import { createRng } from '../core/rng'
import { useClockNow } from '../core/useTicker'
import { DAY_MS, utcMidnight } from '../sim/competition'
import { shortAddress } from '../sim/handles'
import { demoMintAddress } from '../sim/nft'
import { LANE_POOL_KEYS } from '../sim/rewards'
import { useGame, utcDayKey } from '../store/store'

const SUPPLY = 21_000_000
const CRAFT_LANES = 3
const DAILY = CRAFT_LANES * LANE_POOL_KEYS
// The panel pretends the game has been live for this many days.
const DEMO_DAY = 214

type Revenue = { start: number; total: number; h2oSales: number; referral: number; platform: number }
type Day = { start: number; budget: number; short: number; revenue: Revenue }

function revenueOf(seed: string, start: number): Revenue {
  const rng = createRng(`${seed}:transparency:${utcDayKey(start)}`)
  const h2oSales = Math.max(400, 1_640 + rng.normal() * 430)
  const referral = Math.max(80, 390 + rng.normal() * 130)
  const platform = Math.max(60, 300 + rng.normal() * 100)
  return { start, total: h2oSales + referral + platform, h2oSales, referral, platform }
}

// A day's revenue is the next day's announced buyback budget.
function dayModel(seed: string, start: number): Day {
  const revenue = revenueOf(seed, start - DAY_MS)
  return { start, budget: revenue.total, short: Math.max(0, DAILY - revenue.total), revenue }
}

// Sellers reach the 1 USDT order unevenly, busier in the European and US sessions.
function fillCurve(seed: string, dayStart: number): number[] {
  const rng = createRng(`${seed}:buyback-fill:${utcDayKey(dayStart)}`)
  const buckets = 288
  const cum = [0]
  for (let i = 0; i < buckets; i++) {
    const hour = (i / buckets) * 24
    const session = 0.6 + 0.5 * Math.exp(-((hour - 9) ** 2) / 8) + 0.7 * Math.exp(-((hour - 15) ** 2) / 10)
    cum.push(cum[i]! + rng.range(0.2, 1.8) * session)
  }
  const total = cum[buckets]!
  return cum.map((v) => v / total)
}

function curveAt(cum: readonly number[], frac: number): number {
  const pos = Math.min(1, Math.max(0, frac)) * (cum.length - 1)
  const i = Math.floor(pos)
  const a = cum[i]!
  const b = cum[Math.min(cum.length - 1, i + 1)]!
  return a + (b - a) * (pos - i)
}

const fmtDay = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({ id: i, row: (i * 3) % 5, delay: (i * 0.23) % 2.4, rest: 0.3 + ((i * 5) % 7) * 0.12 }))

function Vacuum({ running, asks }: { running: boolean; asks: Array<{ price: string; size: string }> }) {
  const reduce = useReducedMotion()
  return (
    <svg viewBox="0 0 480 150" className="h-auto w-full text-amber" role="img" aria-label="Sell orders at 1.00 USDT flowing into the buyback order">
      <defs>
        <linearGradient id="vacuum-cone" x1="0" x2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      {asks.map((a, i) => (
        <g key={a.price + i}>
          <rect x={8} y={14 + i * 25} width={150} height={21} rx={2} className="fill-panel-2 stroke-line" />
          <text x={16} y={28 + i * 25} className="fill-amber-dim text-[10px]">
            ASK {a.price}
          </text>
          <text x={150} y={28 + i * 25} textAnchor="end" className="fill-amber text-[10px]">
            {a.size}
          </text>
        </g>
      ))}
      <path d="M166 8 L392 58 L392 92 L166 142 Z" fill="url(#vacuum-cone)" className={running && !reduce ? 'animate-pulse' : ''} />
      <path d="M392 50 L436 38 L474 38 L474 112 L436 112 L392 100 Z" className="fill-panel-2 stroke-amber" strokeWidth={1.5} />
      <text x={434} y={72} textAnchor="middle" className="fill-amber-dim text-[8px]">
        BID
      </text>
      <text x={434} y={86} textAnchor="middle" className="fill-amber text-[11px] font-bold">
        1.00
      </text>
      {running &&
        !reduce &&
        PARTICLES.map((p) => {
          const y0 = 24 + p.row * 25
          return (
            <motion.g
              key={p.id}
              initial={{ x: 150, y: y0, opacity: 0 }}
              animate={{ x: [150, 280, 398], y: [y0, (y0 + 75) / 2, 75], opacity: [0, 1, 0], scale: [1, 0.85, 0.2] }}
              transition={{ duration: 1.6, delay: p.delay, repeat: Infinity, repeatDelay: p.rest, ease: 'easeIn', times: [0, 0.5, 1] }}
            >
              <rect x={-6} y={-6} width={12} height={12} rx={2} className="fill-amber/25 stroke-amber" strokeWidth={1} />
            </motion.g>
          )
        })}
    </svg>
  )
}

function Figure({ label, info, value, sub, address }: { label: string; info: ReactNode; value: string; sub: string; address: string }) {
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-line/60 py-2.5 last:border-b-0">
      <span className="flex items-center gap-1.5 text-[11px] tracking-[0.12em] text-amber-dim">
        {label} {info}
      </span>
      <span className="text-right text-base font-bold tabular-nums text-amber">{value}</span>
      <span className="text-[10px] text-amber-faint">{sub}</span>
      <span className="text-right font-mono text-[10px] text-amber-faint">{shortAddress(address)}</span>
    </li>
  )
}

function HistoryChart({ days, selected, onSelect }: { days: readonly Day[]; selected: number; onSelect: (i: number) => void }) {
  const W = 600
  const H = 180
  const P = 16
  const base = H - 22
  const max = Math.max(DAILY * 1.3, ...days.map((d) => d.budget))
  const bw = (W - P * 2) / days.length
  const y = (v: number) => base - (v / max) * (base - 14)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Buyback budget against the 1,875 USDT need over the last 30 days">
      {days.map((d, i) => {
        const weak = d.short > 0
        const on = selected === i
        return (
          <g key={d.start} onPointerDown={() => onSelect(i)} className="cursor-pointer">
            <rect x={P + i * bw} y={6} width={bw} height={base - 6} className={on ? 'fill-amber/10' : 'fill-transparent'} />
            <rect x={P + i * bw + 2} y={y(d.budget)} width={bw - 4} height={base - y(d.budget)} rx={1} className={weak ? (on ? 'fill-ember' : 'fill-ember/70') : on ? 'fill-data' : 'fill-data/45'} />
          </g>
        )
      })}
      <line x1={P} x2={W - P} y1={y(DAILY)} y2={y(DAILY)} className="stroke-amber" strokeDasharray="5 4" />
      <text x={W - P} y={y(DAILY) - 5} textAnchor="end" className="fill-amber text-[10px]">
        need {fmtInt(DAILY)} USDT
      </text>
      <line x1={P} x2={W - P} y1={base} y2={base} className="stroke-line" />
      <text x={P} y={H - 6} className="fill-amber-dim text-[10px]">
        {fmtDay(days[0]!.start)}
      </text>
      <text x={W - P} y={H - 6} textAnchor="end" className="fill-amber-dim text-[10px]">
        {fmtDay(days[days.length - 1]!.start)}
      </text>
    </svg>
  )
}

export function Transparency() {
  const seed = useGame((s) => s.worldSeed)
  const now = useClockNow(1_000)
  const todayStart = utcMidnight(now)
  const frac = (now - todayStart) / DAY_MS

  const model = useMemo(() => {
    const r = createRng(`${seed}:transparency-open:${utcDayKey(todayStart)}`)
    const history = Array.from({ length: 30 }, (_, i) => dayModel(seed, todayStart - (30 - i) * DAY_MS))
    return {
      history,
      today: dayModel(seed, todayStart),
      // Today's revenue, earned through the day, is tomorrow's budget.
      revenueToday: revenueOf(seed, todayStart),
      curve: fillCurve(seed, todayStart),
      stockOpen: Math.round(r.range(36_000, 52_000)),
      stockDrift: r.range(600, 1_700),
      h2oTreasuryOpen: Math.round(r.range(7_600_000, 8_900_000)),
      lockedOpen: Math.round(r.range(170_000, 210_000)),
      lockedDrift: r.range(-2_000, 3_500),
      asks: [1.0, 1.0, 1.0, 1.01, 1.02].map((p) => ({ price: p.toFixed(2), size: `${fmtInt(Math.round(r.range(40, 900)))} KEYS` })),
    }
  }, [seed, todayStart])

  const addresses = useMemo(
    () => ({
      reserve: demoMintAddress(`${seed}:address:reserve`),
      market: demoMintAddress(`${seed}:address:keys-market`),
      keysTreasury: demoMintAddress(`${seed}:address:keys-treasury`),
      h2oTreasury: demoMintAddress(`${seed}:address:h2o-treasury`),
      referral: demoMintAddress(`${seed}:address:referral`),
      vote: demoMintAddress(`${seed}:address:vote-lock`),
    }),
    [seed],
  )

  const lastWeak = model.history.map((d) => d.short > 0).lastIndexOf(true)
  const [picked, setPicked] = useState<number | null>(null)
  const selected = picked ?? (lastWeak >= 0 ? lastWeak : model.history.length - 1)
  const day = model.history[selected]!

  // Today's budget is yesterday's revenue, capped at what was distributed.
  const target = Math.min(DAILY, model.today.budget)
  const filled = target * curveAt(model.curve, frac)
  const revenueSoFar = model.revenueToday.total * frac
  const reserve = target - filled + revenueSoFar
  const stock = model.stockOpen + model.stockDrift * frac
  const keysTreasury = SUPPLY - DAILY * (DEMO_DAY - 1)
  const h2oTreasury = model.h2oTreasuryOpen - (model.revenueToday.h2oSales * frac) / DEMO.nft.h2oUsd
  const referralToday = model.revenueToday.referral * frac
  // The last 30 full days of referral revenue, yesterday's included.
  const referral30 = [...model.history.slice(1), model.today].reduce((n, d) => n + d.revenue.referral, 0)
  const locked = model.lockedOpen + model.lockedDrift * frac
  const weakDays = model.history.filter((d) => d.short > 0).length

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              TRANSPARENCY · DAY {DEMO_DAY} · DEMO DATA <Info id="transparency.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-balance text-amber sm:text-4xl">The buyback, in the open</h1>
            <p className="mt-1 max-w-[62ch] text-sm text-amber/85">
              Every day we buy back at $1 with the announced budget. Anyone can check it here, weak days included.
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-[10px] text-amber-faint">
            addresses are demo accounts <Info id="transparency.addresses" />
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          <section className="rounded-lg border border-line bg-panel p-3">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
              TODAY’S BUYBACK <Info id="transparency.buyback" />
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="font-forge text-4xl font-bold tabular-nums text-amber">{fmtInt(Math.floor(filled))}</span>
              <span className="text-sm text-amber-dim">of {fmtInt(Math.round(target))} KEYS bought back at 1.00 USDT</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel-2">
              <div className="h-full origin-left rounded-full bg-amber transition-transform duration-700" style={{ transform: `scaleX(${target > 0 ? filled / target : 0})` }} />
            </div>
            <Vacuum running={filled < target - 0.5} asks={model.asks} />
            <p className="text-[11px] text-amber-dim">
              Players’ sell orders at 1.00 fill the company’s bid in the order they were placed. The company waits in the same queue.
            </p>
            {target < DAILY && (
              <p className="mt-2 rounded-sm border border-ember/60 px-2 py-1.5 text-[11px] text-ember">
                Weak day: yesterday’s revenue covers {fmtInt(Math.round(target))} of {fmtInt(DAILY)} KEYS. {fmtInt(Math.round(DAILY - target))} KEYS stay in circulation.
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-panel px-3 py-1">
            <ul>
              <Figure label="BUYBACK RESERVE" info={<Info id="transparency.reserve" />} value={`${fmtInt(Math.round(reserve))} USDC`} sub="not deposited anywhere" address={addresses.reserve} />
              <Figure label="KEYS FOR SALE" info={<Info id="transparency.stock" />} value={`${fmtInt(Math.round(stock))} KEYS`} sub="buyback, forge, packs, fees" address={addresses.market} />
              <Figure label="KEYS TREASURY" info={<Info id="transparency.treasuries" />} value={`${fmtInt(keysTreasury)} KEYS`} sub={`next payout ${fmtInt(DAILY)} at 00:00 UTC`} address={addresses.keysTreasury} />
              <Figure label="H2O TREASURY" info={<Info id="transparency.treasuries" />} value={`${fmtInt(Math.round(h2oTreasury))} H2O`} sub="sells H2O, pays H2O rewards" address={addresses.h2oTreasury} />
              <Figure
                label="REFERRAL FEES"
                info={<Info id="transparency.referral" />}
                value={`${fmtAmount(referralToday, 2)} USDC`}
                sub={`today · ${fmtInt(Math.round(referral30))} USDC in 30 days`}
                address={addresses.referral}
              />
              <Figure label="LOCKED FOR VOTING" info={<Info id="transparency.locked" />} value={`${fmtInt(Math.round(locked))} KEYS`} sub="the company does not vote" address={addresses.vote} />
            </ul>
          </section>
        </div>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
              LAST 30 DAYS · {weakDays} WEAK {weakDays === 1 ? 'DAY' : 'DAYS'} <Info id="transparency.history" />
            </p>
            <p className="text-[10px] text-amber-faint">tap a bar</p>
          </div>
          <HistoryChart days={model.history} selected={selected} onSelect={setPicked} />
          <div className="mt-1 grid gap-x-6 gap-y-1 text-xs tabular-nums sm:grid-cols-2">
            <p>
              <b className="text-amber">{fmtDay(day.start)}</b>
              <span className="text-amber-dim"> · budget </span>
              {fmtInt(Math.round(day.budget))} USDT
            </p>
            <p className="text-amber-dim">
              {fmtDay(day.revenue.start)} revenue: H2O sales {fmtInt(Math.round(day.revenue.h2oSales))} · referral {fmtInt(Math.round(day.revenue.referral))} · platform fee{' '}
              {fmtInt(Math.round(day.revenue.platform))}
            </p>
            {day.short > 0 ? (
              <p className="text-ember sm:col-span-2">
                Short by {fmtInt(Math.round(day.short))} USDT: {fmtInt(Math.round(day.short))} of that day’s {fmtInt(DAILY)} KEYS stayed in circulation.
              </p>
            ) : (
              <p className="text-data sm:col-span-2">Covered: all {fmtInt(DAILY)} KEYS distributed that day were bought back at 1 USDT.</p>
            )}
          </div>
        </section>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
            EMISSION AND BUYBACK LOAD <Info id="transparency.emission" />
          </p>
          <p className="mt-1 text-xs text-amber/85">3 Craft lanes × 625 KEYS: trade PnL average, account % and team. Weekly, monthly and season rewards come on top.</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-xs tabular-nums">
              <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
                <tr className="border-b border-line">
                  <th className="py-1.5 font-normal">PERIOD</th>
                  <th className="py-1.5 text-right font-normal">KEYS DISTRIBUTED</th>
                  <th className="py-1.5 text-right font-normal">BUYBACK AT 1 USDT</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['Day', DAILY],
                  ['Month (30 days)', DAILY * 30],
                  ['Year', DAILY * 365],
                ].map(([label, v]) => (
                  <tr key={label} className="border-b border-line/60">
                    <td className="py-1.5 text-amber-dim">{label}</td>
                    <td className="py-1.5 text-right text-amber">{fmtInt(Number(v))}</td>
                    <td className="py-1.5 text-right text-amber">{fmtInt(Number(v))} USDT</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-1.5 text-amber-dim">21 million KEYS last</td>
                  <td className="py-1.5 text-right text-amber" colSpan={2}>
                    ~{Math.round(SUPPLY / DAILY / 365)} years ({fmtInt(SUPPLY / DAILY)} days)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-amber-dim">We never say “the $1 floor is guaranteed”. On a day revenue falls short, the difference stays in circulation and the day stays on this page.</p>
        </section>
      </main>
    </div>
  )
}
