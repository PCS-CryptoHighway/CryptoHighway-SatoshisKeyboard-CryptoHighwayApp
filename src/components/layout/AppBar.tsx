import { Link, useRouterState } from '@tanstack/react-router'
import { DropdownMenu, Popover } from 'radix-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { fmtAmount, fmtClock, fmtDuration, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import { centiToH2o, centsToUsd } from '../../api/ekonomi'
import { useGame } from '../../store/store'
import { useServerBalances } from '../../store/sunucu/ekonomi'
import { chipTrial, useServerTrial } from '../../store/sunucu/deneme'
import { useServerStreak } from '../../store/sunucu/ilerleme'
import { CountUp } from '../fx/CountUp'
import { Info } from '../info/Info'
import { FirstSteps, useFirstSteps } from '../guide/FirstSteps'
import { WalletSheet } from '../wallet/WalletSheet'
import { useChat } from '../../store/chatRuntime'
import { ChatPanel } from '../social/ChatPanel'
import { LanguageItems } from './LanguageItems'
import { useActiveInView } from './activeInView'
import { NoticeBell } from './NoticeBell'
import { palette } from '../../theme/palette'
import { currentLang } from '../../i18n/lang'

const NAV = [
  { to: '/terminal', labelKey: 'appbar:nav.terminal' },
  { to: '/arcade', labelKey: 'appbar:nav.arcade' },
  { to: '/manipulation', labelKey: 'appbar:nav.manipulation' },
  { to: '/lfk', labelKey: 'appbar:nav.lfk' },
  { to: '/train', labelKey: 'trainScreen:title' },
  { to: '/forge', labelKey: 'appbar:nav.forge' },
  { to: '/packs', labelKey: 'appbar:nav.packs' },
  { to: '/leaderboards', labelKey: 'appbar:nav.boards' },
  { to: '/legend', labelKey: 'appbar:nav.legend' },
] as const

