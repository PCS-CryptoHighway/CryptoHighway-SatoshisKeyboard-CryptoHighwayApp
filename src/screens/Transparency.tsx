import { motion, useReducedMotion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import type { LedgerDay } from '../api/topluluk'
import { ServerLine } from '../components/community/ServerLine'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { fmtAmount, fmtInt, fmtKeys, fmtKeysNumber, fmtNum, fmtPercent, fmtSignedUsd, fmtUsd, KEY_PER_KEYS } from '@ch/sk-core/core/format'
import { createRng } from '@ch/sk-core/core/rng'
import { useClockNow } from '../core/useTicker'
import { DAY_MS, utcMidnight } from '@ch/sk-core/rules/competition'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { demoMintAddress } from '@ch/sk-core/rules/nft'
import { LANE_POOL_KEYS } from '@ch/sk-core/rules/rewards'
import { useServerLedger, useServerLedgerDay } from '../store/sunucu/topluluk'
import { useGame, utcDayKey } from '../store/store'
import { i18n, useTranslation } from '../i18n'
import { currentLang } from '../i18n/lang'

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

// Sellers reach the 1 USDC order unevenly, busier in the European and US sessions.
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

// The ledger's six figures, named even while their numbers wait for the game server (KARAR 21).
const FIGURES = [
  ['reserve', 'transparency.reserve'],
  ['stock', 'transparency.stock'],
  ['keysTreasury', 'transparency.treasuries'],
  ['h2oTreasury', 'transparency.treasuries'],
  ['referral', 'transparency.referral'],
  ['locked', 'transparency.locked'],
] as const

const fmtDay = (ms: number) => new Date(ms).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', timeZone: 'UTC' })

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({ id: i, row: (i * 3) % 5, delay: (i * 0.23) % 2.4, rest: 0.3 + ((i * 5) % 7) * 0.12 }))

function Vacuum({ running, asks }: { running: boolean; asks: Array<{ price: string; size: string }> }) {
  const { t } = useTranslation('transparency')
  const reduce = useReducedMotion()
  return (
    <svg viewBox="0 0 480 150" className="h-auto w-full text-amber" role="img" aria-label={t('vacuum.label')}>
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
            {t('vacuum.ask', { price: a.price })}
          </text>
          <text x={150} y={28 + i * 25} textAnchor="end" className="fill-amber text-[10px]">
            {a.size}
          </text>
        </g>
      ))}
      <path d="M166 8 L392 58 L392 92 L166 142 Z" fill="url(#vacuum-cone)" className={running && !reduce ? 'animate-pulse' : ''} />
      <path d="M392 50 L436 38 L474 38 L474 112 L436 112 L392 100 Z" className="fill-panel-2 stroke-amber" strokeWidth={1.5} />
      <text x={434} y={72} textAnchor="middle" className="fill-amber-dim text-[8px]">
        {t('vacuum.bid')}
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
  const { t } = useTranslation('transparency')
  const W = 600
  const H = 180
  const P = 16
  const base = H - 22
  const max = Math.max(DAILY * 1.3, ...days.map((d) => d.budget))
  const bw = (W - P * 2) / days.length
  const y = (v: number) => base - (v / max) * (base - 14)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t('chart.label', { need: fmtInt(DAILY, currentLang()) })}>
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
        {t('chart.need', { need: fmtInt(DAILY, currentLang()) })}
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

// The emission rule is the game's design, not a ledger figure: it stands with or without the server.
function Emission() {
  const { t } = useTranslation('transparency')
  return (
    <section className="mt-4 rounded-lg border border-line bg-panel p-3">
      <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
        {t('emission.title')} <Info id="transparency.emission" />
      </p>
      <p className="mt-1 text-xs text-amber/85">{t('emission.lead')}</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-xs tabular-nums">
          <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
            <tr className="border-b border-line">
              <th className="py-1.5 font-normal">{t('emission.period')}</th>
              <th className="py-1.5 text-right font-normal">{t('emission.distributed')}</th>
              <th className="py-1.5 text-right font-normal">{t('emission.buyback')}</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['day', DAILY],
              ['month', DAILY * 30],
              ['year', DAILY * 365],
            ].map(([period, v]) => (
              <tr key={period} className="border-b border-line/60">
                <td className="py-1.5 text-amber-dim">{t(`emission.${period}`)}</td>
                <td className="py-1.5 text-right text-amber">{fmtKeysNumber(Number(v) * KEY_PER_KEYS, currentLang())}</td>
                <td className="py-1.5 text-right text-amber">{fmtInt(Number(v), currentLang())} USDC</td>
              </tr>
            ))}
            <tr>
              <td className="py-1.5 text-amber-dim">{t('emission.supplyLasts')}</td>
              <td className="py-1.5 text-right text-amber" colSpan={2}>
                {t('emission.supplySpan', { years: Math.round(SUPPLY / DAILY / 365), days: fmtInt(SUPPLY / DAILY, currentLang()) })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-amber-dim">{t('emission.noFloor')}</p>
    </section>
  )
}

