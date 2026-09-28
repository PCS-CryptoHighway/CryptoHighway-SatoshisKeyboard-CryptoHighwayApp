import { Link, useRouterState } from '@tanstack/react-router'
import { DropdownMenu, Popover } from 'radix-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DEMO } from '../../config/demo-params'
import { fmtAmount, fmtClock, fmtDuration, fmtUsd } from '../../core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { nextCutoffAt } from '../../sim/competition'
import { shortAddress } from '../../sim/handles'
import { tierName } from '../../sim/keyboard'
import { useGame } from '../../store/store'
import { CountUp } from '../fx/CountUp'
import { Info } from '../info/Info'
import { FirstSteps, useFirstSteps } from '../guide/FirstSteps'
import { WalletSheet } from '../wallet/WalletSheet'
import { useChat } from '../../store/chatRuntime'
import { ChatPanel } from '../social/ChatPanel'
import { NoticeBell } from './NoticeBell'
import { palette } from '../../theme/palette'

const NAV = [
  { to: '/terminal', label: 'TERMINAL' },
  { to: '/arcade', label: 'ARCADE' },
  { to: '/manipulation', label: 'MANIPULATION' },
  { to: '/lfk', label: 'LFK' },
  { to: '/forge', label: 'FORGE' },
  { to: '/packs', label: 'PACKS' },
  { to: '/leaderboards', label: 'BOARDS' },
  { to: '/legend', label: 'LEGEND' },
] as const

const MORE = [
  { to: '/inventory', label: 'INVENTORY' },
  { to: '/events', label: 'EVENT MARKETS' },
  { to: '/launch', label: 'TOKEN LAUNCH' },
  { to: '/merge-fall', label: 'MERGE FALL' },
  { to: '/arena/duel', label: 'PVP ARENA' },
  { to: '/council', label: 'COUNCIL' },
  { to: '/vote', label: 'VOTE' },
  { to: '/hall', label: 'HALL OF CHAMPIONS' },
  { to: '/streak', label: 'STREAK & QUESTS' },
  { to: '/invite', label: 'INVITE & GIFT' },
  { to: '/profile', label: 'PROFILE' },
  { to: '/transparency', label: 'TRANSPARENCY' },
] as const

