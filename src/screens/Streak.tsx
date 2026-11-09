import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useState } from 'react'
import { FirstSteps } from '../components/guide/FirstSteps'
import { ServerLine } from '../components/guide/ServerLine'
import { Info } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { pushToast } from '../components/fx/toastStore'
import { fmtDuration } from '@ch/sk-core/core/format'
import { fmtDaysT } from '../i18n/days'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { DAY_MS, utcMidnight } from '@ch/sk-core/rules/competition'
import { COSMETIC_BY_ID } from '@ch/sk-core/rules/cosmetics'
import { STREAK_MILESTONES, streakGold } from '@ch/sk-core/rules/growth'
import { claimServerQuest, claimStreakGold, useServerGuide, useServerQuests, useServerStreak } from '../store/sunucu/ilerleme'
import { useTranslation } from '../i18n'
import { calendarCells, weekRows } from './streakView'

// Everything on this screen is the game server's: the streak (GET /sk/streak), its gold (claimed, POST /sk/streak/claim),
// the quests and their gold (GET /quests/home, POST /quests/claim) and the guide with the first week (GET /sk/path).
// LAST 28 DAYS is the server's day list (`days`), not worked out from this browser's clock. Without an answer each
// card shows its one honest line; nothing is counted or paid in this browser.
export function Streak() {
  const { t } = useTranslation('growth')
  const streakAnswer = useServerStreak()
  const questsAnswer = useServerQuests()
  const guideAnswer = useServerGuide()
  const now = useClockNow(1_000)
  const [busy, setBusy] = useState<string | null>(null)

  const streak = streakAnswer?.data ?? null
  const quests = questsAnswer?.data ?? null
  const days = streak?.currentStreak ?? 0
  const kept = streak?.todayCounted ?? false
  const calendar = calendarCells(streak)
  const week = weekRows(guideAnswer?.data ?? null)
  const reached = new Set(streak?.milestones.filter((m) => m.reachedAt != null).map((m) => m.day))
  const next = streak?.next ?? null
  const flameScale = 1 + Math.min(1.6, Math.log10(1 + days) * 0.9)

  const refused = (code: string | undefined) => t(`claim.code.${code ?? 'other'}`, { defaultValue: t('claim.code.other') })

  const claimGold = async (el: HTMLElement) => {
    setBusy('streak')
    const r = await claimStreakGold()
    setBusy(null)
    if (r.ok) {
      play('chime', { gain: 0.7 })
      emitAt(el, 'keycap', 26, 1)
    } else {
      pushToast({ tone: 'risk', title: t('claim.refused'), body: refused(r.code) })
    }
  }

  const claimQuest = async (code: string, el: HTMLElement) => {
    setBusy(code)
    const r = await claimServerQuest(code)
    setBusy(null)
    if (r.ok) {
      play('chime', { gain: 0.7 })
      emitAt(el, 'keycap', 26, 1)
      if (r.gold != null) pushToast({ tone: 'good', title: t('quests.paid', { gold: r.gold }) })
    } else {
      pushToast({ tone: 'risk', title: t('claim.refused'), body: refused(r.code) })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 md:grid-cols-[auto_1fr]">
          <motion.div initial={{ scale: 0.8 }} animate={{ scale: flameScale }} transition={{ type: 'spring', stiffness: 200, damping: 14 }} className="mx-auto grid h-40 w-40 place-items-center">
            <Flame className="h-24 w-20" />
          </motion.div>
          <div>
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('streak.eyebrow')} <Info id="streak.page" />
            </p>
            <h1 className="font-forge text-5xl font-bold text-amber">{t('streak.day', { n: streak ? days : '—' })}</h1>
            {!streak ? (
              <ServerLine answer={streakAnswer} className="mt-1 text-amber-dim" />
            ) : (
              <p className={`mt-1 text-sm ${kept ? 'text-data' : 'text-ember'}`}>
                {kept
                  ? streak.claimedToday
                    ? t('streak.keptClaimed', { gold: streakGold(days + 1) })
                    : t('streak.keptClaim', { gold: streak.goldToday })
                  : days > 0
                    ? t('streak.keepIt', { left: fmtDuration(utcMidnight(now) + DAY_MS - now) })
                    : t('streak.start')}
              </p>
            )}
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
          <FirstSteps full />
        </section>

        <section className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('gold.title')} <Info id="streak.gold" />
            </p>
            <div className="mt-2 grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, i) => {
                // From the last kept day (today once kept); a streak starts at day 1.
                const d = Math.max(1, days - (kept ? 0 : 1)) + i
                const done = streak != null && kept && d <= days
                return (
                  <div key={d} className={`rounded-sm border px-1 py-2 text-center tabular-nums ${done ? 'border-amber bg-amber/10' : 'border-line'}`}>
                    <div className="text-[9px] text-amber-dim">{t('gold.day', { n: d })}</div>
                    <div className="font-bold text-amber">{streakGold(d)}</div>
                  </div>
                )
              })}
            </div>
            {streak && (
              <button
                type="button"
                disabled={!kept || streak.claimedToday || busy != null}
                onPointerDown={(e) => {
                  if (kept && !streak.claimedToday && busy == null) void claimGold(e.currentTarget)
                }}
                className="pressable mt-2 w-full rounded-md border border-amber px-2 py-1.5 text-[11px] font-bold tabular-nums text-amber disabled:border-line disabled:text-amber-dim"
              >
                {streak.claimedToday ? t('gold.claimedToday') : kept ? t('gold.claim', { gold: streak.goldToday }) : t('gold.playFirst')}
              </button>
            )}
            <p className="mt-2 text-[10px] text-amber-faint">{t('gold.offChain')}</p>
          </div>

          <div className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('calendar.title')} <Info id="streak.page" />
            </p>
            {calendar.state === 'answer' ? (
              <ServerLine answer={streakAnswer} className="mt-2 text-amber-dim" quiet />
            ) : calendar.state === 'notCounted' ? (
              <p className="mt-2 text-[11px] text-amber-dim">{t('calendar.notCounted')}</p>
            ) : (
              <>
                <div className="mt-2 grid grid-cols-7 gap-1">
                  {calendar.cells.map((c) => (
                    <div
                      key={c.day}
                      title={`${c.day} · ${t(`calendar.${c.kept === null ? 'unknownDay' : c.kept ? 'kept' : 'notKept'}`)}`}
                      className={`grid h-6 place-items-center rounded-sm border text-[10px] ${c.kept === true ? 'border-amber bg-amber/60' : c.today ? 'border-amber-dim' : 'border-line'} ${c.kept === null ? 'border-dashed text-amber-faint' : ''}`}
                    >
                      {c.kept === null ? '—' : null}
                    </div>
                  ))}
                </div>
                {calendar.unknown && <p className="mt-2 text-[10px] text-amber-faint">{t('calendar.unknown')}</p>}
              </>
            )}
          </div>
        </section>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3 text-xs">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
            {t('milestones.title')} <Info id="streak.milestones" />
          </p>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-3">
            {STREAK_MILESTONES.map((m) => {
              const got = reached.has(m.day)
              const progress = Math.min(1, days / m.day)
              return (
                <div key={m.day} className={`rounded-md border p-2.5 ${got ? 'border-amber bg-amber/10' : next?.day === m.day ? 'border-amber-dim' : 'border-line'}`}>
                  <p className="font-forge text-lg font-bold text-amber">{t('streak.day', { n: m.day })}</p>
                  <p className="text-amber/90">{t('milestones.reward', { cosmetic: COSMETIC_BY_ID[m.cosmeticId]?.name, badge: COSMETIC_BY_ID[m.badgeId]?.name })}</p>
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-panel-2">
                    <div className="h-full origin-left bg-amber" style={{ transform: `scaleX(${progress})` }} />
                  </div>
                  <p className="mt-1 text-[10px] text-amber-dim">
                    {!streak ? '—' : got ? t('milestones.got') : t('milestones.toGo', { days: fmtDaysT(Math.max(0, m.day - days)) })}
                  </p>
                </div>
              )
            })}
          </div>
        </section>

        <section className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[1.4fr_1fr]">
          <div className="rounded-lg border border-line bg-panel p-3 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('quests.title')} <Info id="quests.page" />
            </p>
            {!quests ? (
              <ServerLine answer={questsAnswer} className="mt-2 text-amber-dim" quiet />
            ) : quests.length === 0 ? (
              <p className="mt-2 text-[11px] text-amber-dim">{t('quests.none')}</p>
            ) : (
              <ul className="mt-2 space-y-2.5">
                {quests.map((q) => {
                  const ready = q.completed && !q.claimed
                  return (
                    <li key={q.code} className="grid grid-cols-[1fr_auto] items-center gap-x-3">
                      <span className="min-w-0">
                        <span className={`block font-bold ${q.claimed ? 'text-data' : 'text-amber'}`}>
                          {q.claimed ? '✓ ' : ''}
                          {q.title}
                        </span>
                        {q.line && <span className="block text-[10px] text-amber-dim">{q.line}</span>}
                        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-panel-2">
                          <span className="block h-full origin-left bg-amber" style={{ transform: `scaleX(${q.target > 0 ? Math.min(1, q.progress / q.target) : 0})` }} />
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={!ready || busy != null}
                        onPointerDown={(e) => {
                          if (ready && busy == null) void claimQuest(q.code, e.currentTarget)
                        }}
                        className="pressable min-w-[5.5rem] rounded-md border border-amber px-2 py-1.5 text-[11px] font-bold tabular-nums text-amber disabled:border-line disabled:text-amber-dim"
                      >
                        {q.claimed ? t('quests.claimed') : ready ? t('quests.claim', { gold: q.rewardGold }) : `${q.progress}/${q.target}`}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('week.title')} <Info id="week.page" />
              </p>
              {week.state === 'answer' ? (
                <ServerLine answer={guideAnswer} className="mt-2 text-amber-dim" quiet />
              ) : week.state === 'notCounted' ? (
                <p className="mt-2 text-[11px] text-amber-dim">{t('week.notCounted')}</p>
              ) : (
                <ol className="mt-2 space-y-1.5">
                  {week.rows.map((d) => (
                    <li key={d.id} className="flex items-center gap-2">
                      <span className={`grid h-6 w-12 place-items-center rounded-sm border text-[10px] tracking-[0.15em] ${d.done ? 'border-data text-data' : 'border-line text-amber-dim'}`}>{t('gold.day', { n: d.day })}</span>
                      <span className={d.done ? 'text-data' : d.done == null ? 'text-amber-dim' : 'text-amber'}>
                        {d.done ? '✓ ' : ''}
                        {d.title}
                      </span>
                      {d.done == null && <span className="text-[10px] text-amber-faint">{t('week.notCounted')}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('notify.title')} <Info id="notify.page" />
              </p>
              {/* No web push yet: the switch is shown off and cannot be turned on, rather than promising messages. */}
              <button
                type="button"
                role="switch"
                aria-checked={false}
                disabled
                className="mt-2 flex w-full items-center justify-between rounded-md border border-line px-2.5 py-2 text-amber-dim"
              >
                <span>{t('notify.closed')}</span>
                <span className="h-4 w-7 rounded-full bg-panel-2 p-0.5">
                  <span className="block h-3 w-3 rounded-full bg-ink" />
                </span>
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