// ── the game's own ledger (GET /sk/transparency) ─────────────────────────────────────────────────────────────────
// Every figure is a sum of the game server's ledger rows for one UTC day (EconomyMutation, keys `sk-…`): today live
// and unsigned, the last 30 days signed. The buyback, its reserve and its addresses are Phase 3 (M3 §5.7): the ledger
// does not carry them, so they are named with no number.

const fmtLedgerDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', timeZone: 'UTC' })

function LedgerFigures({ d }: { d: LedgerDay }) {
  const { t } = useTranslation('transparency')
  const rows: Array<[string, string]> = [
    [t('ledger.net'), fmtSignedUsd(d.netUsd, currentLang())],
    [t('ledger.minted'), fmtUsd(d.mintedUsd, currentLang())],
    [t('ledger.burned'), fmtUsd(d.burnedUsd, currentLang())],
    [t('ledger.arcade'), t('ledger.stakedPaid', { staked: fmtUsd(d.arcade.stakedUsd, currentLang()), paid: fmtUsd(d.arcade.paidUsd + d.arcade.refundedUsd, currentLang()) })],
    [t('ledger.arcadePaidPct'), d.arcade.paidPct == null ? '—' : fmtPercent(d.arcade.paidPct, currentLang(), { min: 0, max: 2 })],
    [t('ledger.positions'), t('ledger.marginPaid', { margin: fmtUsd(d.positions.marginUsd, currentLang()), paid: fmtUsd(d.positions.paidUsd, currentLang()) })],
    [t('ledger.events'), t('ledger.stakedPaid', { staked: fmtUsd(d.events.stakedUsd, currentLang()), paid: fmtUsd(d.events.paidUsd, currentLang()) })],
    [t('ledger.launch'), fmtUsd(d.launch.feesUsd, currentLang())],
    [t('ledger.keysMinted'), d.keysMinted == null ? t('ledger.notMeasured') : fmtKeysNumber(Math.round(d.keysMinted * KEY_PER_KEYS), currentLang())],
    [t('ledger.h2oPaid'), fmtAmount(d.h2oPaid, currentLang(), 2)],
    [t('ledger.goldPaid'), fmtInt(d.goldPaid, currentLang())],
  ]
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-xs tabular-nums">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-amber-dim">{label}</dt>
          <dd className="text-right text-amber">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Signature({ d }: { d: LedgerDay }) {
  const { t } = useTranslation('transparency')
  if (d.partial) return <p className="text-[11px] text-amber-dim">{t('ledger.partial')}</p>
  if (!d.signature) return <p className="text-[11px] text-ember">{t('ledger.unsigned')}</p>
  return <p className="text-[11px] text-amber-dim">{t('ledger.signed', { key: d.signatureKeyId ?? '—' })}</p>
}

function Trace({ d }: { d: LedgerDay }) {
  const { t } = useTranslation('transparency')
  if (d.trace.length === 0) return <p className="mt-2 text-xs text-amber-dim">{t('ledger.quietDay')}</p>
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full min-w-[420px] text-left text-xs tabular-nums">
        <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
          <tr className="border-b border-line">
            <th className="py-1.5 font-normal">{t('ledger.kind')}</th>
            <th className="py-1.5 text-right font-normal">{t('ledger.rows')}</th>
            <th className="py-1.5 text-right font-normal">{t('ledger.usd')}</th>
            <th className="py-1.5 text-right font-normal">{t('ledger.gold')}</th>
            <th className="py-1.5 text-right font-normal">{t('ledger.h2o')}</th>
          </tr>
        </thead>
        <tbody>
          {d.trace.map((r) => (
            <tr key={r.kind} className="border-b border-line/60">
              <td className="py-1.5 font-mono text-[10px] text-amber-dim">{r.kind}</td>
              <td className="py-1.5 text-right text-amber">{fmtInt(r.rows, currentLang())}</td>
              <td className="py-1.5 text-right text-amber">{fmtSignedUsd(r.usd, currentLang())}</td>
              <td className="py-1.5 text-right text-amber">{fmtInt(r.gold, currentLang())}</td>
              <td className="py-1.5 text-right text-amber">{fmtAmount(r.h2o, currentLang(), 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function LedgerHistory({ days, picked, onPick }: { days: readonly LedgerDay[]; picked: string | null; onPick: (day: string) => void }) {
  const { t } = useTranslation('transparency')
  const W = 600
  const H = 150
  const P = 16
  const base = H - 22
  // Oldest on the left. The bar is the day's ledger rows: how much the game's economy moved, never a made-up revenue.
  const series = [...days].reverse()
  const max = Math.max(1, ...series.map((d) => d.rows))
  const bw = (W - P * 2) / Math.max(1, series.length)
  const y = (v: number) => base - (v / max) * (base - 14)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t('ledger.chartLabel', { n: series.length })}>
      {series.map((d, i) => {
        const on = picked === d.day
        return (
          <g key={d.day} onPointerDown={() => onPick(d.day)} className="cursor-pointer">
            <rect x={P + i * bw} y={6} width={bw} height={base - 6} className={on ? 'fill-amber/10' : 'fill-transparent'} />
            <rect x={P + i * bw + 2} y={y(d.rows)} width={Math.max(1, bw - 4)} height={base - y(d.rows)} rx={1} className={d.signature ? (on ? 'fill-data' : 'fill-data/45') : on ? 'fill-ember' : 'fill-ember/60'} />
          </g>
        )
      })}
      <line x1={P} x2={W - P} y1={base} y2={base} className="stroke-line" />
      {series.length > 0 && (
        <>
          <text x={P} y={H - 6} className="fill-amber-dim text-[10px]">
            {fmtLedgerDay(series[0]!.day)}
          </text>
          <text x={W - P} y={H - 6} textAnchor="end" className="fill-amber-dim text-[10px]">
            {fmtLedgerDay(series[series.length - 1]!.day)}
          </text>
        </>
      )}
    </svg>
  )
}

function ServerLedger() {
  const { t } = useTranslation('transparency')
  const answer = useServerLedger()
  const ledger = answer?.ok ? answer.data : null
  const [picked, setPicked] = useState<string | null>(null)
  const day = picked ?? ledger?.days[0]?.day ?? null
  // The picked day as the server reads it on its own (GET /sk/transparency/day/:day); the list's copy until it answers.
  const dayAnswer = useServerLedgerDay(day)
  const shown = dayAnswer?.ok ? dayAnswer.data : (ledger?.days.find((d) => d.day === day) ?? null)

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('eyebrowLive')} <Info id="transparency.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-balance text-amber sm:text-4xl">{t('titleLedger')}</h1>
            <p className="mt-1 max-w-[62ch] text-sm text-amber/85">{t('leadLedger')}</p>
          </div>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.25fr_1fr]">
          <section className="rounded-lg border border-line bg-panel p-3">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
              {t('ledger.today')} <Info id="transparency.history" />
            </p>
            {!ledger ? (
              <ServerLine answer={answer} className="mt-2" />
            ) : (
              <>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                  <span className="font-forge text-4xl font-bold tabular-nums text-amber">{fmtInt(ledger.today.rows, currentLang())}</span>
                  <span className="text-sm text-amber-dim">{t('ledger.rowsToday')}</span>
                </div>
                <div className="mt-3">
                  <LedgerFigures d={ledger.today} />
                </div>
                <div className="mt-2">
                  <Signature d={ledger.today} />
                </div>
              </>
            )}
          </section>

          <section className="rounded-lg border border-line bg-panel px-3 py-1">
            <ul>
              {FIGURES.map(([f, info]) => (
                <li key={f} className="flex items-center justify-between gap-3 border-b border-line/60 py-2.5 last:border-b-0">
                  <span className="flex items-center gap-1.5 text-[11px] tracking-[0.12em] text-amber-dim">
                    {t(`figure.${f}`)} <Info id={info} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="py-2 text-[11px] text-amber-dim">{t('phase3')}</p>
          </section>
        </div>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
              {ledger ? t('ledger.history', { n: ledger.days.length }) : t('ledger.historyAll')} <Info id="transparency.history" />
            </p>
            {ledger && ledger.days.length > 0 && <p className="text-[10px] text-amber-faint">{t('history.tap')}</p>}
          </div>
          {!ledger && <ServerLine answer={answer} className="mt-2" />}
          {ledger?.days.length === 0 && <p className="mt-2 text-xs text-amber-dim">{t('ledger.noDays')}</p>}
          {ledger && ledger.days.length > 0 && <LedgerHistory days={ledger.days} picked={day} onPick={setPicked} />}
          {shown && (
            <div className="mt-2">
              <p className="text-xs">
                <b className="text-amber">{fmtLedgerDay(shown.day)}</b>
                <span className="text-amber-dim">{t('ledger.dayRows', { n: fmtInt(shown.rows, currentLang()) })}</span>
              </p>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
                <div>
                  <LedgerFigures d={shown} />
                  <div className="mt-2">
                    <Signature d={shown} />
                  </div>
                </div>
                <Trace d={shown} />
              </div>
            </div>
          )}
          {ledger && dayAnswer && !dayAnswer.ok && <ServerLine answer={dayAnswer} className="mt-2" />}
        </section>

        <Emission />
      </main>
    </div>
  )
}

export function Transparency() {
  const { t } = useTranslation('transparency')
  const seed = useGame((s) => s.worldSeed)
  const now = useClockNow(1_000)
  const todayStart = utcMidnight(now)
  const frac = (now - todayStart) / DAY_MS

  // KARAR 21: every figure below is the game's own ledger (players' revenue, the reserve, the stock, the queue), read
  // from the game server. This screen makes none of them up: until the server carries them, no number and no address.
  const model = useMemo(() => {
    if (!SIM_CROWD) return null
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
      asks: [1.0, 1.0, 1.0, 1.01, 1.02].map((p) => ({ price: fmtNum(p, currentLang(), 2), size: fmtKeys(Math.round(r.range(40, 900)) * KEY_PER_KEYS, currentLang()) })),
    }
  }, [seed, todayStart])

  const addresses = useMemo(
    () => model && ({
      reserve: demoMintAddress(`${seed}:address:reserve`),
      market: demoMintAddress(`${seed}:address:keys-market`),
      keysTreasury: demoMintAddress(`${seed}:address:keys-treasury`),
      h2oTreasury: demoMintAddress(`${seed}:address:h2o-treasury`),
      referral: demoMintAddress(`${seed}:address:referral`),
      vote: demoMintAddress(`${seed}:address:vote-lock`),
    }),
    [seed, model],
  )

  const [picked, setPicked] = useState<number | null>(null)
  if (!model || !addresses) {
    return <ServerLedger />
  }

  const lastWeak = model.history.map((d) => d.short > 0).lastIndexOf(true)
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
              {t('eyebrow', { day: DEMO_DAY })} <Info id="transparency.page" />
            </p>
            <h1 className="font-forge text-3xl font-bold text-balance text-amber sm:text-4xl">{t('title')}</h1>
            <p className="mt-1 max-w-[62ch] text-sm text-amber/85">{t('lead')}</p>
          </div>
          <p className="flex items-center gap-1.5 text-[10px] text-amber-faint">
            {t('addresses')} <Info id="transparency.addresses" />
          </p>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.25fr_1fr]">
          <section className="rounded-lg border border-line bg-panel p-3">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
              {t('today.title')} <Info id="transparency.buyback" />
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="font-forge text-4xl font-bold tabular-nums text-amber">{fmtInt(Math.floor(filled), currentLang())}</span>
              <span className="text-sm text-amber-dim">{t('today.of', { target: fmtKeysNumber(Math.round(target) * KEY_PER_KEYS, currentLang()) })}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-panel-2">
              <div className="h-full origin-left rounded-full bg-amber transition-transform duration-700" style={{ transform: `scaleX(${target > 0 ? filled / target : 0})` }} />
            </div>
            <Vacuum running={filled < target - 0.5} asks={model.asks} />
            <p className="text-[11px] text-amber-dim">{t('today.queue')}</p>
            {target < DAILY && (
              <p className="mt-2 rounded-sm border border-ember/60 px-2 py-1.5 text-[11px] text-ember">
                {t('today.weak', { covered: fmtKeysNumber(Math.round(target) * KEY_PER_KEYS, currentLang()), need: fmtKeysNumber(DAILY * KEY_PER_KEYS, currentLang()), left: fmtKeysNumber(Math.round(DAILY - target) * KEY_PER_KEYS, currentLang()) })}
              </p>
            )}
          </section>

          <section className="rounded-lg border border-line bg-panel px-3 py-1">
            <ul>
              <Figure label={t('figure.reserve')} info={<Info id="transparency.reserve" />} value={`${fmtInt(Math.round(reserve), currentLang())} USDC`} sub={t('figure.reserveSub')} address={addresses.reserve} />
              <Figure label={t('figure.stock')} info={<Info id="transparency.stock" />} value={fmtKeys(Math.round(stock) * KEY_PER_KEYS, currentLang())} sub={t('figure.stockSub')} address={addresses.market} />
              <Figure label={t('figure.keysTreasury')} info={<Info id="transparency.treasuries" />} value={fmtKeys(keysTreasury * KEY_PER_KEYS, currentLang())} sub={t('figure.keysTreasurySub', { n: fmtKeys(DAILY * KEY_PER_KEYS, currentLang()) })} address={addresses.keysTreasury} />
              <Figure label={t('figure.h2oTreasury')} info={<Info id="transparency.treasuries" />} value={`${fmtInt(Math.round(h2oTreasury), currentLang())} H2O`} sub={t('figure.h2oTreasurySub')} address={addresses.h2oTreasury} />
              <Figure
                label={t('figure.referral')}
                info={<Info id="transparency.referral" />}
                value={`${fmtAmount(referralToday, currentLang(), 2)} USDC`}
                sub={t('figure.referralSub', { n: fmtInt(Math.round(referral30), currentLang()) })}
                address={addresses.referral}
              />
              <Figure label={t('figure.locked')} info={<Info id="transparency.locked" />} value={fmtKeys(Math.round(locked) * KEY_PER_KEYS, currentLang())} sub={t('figure.lockedSub')} address={addresses.vote} />
            </ul>
          </section>
        </div>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
              {t('history.title', { count: weakDays })} <Info id="transparency.history" />
            </p>
            <p className="text-[10px] text-amber-faint">{t('history.tap')}</p>
          </div>
          <HistoryChart days={model.history} selected={selected} onSelect={setPicked} />
          <div className="mt-1 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-1 text-xs tabular-nums sm:grid-cols-2">
            <p>
              <b className="text-amber">{fmtDay(day.start)}</b>
              <span className="text-amber-dim">{t('history.budget')}</span>
              {fmtInt(Math.round(day.budget), currentLang())} USDC
            </p>
            <p className="text-amber-dim">
              {t('history.revenue', { day: fmtDay(day.revenue.start), h2o: fmtInt(Math.round(day.revenue.h2oSales), currentLang()), referral: fmtInt(Math.round(day.revenue.referral), currentLang()), platform: fmtInt(Math.round(day.revenue.platform), currentLang()) })}
            </p>
            {day.short > 0 ? (
              <p className="text-ember sm:col-span-2">
                {t('history.short', { short: fmtInt(Math.round(day.short), currentLang()), need: fmtKeysNumber(DAILY * KEY_PER_KEYS, currentLang()), left: fmtKeysNumber(Math.round(day.short) * KEY_PER_KEYS, currentLang()) })}
              </p>
            ) : (
              <p className="text-data sm:col-span-2">{t('history.covered', { need: fmtKeysNumber(DAILY * KEY_PER_KEYS, currentLang()) })}</p>
            )}
          </div>
        </section>

        <Emission />
      </main>
    </div>
  )
}
