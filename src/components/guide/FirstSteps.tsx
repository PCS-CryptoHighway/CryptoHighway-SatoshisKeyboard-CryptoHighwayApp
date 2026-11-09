import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { fmtClock } from '@ch/sk-core/core/format'
import type { GuideStep, ServerGuide } from '../../api/ilerleme'
import { useClockNow } from '../../core/useTicker'
import { currentLang, resources, useTranslation } from '../../i18n'
import { replayServerTrial, useServerGuide, type Answer, type Done } from '../../store/sunucu/ilerleme'
import { useGame } from '../../store/store'
import { pushToast } from '../fx/toastStore'
import { Info } from '../info/Info'
import { ServerLine } from './ServerLine'

// The guide is the game server's (GET /sk/path): at most three open steps of the modules this server has, the first
// one marked next, every step counted (GUIDE n/N), and the trial on the server clock. The Streak screen draws the
// server's full list (`all`, every step with its done mark) where it has one. Nothing is ticked off in the browser.

// A step's title and body: the web's own catalog line when this language has one, else the server's, which the
// server already wrote in the request's language.
function stepText(step: GuideStep, field: 'title' | 'body'): string {
  const own = resources[currentLang()]?.appbar?.[`guide.step.${step.id}.${field}`]
  return own ?? step[field]
}

function guideView(guide: Answer<ServerGuide> | undefined, now: number) {
  const data = guide?.data ?? null
  const trial = data?.trial ?? null
  const endsAt = trial ? Date.parse(trial.endsAt) : NaN
  const remaining = Number.isFinite(endsAt) ? Math.max(0, endsAt - now) : 0
  const live = trial != null && !trial.ended && remaining > 0
  const progress = data?.progress ?? null
  const next = data?.steps.find((s) => s.current) ?? null
  // The top bar's chip: GUIDE n/N while steps are open, ✓ once the server counts every one done, nothing unknown.
  const chip = !progress || progress.total === 0 ? '' : progress.done >= progress.total ? '✓' : `${progress.done}/${progress.total}`
  return { guide, steps: data?.steps ?? [], progress, next, trial, live, remaining, chip }
}

// The state behind the list: the top bar reads it for its chip, the list itself for every row.
export function useFirstSteps() {
  const guide = useServerGuide()
  const now = useClockNow(1_000)
  return guideView(guide, now)
}

export function FirstSteps({ onGo, full = false }: { onGo?: () => void; full?: boolean }) {
  const { guide, steps, progress, live, remaining, trial } = useFirstSteps()
  // The full list only as the server sent it; an older server without `all` keeps the window.
  const all = full ? (guide?.data?.all ?? null) : null
  const rows: Array<GuideStep & { done?: boolean }> = all ?? steps
  const [asking, setAsking] = useState<string | null>(null)
  const { t } = useTranslation()
  const replay = trial?.replay ?? null
  // Once a day in total, five minutes, one trial keyboard out at a time; the server decides each of these.
  const usedToday = replay?.tier != null
  const trialOut = (trial?.keyboards.length ?? 0) > 0

  const tryReplay = async (tier: string) => {
    setAsking(tier)
    const r: Done = await replayServerTrial(tier)
    setAsking(null)
    if (r.ok) onGo?.()
    pushToast(
      r.ok
        ? { tone: 'good', title: t('appbar:guide.replay.given'), body: t('appbar:guide.replay.try') }
        : { tone: 'risk', title: t('appbar:guide.replay.refused'), body: t(`appbar:guide.replay.code.${r.code ?? 'other'}`, { defaultValue: t('appbar:guide.replay.code.other') }) },
    )
  }

  return (
    <div className="font-mono text-xs">
      <p className="flex items-center justify-between gap-2 pb-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{live ? t('appbar:guide.title.live') : t('appbar:guide.title')}</span>
        <span className="flex items-center gap-1.5 tabular-nums text-amber">
          {live ? t('appbar:guide.left', { time: fmtClock(remaining) }) : progress ? t('appbar:guide.progress', { done: progress.done, total: progress.total }) : null} <Info id="trial.path" />
        </span>
      </p>
      {!guide?.data ? (
        <ServerLine answer={guide} quiet={full} />
      ) : (
        <ol className="space-y-1">
          {rows.map((step, i) => {
            const tier = step.replay
            const canTry = tier != null && replay?.allowedToday === true && asking == null
            return (
              <li
                key={step.id}
                className={`grid grid-cols-[3.2rem_1fr_auto] items-center gap-2 rounded-sm px-1.5 py-1 ${step.current ? 'border border-amber bg-amber/10' : ''}`}
              >
                <span className="tabular-nums text-amber-dim">{`${all ? i + 1 : (progress?.done ?? 0) + i + 1}.`}</span>
                <span className="min-w-0">
                  <span className={`block truncate font-bold ${step.done ? 'text-data' : 'text-amber'}`}>
                    {step.done ? '✓ ' : ''}
                    {stepText(step, 'title')}
                  </span>
                  <span className="block truncate text-[10px] text-amber-dim">{stepText(step, 'body')}</span>
                </span>
                <span className="flex items-center gap-1">
                  {tier && !live && trial && (
                    <button
                      type="button"
                      disabled={!canTry}
                      onPointerDown={canTry ? () => void tryReplay(tier) : undefined}
                      title={usedToday ? t('appbar:guide.replay.usedToday') : trialOut ? t('appbar:guide.replay.trialOut') : t('appbar:guide.replay.try')}
                      className={`rounded-sm border px-1.5 py-0.5 text-[10px] ${canTry ? 'border-amber-dim text-amber hover:border-amber' : 'border-line text-amber-dim/60'}`}
                    >
                      {usedToday ? t('appbar:guide.tomorrow') : t('appbar:guide.try')}
                    </button>
                  )}
                  {step.route && (
                    <Link
                      to={step.route}
                      onClick={() => {
                        if (step.id === 'craft') useGame.getState().setTerminalMode('ranked')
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
      )}
      {progress && progress.total > 0 && progress.done >= progress.total && <p className="mt-2 text-[11px] text-data">{t('appbar:guide.allDone')}</p>}
    </div>
  )
}