const MORE = [
  { to: '/inventory', labelKey: 'appbar:nav.inventory' },
  { to: '/events', labelKey: 'appbar:nav.events' },
  { to: '/launch', labelKey: 'appbar:nav.launch' },
  { to: '/merge-fall', labelKey: 'appbar:nav.mergeFall' },
  { to: '/btcfall', labelKey: 'appbar:nav.btcfall' },
  { to: '/coins', labelKey: 'appbar:nav.coins' },
  { to: '/arena/duel', labelKey: 'appbar:nav.arena' },
  { to: '/council', labelKey: 'appbar:nav.council' },
  { to: '/vote', labelKey: 'appbar:nav.vote' },
  { to: '/hall', labelKey: 'appbar:nav.hall' },
  { to: '/streak', labelKey: 'appbar:nav.streak' },
  { to: '/invite', labelKey: 'appbar:nav.invite' },
  { to: '/profile', labelKey: 'appbar:nav.profile' },
  { to: '/transparency', labelKey: 'appbar:nav.transparency' },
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
  const { t } = useTranslation()
  if (craft && pathname === '/terminal') return null
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger aria-label={mentions > 0 ? t('appbar:chat.aria.mentions', { n: mentions }) : t('appbar:chat.aria')} className="relative shrink-0 rounded-sm px-1.5 py-1 text-amber-dim hover:text-amber">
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
  // W5: balances are the game server's (GET /sk/wallet). Signed out or closed: none drawn; no answer: OFFLINE.
  const { balances, failure } = useServerBalances()
  const balancesOffline = balances == null && (failure?.reason === 'offline' || failure?.reason === 'malformed')
  const keyboards = useGame((s) => s.keyboards)
  // KARAR 135 b: the streak chip is the game server's counter (GET /sk/streak), the one its ⓘ bar.streak reads.
  const streak = useServerStreak()?.data ?? null
  const windowStart = useGame((s) => s.competition.windowStart)
  const now = useClockNow(500)
  const [walletOpen, setWalletOpen] = useState(false)
  const [pathOpen, setPathOpen] = useState(false)
  const guide = useFirstSteps()
  const { t, i18n } = useTranslation()
  // Blok 501: below xl the tab bar scrolls sideways; the active tab is brought into view on load, route and language.
  const stripRef = useActiveInView<HTMLElement>(i18n.language)
  // Blok 221: the trial clock is the game server's (GET /sk/path `trial`, store/sunucu/deneme.ts) once it has answered
  // one; this browser's own trial keyboard only while it has not. The newest trial keyboard names the chip: Paragon,
  // then Ancient, then Legendary.
  const server = useServerTrial()
  const trial = chipTrial(server.guide, keyboards, now)
  const trialLeft = trial?.remainingMs ?? 0
  const ending = trial != null && trial.ending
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
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-6 w-6" />
          <span className="hidden text-xs font-bold tracking-[0.2em] lg:inline">SATOSHI&apos;S KEYBOARD</span>
        </Link>
        <span className="hidden shrink-0 items-center gap-1 rounded-sm border border-line px-1.5 py-0.5 text-[9px] tracking-[0.2em] text-amber-dim sm:flex">
          <span aria-hidden className="inline-block h-1.5 w-1.5 rounded-full bg-current" /> {t('appbar:badge.virtual')} <Info id="landing.prototype" />
        </span>
        {/* The chip reads LIVE DATA · VIRTUAL $ (web canli-dil): 6 px link padding below 2xl keeps the nav on one line at 1280. */}
        <nav className="hidden items-center gap-0.5 xl:flex" aria-label={t('appbar:nav.aria')}>
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="rounded-sm px-1.5 py-1 text-[11px] 2xl:px-2 tracking-[0.15em] text-amber-dim hover:text-amber" activeProps={{ className: 'bg-amber/10 text-amber' }}>
              {t(n.labelKey)}
            </Link>
          ))}
          <DropdownMenu.Root modal={false}>
            <DropdownMenu.Trigger className="rounded-sm px-1.5 py-1 text-[11px] 2xl:px-2 tracking-[0.15em] text-amber-dim outline-none hover:text-amber data-[state=open]:text-amber">{t('appbar:nav.more')}</DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content align="start" sideOffset={6} className="z-[62] min-w-[210px] rounded-lg border border-line bg-panel p-1 font-mono shadow-2xl">
                {MORE.map((m) => (
                  <DropdownMenu.Item key={m.to} asChild>
                    <Link to={m.to} className="block rounded-sm px-2.5 py-1.5 text-[11px] tracking-[0.15em] text-amber-dim outline-none data-[highlighted]:bg-amber/10 data-[highlighted]:text-amber" activeProps={{ className: 'text-amber' }}>
                      {t(m.labelKey)}
                    </Link>
                  </DropdownMenu.Item>
                ))}
                <LanguageItems />
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-3 overflow-x-auto py-1 pointer-coarse:min-h-11 pointer-coarse:py-0 sm:gap-4">
          {nextCutoffAt(windowStart) - now <= 60_000 && (
            <Stat>
              <Link to="/leaderboards" className="shrink-0 animate-pulse rounded-sm border border-ember px-2 py-0.5 text-[11px] font-bold tabular-nums text-ember">
                {t('appbar:cutoff', { time: fmtDuration(nextCutoffAt(windowStart) - now) })}
              </Link>
              <Info id="craft.cutoff" />
            </Stat>
          )}
          {/* One chip, always in the same place: the trial clock while it runs, the guide for good afterwards. */}
          <Stat>
            <Popover.Root open={pathOpen} onOpenChange={setPathOpen}>
              <Popover.Trigger
                aria-label={trial ? t('appbar:trial.aria') : t('appbar:guide.aria')}
                className={`shrink-0 rounded-sm border px-1.5 py-0.5 data-[state=open]:border-amber ${
                  ending ? 'animate-pulse border-ember font-bold text-ember' : trial ? 'border-amber-dim text-amber hover:border-amber' : 'border-line text-amber-dim hover:border-amber hover:text-amber'
                }`}
              >
                {trial ? (
                  <>
                    <span className={ending ? '' : 'text-amber-dim'}>{ending ? t('appbar:trial.ends') : t('appbar:trial')}</span> {fmtClock(trialLeft)} · {tierName(trial.tier as Tier)}
                  </>
                ) : (
                  <>
                    <span className="tracking-[0.15em]">{t('appbar:guide')}</span> {guide.chip}
                  </>
                )}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content align="end" sideOffset={6} collisionPadding={12} sticky="always" className="z-[62] w-[min(430px,calc(100vw-24px))] rounded-lg border border-line bg-panel p-3 shadow-2xl">
                  <FirstSteps onGo={() => setPathOpen(false)} />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            <Info id={trial ? 'bar.trial' : 'trial.path'} />
          </Stat>
          {balances && (
            <>
              <Stat>
                <CountUp value={centsToUsd(balances.usdCents)} format={(n) => fmtUsd(n, currentLang())} className="text-amber" />
                <Info id="bar.usd" />
              </Stat>
              <Stat attr={{ 'data-gold-counter': '' }}>
                <CountUp value={balances.gold} format={(n) => t('appbar:gold', { amount: fmtAmount(n, currentLang(), 1) })} />
                <Info id="bar.gold" />
              </Stat>
              <Stat>
                <CountUp value={centiToH2o(balances.h2oCenti)} format={(n) => t('appbar:h2o', { amount: fmtAmount(n, currentLang(), 2) })} className="text-data" />
                <Info id="bar.h2o" />
              </Stat>
            </>
          )}
          {balancesOffline && (
            <Stat>
              <span className="text-ember">{t('appbar:balances.offline')}</span>
            </Stat>
          )}
          {streak != null && streak.currentStreak > 0 && (
            <Stat>
              <Link to="/streak" className="flex items-center gap-1.5 hover:text-amber">
                <Flame />
                <span>{t('appbar:day', { days: streak.currentStreak })}</span>
              </Link>
              <Info id="bar.streak" />
            </Stat>
          )}
          {wallet ? (
            <Stat>
              <Link to="/wallet" className="rounded-lg border border-line bg-panel px-2 py-0.5 text-amber hover:border-amber-dim">
                {wallet.handle}
              </Link>
              <Info id="bar.wallet" />
              <ChatButton />
              <NoticeBell />
            </Stat>
          ) : (
            <Stat>
              <button type="button" onPointerDown={() => setWalletOpen(true)} className="pressable shrink-0 rounded-sm bg-amber px-2.5 py-1 text-[11px] font-bold text-ink">
                {t('appbar:connect')}
              </button>
              <Info id="wallet.connect" />
            </Stat>
          )}
        </div>
      </div>
      <nav ref={stripRef} className="flex gap-0.5 overflow-x-auto border-t border-line px-3 py-1 pointer-coarse:py-0 xl:hidden" aria-label={t('appbar:nav.aria')}>
        {[...NAV, ...MORE].map((n) => (
          <Link key={n.to} to={n.to} className="flex shrink-0 items-center rounded-sm px-2 py-1 text-[11px] tracking-[0.15em] text-amber-dim pointer-coarse:min-h-11" activeProps={{ className: 'bg-amber/10 text-amber' }}>
            {t(n.labelKey)}
          </Link>
        ))}
      </nav>
      <WalletSheet open={walletOpen} onOpenChange={setWalletOpen} onConnected={onConnected} />
    </header>
  )
}
