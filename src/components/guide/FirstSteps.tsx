import { Link } from '@tanstack/react-router'
import { useShallow } from 'zustand/react/shallow'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../../core/clock'
import { fmtClock } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { useTranslation } from '../../i18n'
import { visiblePath } from '@ch/sk-core/rules/trial'
import { pathCheck } from '../../store/progress'
import { useGame, utcDayKey } from '../../store/store'
import { Info } from '../info/Info'

const fmtMin = (m: number) => (Number.isInteger(m) ? `${m}` : `${Math.floor(m)}:${String(Math.round((m % 1) * 60)).padStart(2, '0')}`)

// The state behind the list: the top bar reads it for its chip, the list itself for every row.
export function useFirstSteps() {
  const startedAt = useGame((s) => s.trialStartedAt)
  const endedAt = useGame((s) => s.trialEndedAt)
  const check = useGame(useShallow(pathCheck))
  const now = useClockNow(1_000)

  const remaining = startedAt != null ? startedAt + DEMO.trial.durationMs - now : 0
  const live = startedAt != null && endedAt == null && remaining > 0
  const elapsedMin = startedAt == null ? 0 : Math.max(0, ((endedAt ?? now) - startedAt) / 60_000)
  // Once the trial is over, the rows that were only trial-clock moments have nothing left to tap.
  const steps = visiblePath().filter((s) => live || s.route != null || s.replay != null || s.done(check, elapsedMin))
  const done = steps.filter((s) => s.done(check, elapsedMin))
  const next = steps.find((s) => !s.done(check, elapsedMin)) ?? null
  return { steps, done, next, live, remaining, elapsedMin, check }
}

// While the trial runs this is the first 30 minutes, minute by minute. Afterwards it stays as a guide:
// what you have done, what is left, and one tap to each screen. It never disappears.
export function FirstSteps({ onGo }: { onGo?: () => void }) {
  const { steps, done, next, live, remaining, elapsedMin, check } = useFirstSteps()
  const nextId = next?.id ?? null
  // Long after the trial, each trial keyboard can be borrowed again: five minutes, once a day, one at a time.
  const replays = useGame((s) => s.trialReplays)
  const hasWallet = useGame((s) => s.wallet != null)
  const trialLive = useGame((s) => s.keyboards.some((k) => k.trialEndsAt != null))
  const today = utcDayKey(clock.now())
  const { t } = useTranslation()

  return (
    <div className="font-mono text-xs">
      <p className="flex items-center justify-between gap-2 pb-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{live ? t('appbar:guide.title.live') : t('appbar:guide.title')}</span>
        <span className="flex items-center gap-1.5 tabular-nums text-amber">
          {live ? t('appbar:guide.left', { time: fmtClock(remaining) }) : t('appbar:guide.progress', { done: done.length, total: steps.length })} <Info id="trial.path" />
        </span>
      </p>
      <ol className="space-y-1">
        {steps.map((step, i) => {
          const isDone = step.done(check, elapsedMin)
          const replayTier = step.replay ?? null
          const lastReplay = replayTier ? replays[replayTier] : undefined
          const usedToday = lastReplay != null && utcDayKey(lastReplay) === today
          const canTry = replayTier != null && hasWallet && !trialLive && !usedToday
          const current = live ? !isDone && elapsedMin >= step.fromMin && elapsedMin < Math.max(step.toMin, step.fromMin + 0.5) : step.id === nextId
          return (
            <li
              key={step.id}
              className={`grid grid-cols-[3.2rem_1fr_auto] items-center gap-2 rounded-sm px-1.5 py-1 ${current ? 'border border-amber bg-amber/10' : isDone ? 'opacity-70' : ''}`}
            >
              <span className="tabular-nums text-amber-dim">{live ? (step.fromMin === step.toMin ? fmtMin(step.fromMin) : `${fmtMin(step.fromMin)}–${fmtMin(step.toMin)}`) : `${i + 1}.`}</span>
              <span className="min-w-0">
                <span className={`block truncate font-bold ${isDone ? 'text-data' : 'text-amber'}`}>
                  {isDone ? '✓ ' : ''}
                  {t(`appbar:guide.step.${step.id}.title`, { defaultValue: step.title })}
                </span>
                <span className="block truncate text-[10px] text-amber-dim">{t(`appbar:guide.step.${step.id}.body`, { defaultValue: step.body })}</span>
              </span>
              <span className="flex items-center gap-1">
                {replayTier && !live && (
                  <button
                    type="button"
                    disabled={!canTry}
                    onPointerDown={
                      canTry
                        ? () => {
                            useGame.getState().replayTrial(replayTier, clock.now())
                            onGo?.()
                          }
                        : undefined
                    }
                    title={
                      usedToday
                        ? t('appbar:guide.replay.usedToday')
                        : trialLive
                          ? t('appbar:guide.replay.trialOut')
                          : t('appbar:guide.replay.try')
                    }
                    className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${canTry ? 'border-amber-dim text-amber hover:border-amber' : 'border-line text-amber-dim/60'}`}
                  >
                    {usedToday ? t('appbar:guide.tomorrow') : t('appbar:guide.try')}
                  </button>
                )}
                {step.route && !isDone && (
                  <Link
                    to={step.route}
                    onClick={() => {
                      if (step.id === 'ranked') useGame.getState().setTerminalMode('ranked')
                      onGo?.()
                    }}
                    className="rounded-sm border border-amber-dim px-1.5 py-0.5 text-[10px] text-amber hover:border-amber"
                  >
                    {t('appbar:guide.go')}
                  </Link>
                )}
              </span>
            </li>
          )
        })}
      </ol>
      {steps.length > 0 && done.length === steps.length && <p className="mt-2 text-[11px] text-data">{t('appbar:guide.allDone')}</p>}
    </div>
  )
}
