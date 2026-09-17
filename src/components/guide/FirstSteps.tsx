import { Link } from '@tanstack/react-router'
import { useShallow } from 'zustand/react/shallow'
import { DEMO } from '../../config/demo-params'
import { fmtClock } from '../../core/format'
import { useClockNow } from '../../core/useTicker'
import { visiblePath } from '../../sim/trial'
import { pathCheck } from '../../store/progress'
import { useGame } from '../../store/store'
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
  const steps = visiblePath().filter((s) => live || s.route != null || s.done(check, elapsedMin))
  const done = steps.filter((s) => s.done(check, elapsedMin))
  const next = steps.find((s) => !s.done(check, elapsedMin)) ?? null
  return { steps, done, next, live, remaining, elapsedMin, check }
}

// While the trial runs this is the first 30 minutes, minute by minute. Afterwards it stays as a guide:
// what you have done, what is left, and one tap to each screen. It never disappears.
export function FirstSteps({ onGo }: { onGo?: () => void }) {
  const { steps, done, next, live, remaining, elapsedMin, check } = useFirstSteps()
  const nextId = next?.id ?? null

  return (
    <div className="font-mono text-xs">
      <p className="flex items-center justify-between gap-2 pb-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{live ? 'YOUR FIRST 30 MINUTES' : 'YOUR FIRST STEPS'}</span>
        <span className="flex items-center gap-1.5 tabular-nums text-amber">
          {live ? `${fmtClock(remaining)} LEFT` : `${done.length} OF ${steps.length} DONE`} <Info id="trial.path" />
        </span>
      </p>
      <ol className="space-y-1">
        {steps.map((step, i) => {
          const isDone = step.done(check, elapsedMin)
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
                  {step.title}
                </span>
                <span className="block truncate text-[10px] text-amber-dim">{step.body}</span>
              </span>
              {step.route && !isDone ? (
                <Link
                  to={step.route}
                  onClick={() => {
                    if (step.id === 'craft') useGame.getState().setTerminalMode('craft')
                    onGo?.()
                  }}
                  className="rounded-sm border border-amber-dim px-1.5 py-0.5 text-[10px] text-amber hover:border-amber"
                >
                  GO
                </Link>
              ) : (
                <span />
              )}
            </li>
          )
        })}
      </ol>
      {steps.length > 0 && done.length === steps.length && <p className="mt-2 text-[11px] text-data">All done. Your quests and your first week keep going from here.</p>}
    </div>
  )
}
