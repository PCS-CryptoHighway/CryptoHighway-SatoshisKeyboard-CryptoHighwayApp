import { Link } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { clock } from '../../core/clock'
import { fmtAmount, fmtClock, fmtDuration, fmtUsd } from '../../core/format'
import { useClockNow } from '../../core/useTicker'
import { nextCutoffAt } from '../../sim/competition'
import { shortAddress } from '../../sim/handles'
import { fmtLeverage, keyboardName, leverageOf, tierName } from '../../sim/keyboard'
import { useGame } from '../../store/store'
import { CountUp } from '../fx/CountUp'
import { Info } from '../info/Info'
import { WalletSheet } from '../wallet/WalletSheet'
import { NoticeBell } from './NoticeBell'

const NAV = [
  { to: '/terminal', label: 'TERMINAL' },
  { to: '/forge', label: 'FORGE' },
  { to: '/packs', label: 'PACKS' },
  { to: '/inventory', label: 'INVENTORY' },
  { to: '/leaderboards', label: 'BOARDS' },
  { to: '/profile', label: 'PROFILE' },
  { to: '/transparency', label: 'TRANSPARENCY' },
] as const

export function Flame({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 20" className={`h-4 w-3.5 origin-bottom animate-flicker ${className}`} aria-hidden="true">
      <path d="M8 0c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5C5 9 6.5 10 7 10 6 7 7 3 8 0z" fill="#ff5a1f" />
      <path d="M8 8c.6 2 2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-1.2.7-2 1.3-2.6.2 1.1.8 1.6 1.2 1.6-.4-1.4 0-2.8 0-4z" fill="#ffb000" />
    </svg>
  )
}

function Stat({ children, attr }: { children: ReactNode; attr?: Record<string, string> }) {
  return (
    <span {...attr} className="flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums sm:text-xs">
      {children}
    </span>
  )
}

export function AppBar({ onConnected }: { onConnected?: () => void }) {
  const wallet = useGame((s) => s.wallet)
  const balances = useGame((s) => s.balances)
  const keyboards = useGame((s) => s.keyboards)
  const streak = useGame((s) => s.streak)
  const windowStart = useGame((s) => s.competition.windowStart)
  const now = useClockNow(500)
  const [walletOpen, setWalletOpen] = useState(false)
  const trial = keyboards.find((k) => k.trialEndsAt != null && k.trialEndsAt > now)

  const trialLive = (): Array<[string, string]> => {
    const t = useGame.getState().keyboards.find((k) => k.trialEndsAt != null && k.trialEndsAt > clock.now())
    if (!t || t.trialEndsAt == null) return [['Status', 'No active trial']]
    return [
      ['Remaining', fmtClock(t.trialEndsAt - clock.now())],
      ['Keyboard', keyboardName(t.tier, t.plus)],
      ['Leverage', fmtLeverage(leverageOf(t.tier, t.plus))],
    ]
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur">
      <div className="flex h-12 items-center gap-3 px-3 sm:px-4">
        <Link to="/terminal" className="flex shrink-0 items-center gap-2 text-amber" aria-label="Satoshi's Keyboard">
          <img src="/favicon.svg" alt="" className="h-6 w-6" />
          <span className="hidden text-xs font-bold tracking-[0.2em] lg:inline">SATOSHI&apos;S KEYBOARD</span>
        </Link>
        <span className="hidden shrink-0 items-center gap-1 rounded-sm border border-line px-1.5 py-0.5 text-[9px] tracking-[0.2em] text-amber-dim sm:flex">
          PROTOTYPE <Info id="landing.prototype" />
        </span>
        <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="rounded-sm px-2 py-1 text-[11px] tracking-[0.15em] text-amber-dim hover:text-amber"
              activeProps={{ className: 'bg-amber/10 text-amber' }}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-3 overflow-x-auto py-1 sm:gap-4">
          {nextCutoffAt(windowStart) - now <= 60_000 && (
            <Link to="/leaderboards" className="shrink-0 animate-pulse rounded-sm border border-ember px-2 py-0.5 text-[11px] font-bold tabular-nums text-ember">
              CUTOFF {fmtDuration(nextCutoffAt(windowStart) - now)}
            </Link>
          )}
          {trial && trial.trialEndsAt != null && (
            <Stat>
              <span className="rounded-sm border border-amber-dim px-1.5 py-0.5">
                <span className="text-amber-dim">TRIAL</span> {fmtClock(trial.trialEndsAt - now)} · {tierName(trial.tier)}
              </span>
              <Info id="bar.trial" live={trialLive} />
            </Stat>
          )}
          <Stat>
            <CountUp value={balances.usd} format={fmtUsd} className="text-amber" />
            <Info id="bar.usd" />
          </Stat>
          <Stat attr={{ 'data-gold-counter': '' }}>
            <CountUp value={balances.gold} format={(n) => `${fmtAmount(n, 1)} gold`} />
            <Info id="bar.gold" />
          </Stat>
          <Stat>
            <CountUp value={balances.h2o} format={(n) => `${fmtAmount(n, 1)} H2O`} className="text-data" />
            <Info id="bar.h2o" />
          </Stat>
          {streak.days > 0 && (
            <Stat>
              <Flame />
              <span>Day {streak.days}</span>
              <Info id="bar.streak" />
            </Stat>
          )}
          {wallet ? (
            <Stat>
              <Link to="/wallet" className="rounded-sm border border-line bg-panel px-2 py-0.5 text-amber hover:border-amber-dim">
                {wallet.handle} <span className="hidden text-amber-dim xl:inline">{shortAddress(wallet.address)}</span>
              </Link>
              <Info id="bar.wallet" />
              <NoticeBell />
            </Stat>
          ) : (
            <button
              type="button"
              onPointerDown={() => setWalletOpen(true)}
              className="pressable shrink-0 rounded-sm bg-amber px-2.5 py-1 text-[11px] font-bold text-ink"
            >
              Connect
            </button>
          )}
        </div>
      </div>
      <nav className="flex gap-0.5 overflow-x-auto border-t border-line px-3 py-1 xl:hidden" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} className="shrink-0 rounded-sm px-2 py-1 text-[11px] tracking-[0.15em] text-amber-dim" activeProps={{ className: 'bg-amber/10 text-amber' }}>
            {n.label}
          </Link>
        ))}
      </nav>
      <WalletSheet open={walletOpen} onOpenChange={setWalletOpen} onConnected={onConnected} />
    </header>
  )
}
