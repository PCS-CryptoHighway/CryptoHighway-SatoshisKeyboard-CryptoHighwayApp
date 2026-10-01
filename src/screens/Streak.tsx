import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useShallow } from 'zustand/react/shallow'
import { FirstSteps } from '../components/guide/FirstSteps'
import { Info } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { fmtDays, fmtDuration } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { DAY_MS, utcMidnight } from '@ch/sk-core/rules/competition'
import { COSMETIC_BY_ID } from '@ch/sk-core/rules/cosmetics'
import { FIRST_WEEK, QUESTS, STREAK_MILESTONES, nextMilestone, streakGold } from '@ch/sk-core/rules/growth'
import { questSnapshot } from '../store/progress'
import { useGame, utcDayKey } from '../store/store'
import { useTranslation } from '../i18n'

export function Streak() {
  const { t } = useTranslation('growth')
  const streak = useGame((s) => s.streak)
  const claimed = useGame((s) => s.questsClaimed)
  const milestones = useGame((s) => s.streakMilestones)
  const notify = useGame((s) => s.notifyOptIn)
  const snapshot = useGame(useShallow(questSnapshot))
  const now = useClockNow(1_000)

  const today = utcDayKey(now)
  const keptToday = streak.lastDay === today
  const alive = keptToday || streak.lastDay === utcDayKey(now - DAY_MS)
  const days = alive ? streak.days : 0
  const next = nextMilestone(days)
  const lastKept = streak.lastDay ? Date.parse(`${streak.lastDay}T00:00:00Z`) : null
  const flameScale = 1 + Math.min(1.6, Math.log10(1 + days) * 0.9)

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <section className="grid items-center gap-5 md:grid-cols-[auto_1fr]">
          <motion.div initial={{ scale: 0.8 }} animate={{ scale: flameScale }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} className="mx-auto grid h-40 w-40 place-items-center">
            <Flame className="h-24 w-20" />
          </motion.div>
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('streak.eyebrow')} <Info id="streak.page" />
            </p>
            <h1 className="font-forge text-5xl font-bold text-amber">{t('streak.day', { n: days })}</h1>
            <p className={`mt-1 text-sm ${keptToday ? 'text-data' : 'text-ember'}`}>
              {keptToday
                ? t('streak.kept', { gold: streakGold(days + 1) })
                : days > 0
                  ? t('streak.keepIt', { left: fmtDuration(utcMidnight(now) + DAY_MS - now) })
                  : t('streak.start')}
            </p>
            <p className="mt-1 text-xs text-amber-dim">
              {t('streak.councilBefore')}{' '}
              <Link to="/council" className="text-amber underline decoration-amber-dim underline-offset-2">
                {t('streak.councilLink')}
              </Link>
              {t('streak.councilAfter')}
            </p>
          </div>
        </section>

        <section className="mt-6 rounded-lg border border-line bg-panel p-3">
          <FirstSteps />
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('gold.title')} <Info id="streak.gold" />
            </p>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, i) => {
                const d = Math.max(1, days) + i - (keptToday ? 0 : 1)
                const done = d <= days && keptToday
                return (
                  <div key={d} className={`rounded-sm border px-1 py-2 text-center tabular-nums ${done ? 'border-amber bg-amber/10' : 'border-line'}`}>
                    <div className="text-[9px] text-amber-dim">{t('gold.day', { n: d })}</div>
                    <div className="font-bold text-amber">{streakGold(d)}</div>
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-[10px] text-amber-faint">{t('gold.offChain')}</p>
          </div>

          <div className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('calendar.title')} <Info id="streak.page" />
            </p>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {Array.from({ length: 28 }, (_, i) => {
                const dayStart = utcMidnight(now) - (27 - i) * DAY_MS
                const lit = alive && lastKept != null && dayStart <= lastKept && dayStart > lastKept - days * DAY_MS
                const isToday = i === 27
                return <div key={dayStart} title={utcDayKey(dayStart)} className={`h-6 rounded-sm border ${lit ? 'border-amber bg-amber/60' : isToday ? 'border-amber-dim' : 'border-line'}`} />
              })}
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3 text-xs">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
            {t('milestones.title')} <Info id="streak.milestones" />
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {STREAK_MILESTONES.map((m) => {
              const got = milestones.includes(m.day)
              const progress = Math.min(1, days / m.day)
              return (
                <div key={m.day} className={`rounded-md border p-2.5 ${got ? 'border-amber bg-amber/10' : next?.day === m.day ? 'border-amber-dim' : 'border-line'}`}>
                  <p className="font-forge text-lg font-bold text-amber">{t('streak.day', { n: m.day })}</p>
                  <p className="text-amber/90">{t('milestones.reward', { cosmetic: COSMETIC_BY_ID[m.cosmeticId]?.name, badge: COSMETIC_BY_ID[m.badgeId]?.name })}</p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-panel-2">
                    <div className="h-full origin-left bg-amber" style={{ transform: `scaleX(${progress})` }} />
                  </div>
                  <p className="mt-1 text-[10px] text-amber-dim">{got ? t('milestones.got') : t('milestones.toGo', { days: fmtDays(Math.max(0, m.day - days)) })}</p>
                </div>
              )
            })}
          </div>
        </section>

        <section className="mt-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('quests.title')} <Info id="quests.page" />
            </p>
            <ul className="mt-2 space-y-2.5">
              {QUESTS.map((q) => {
                const value = Math.min(q.goal, q.value(snapshot))
                const ready = value >= q.goal
                const isClaimed = claimed.includes(q.id)
                return (
                  <li key={q.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3">
                    <span className="min-w-0">
                      <span className={`block font-bold ${isClaimed ? 'text-data' : 'text-amber'}`}>
                        {isClaimed ? '✓ ' : ''}
                        {q.title}
                      </span>
                      <span className="block text-[10px] text-amber-dim">{q.body}</span>
                      <span className="mt-1 block h-1 overflow-hidden rounded-full bg-panel-2">
                        <span className="block h-full origin-left bg-amber" style={{ transform: `scaleX(${value / q.goal})` }} />
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={!ready || isClaimed}
                      onPointerDown={(e) => {
                        if (useGame.getState().claimQuest(q.id, q.gold)) {
                          play('chime', { gain: 0.7 })
                          emitAt(e.currentTarget, 'keycap', 26, 1)
                        }
                      }}
                      className="pressable min-w-[5.5rem] rounded-md border border-amber px-2 py-1.5 text-[11px] font-bold tabular-nums text-amber disabled:border-line disabled:text-amber-dim"
                    >
                      {isClaimed ? t('quests.claimed') : ready ? t('quests.claim', { gold: q.gold }) : `${value}/${q.goal}`}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('week.title')} <Info id="week.page" />
              </p>
              <ol className="mt-2 space-y-1.5">
                {FIRST_WEEK.map((d) => {
                  const done = d.done(snapshot)
                  return (
                    <li key={d.day} className="flex items-center gap-2">
                      <span className={`grid h-6 w-12 place-items-center rounded-sm border text-[10px] tracking-[0.15em] ${done ? 'border-data text-data' : 'border-line text-amber-dim'}`}>{t('gold.day', { n: d.day })}</span>
                      <span className={done ? 'text-data' : 'text-amber'}>
                        {done ? '✓ ' : ''}
                        {d.title}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </div>

            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('notify.title')} <Info id="notify.page" />
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={notify}
                onPointerDown={() => useGame.getState().setNotifyOptIn(!notify)}
                className={`mt-2 flex w-full items-center justify-between rounded-md border px-2.5 py-2 ${notify ? 'border-data text-data' : 'border-line text-amber'}`}
              >
                <span>{notify ? t('notify.on') : t('notify.off')}</span>
                <span className={`h-4 w-7 rounded-full p-0.5 ${notify ? 'bg-data' : 'bg-panel-2'}`}>
                  <span className={`block h-3 w-3 rounded-full bg-ink transition-transform ${notify ? 'translate-x-3' : ''}`} />
                </span>
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