export function Flame({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 20" className={`h-4 w-3.5 origin-bottom animate-flicker ${className}`} aria-hidden="true">
      <path d="M8 0c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5C5 9 6.5 10 7 10 6 7 7 3 8 0z" fill={palette.flame.outer} />
      <path d="M8 8c.6 2 2.5 3 2.5 5a2.5 2.5 0 0 1-5 0c0-1.2.7-2 1.3-2.6.2 1.1.8 1.6 1.2 1.6-.4-1.4 0-2.8 0-4z" fill={palette.flame.core} />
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

// Play chat from any screen. The Craft terminal has none.
function ChatButton() {
  const craft = useGame((s) => s.terminalMode === 'ranked')
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const mentions = useChat((s) => s.mentions)
  const [open, setOpen] = useState(false)
  if (craft && pathname === '/terminal') return null
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={`Play chat${mentions > 0 ? `, ${mentions} mentions` : ''}`} className="relative shrink-0 rounded-sm px-1.5 py-1 text-amber-dim hover:text-amber">
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        {mentions > 0 && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber" />}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} sticky="always" className="z-[62] w-[min(360px,calc(100vw-24px))] font-mono text-amber shadow-2xl">
          <ChatPanel tall />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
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
  const [pathOpen, setPathOpen] = useState(false)
  const guide = useFirstSteps()
  const trials = keyboards.filter((k) => k.trialEndsAt != null && k.trialEndsAt > now)
  // The newest trial keyboard names the chip: Paragon, then Ancient, then Legendary.
  const trial = trials[trials.length - 1]
  const trialLeft = trial?.trialEndsAt != null ? trial.trialEndsAt - now : 0
  const ending = trial != null && trialLeft <= DEMO.trial.endWarnMs
  const secondsLeft = Math.ceil(trialLeft / 1000)
  const lastBeat = useRef(-1)

  // The last 30 seconds of the trial beat like a heart.
  useEffect(() => {
    if (!ending || secondsLeft === lastBeat.current) return
    if (secondsLeft % 10 === 0 || secondsLeft <= 5) {
      lastBeat.current = secondsLeft
      play('heartbeat', { gain: 0.55 })
    }
  }, [ending, secondsLeft])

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
            <Link key={n.to} to={n.to} className="rounded-sm px-2 py-1 text-[11px] tracking-[0.15em] text-amber-dim hover:text-amber" activeProps={{ className: 'bg-amber/10 text-amber' }}>
              {n.label}
            </Link>
          ))}
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger className="rounded-sm px-2 py-1 text-[11px] tracking-[0.15em] text-amber-dim outline-none hover:text-amber data-[state=open]:text-amber">MORE ▾</DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="start" sideOffset={6} className="z-[62] min-w-[210px] rounded-md border border-line bg-panel p-1 font-mono shadow-2xl">
                {MORE.map((m) => (
                  <DropdownMenu.Item key={m.to} asChild>
                    <Link to={m.to} className="block rounded-sm px-2.5 py-1.5 text-[11px] tracking-[0.15em] text-amber-dim outline-none data-[highlighted]:bg-amber/10 data-[highlighted]:text-amber" activeProps={{ className: 'text-amber' }}>
                      {m.label}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-3 overflow-x-auto py-1 sm:gap-4">
          {nextCutoffAt(windowStart) - now <= 60_000 && (
            <Stat>
              <Link to="/leaderboards" className="shrink-0 animate-pulse rounded-sm border border-ember px-2 py-0.5 text-[11px] font-bold tabular-nums text-ember">
                CUTOFF {fmtDuration(nextCutoffAt(windowStart) - now)}
              </Link>
              <Info id="craft.cutoff" />
            </Stat>
          )}
          {/* One chip, always in the same place: the trial clock while it runs, the guide for good afterwards. */}
          <Stat>
            <Popover.Root open={pathOpen} onOpenChange={setPathOpen}>
              <Popover.Trigger
                aria-label={trial ? 'Your first 30 minutes' : 'Your first steps'}
                className={`shrink-0 rounded-sm border px-1.5 py-0.5 data-[state=open]:border-amber ${
                  ending ? 'animate-pulse border-ember font-bold text-ember' : trial ? 'border-amber-dim text-amber hover:border-amber' : 'border-line text-amber-dim hover:border-amber hover:text-amber'
                }`}
              >
                {trial ? (
                  <>
                    <span className={ending ? '' : 'text-amber-dim'}>{ending ? 'TRIAL ENDS' : 'TRIAL'}</span> {fmtClock(trialLeft)} · {tierName(trial.tier)}
                  </>
                ) : (
                  <>
                    <span className="tracking-[0.15em]">GUIDE</span> {guide.next ? `${guide.done.length}/${guide.steps.length}` : '✓'}
                  </>
                )}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content align="end" sideOffset={6} collisionPadding={12} sticky="always" className="z-[62] w-[min(430px,calc(100vw-24px))] rounded-md border border-line bg-panel p-3 shadow-2xl">
                  <FirstSteps onGo={() => setPathOpen(false)} />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            <Info id={trial ? 'bar.trial' : 'trial.path'} />
          </Stat>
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
              <Link to="/streak" className="flex items-center gap-1.5 hover:text-amber">
                <Flame />
                <span>Day {streak.days}</span>
              </Link>
              <Info id="bar.streak" />
            </Stat>
          )}
          {wallet ? (
            <Stat>
              <Link to="/wallet" className="rounded-sm border border-line bg-panel px-2 py-0.5 text-amber hover:border-amber-dim">
                {wallet.handle} <span className="hidden text-amber-dim xl:inline">{shortAddress(wallet.address)}</span>
              </Link>
              <Info id="bar.wallet" />
              <ChatButton />
              <NoticeBell />
            </Stat>
          ) : (
            <Stat>
              <button type="button" onPointerDown={() => setWalletOpen(true)} className="pressable shrink-0 rounded-sm bg-amber px-2.5 py-1 text-[11px] font-bold text-ink">
                Connect
              </button>
              <Info id="wallet.connect" />
            </Stat>
          )}
        </div>
      </div>
      <nav className="flex gap-0.5 overflow-x-auto border-t border-line px-3 py-1 xl:hidden" aria-label="Main">
        {[...NAV, ...MORE].map((n) => (
          <Link key={n.to} to={n.to} className="shrink-0 rounded-sm px-2 py-1 text-[11px] tracking-[0.15em] text-amber-dim" activeProps={{ className: 'bg-amber/10 text-amber' }}>
            {n.label}
          </Link>
        ))}
      </nav>
      <WalletSheet open={walletOpen} onOpenChange={setWalletOpen} onConnected={onConnected} />
    </header>
  )
}
