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

// The first 30 minutes as a checklist: where you are, what is done, what is next.
export function TrialPath({ onGo }: { onGo?: () => void }) {
  const startedAt = useGame((s) => s.trialStartedAt)
  const endedAt = useGame((s) => s.trialEndedAt)
  const check = useGame(useShallow(pathCheck))
  const now = useClockNow(1_000)

  if (startedAt == null) return <p className="text-xs text-amber-dim">Your trial starts with the First Strike.</p>
  const elapsedMin = Math.max(0, ((endedAt ?? now) - startedAt) / 60_000)
  const remaining = startedAt + DEMO.trial.durationMs - now

  return (
    <div className="font-mono text-xs">
      <p className="flex items-center justify-between gap-2 pb-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>YOUR FIRST 30 MINUTES</span>
        <span className="flex items-center gap-1.5 tabular-nums text-amber">
          {endedAt != null ? 'ENDED' : `${fmtClock(remaining)} LEFT`} <Info id="trial.path" />
        </span>
      </p>
      <ol className="space-y-1">
        {visiblePath().map((step) => {
          const done = step.done(check, elapsedMin)
          const current = !done && elapsedMin >= step.fromMin && elapsedMin < Math.max(step.toMin, step.fromMin + 0.5)
          return (
            <li
              key={step.id}
              className={`grid grid-cols-[3.2rem_1fr_auto] items-center gap-2 rounded-sm px-1.5 py-1 ${current ? 'border border-amber bg-amber/10' : done ? 'opacity-70' : ''}`}
            >
              <span className="tabular-nums text-amber-dim">{step.fromMin === step.toMin ? fmtMin(step.fromMin) : `${fmtMin(step.fromMin)}–${fmtMin(step.toMin)}`}</span>
              <span className="min-w-0">
                <span className={`block truncate font-bold ${done ? 'text-data' : 'text-amber'}`}>
                  {done ? '✓ ' : ''}
                  {step.title}
                </span>
                <span className="block truncate text-[10px] text-amber-dim">{step.body}</span>
              </span>
              {step.route && !done ? (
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
    </div>
  )
}
