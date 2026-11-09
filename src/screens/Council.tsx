import { motion } from 'motion/react'
import { Fragment, useState } from 'react'
import type { TFunction } from 'i18next'
import { ServerLine } from '../components/community/ServerLine'
import { Info } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { fmtDaysT } from '../i18n/days'
import { COUNCIL_SEATS } from '@ch/sk-core/rules/community'
import { useServerCouncil, useServerCouncilMe } from '../store/sunucu/topluluk'
import { i18n, useTranslation } from '../i18n'
import { upper } from '../i18n/caps'

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Topics under the council's scope, at design stage (examples). Text: `consult.<id>.{scope,title,stage}`.
const CONSULTATIONS = ['mergeFall', 'aiCost', 'themes'] as const

// The server's words for why a player has no seat (features/sk-topluluk/community.rules.ts playerSeat), in the
// screen's language. Anything else the server writes is shown as it came.
const SEAT_REASONS: Record<string, string> = {
  'A seat needs a Primal Ancient Legendary keyboard.': 'council.needPal',
  'A seat needs an unbroken Daily Streak.': 'council.needStreak',
}
const seatReason = (t: TFunction, reason: string) => (SEAT_REASONS[reason] ? t(SEAT_REASONS[reason]) : reason)

export function Council() {
  const { t } = useTranslation('community')
  // KARAR 21 · D8: the 21 seats, the line and the seat changes are the game server's (real Primal Ancient Legendary
  // owners by Daily Streak). An empty seat stays empty; nobody stands in.
  const answer = useServerCouncil()
  const meAnswer = useServerCouncilMe()
  const council = answer?.ok ? answer.data : null
  const me = meAnswer?.ok ? meAnswer.data : null
  const seats = council?.seats ?? []
  const [picked, setPicked] = useState(0)
  const seat = seats[picked] ?? seats[0]
  const maxStreak = Math.max(1, ...seats.map((s) => (s.empty ? 0 : s.streak)))
  const lastSeat = seats[COUNCIL_SEATS - 1]
  const unnamed = t('legend:unnamed')

  const C = 210
  const R = 168

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
            {t('council.eyebrow')} <Info id="council.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('council.title')}</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">{t('council.lead')}</p>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1fr_1fr]">
          <section className="rounded-lg border border-line bg-panel p-3">
            <svg viewBox="0 0 420 420" className="mx-auto h-auto w-full max-w-[440px]" role="img" aria-label={t('council.tableLabel')}>
              <circle cx={C} cy={C} r={112} className="fill-panel-2 stroke-amber-dim" strokeWidth={2} />
              <circle cx={C} cy={C} r={96} fill="none" className="stroke-line" strokeWidth={1} />
              <text x={C} y={C - 4} textAnchor="middle" className="fill-amber font-forge text-[46px] font-bold">
                21
              </text>
              <text x={C} y={C + 22} textAnchor="middle" className="fill-amber-dim text-[11px] tracking-[0.4em]">
                {t('council.seats')}
              </text>
              {seats.map((s, i) => {
                const a = -Math.PI / 2 + (i / COUNCIL_SEATS) * Math.PI * 2
                const x = C + Math.cos(a) * R
                const y = C + Math.sin(a) * R
                const on = i === picked
                if (s.empty) {
                  return (
                    <g key={s.seat} onPointerDown={() => setPicked(i)} className="cursor-pointer">
                      <line x1={C + Math.cos(a) * 114} y1={C + Math.sin(a) * 114} x2={x} y2={y} className="stroke-line" strokeWidth={1} />
                      <circle cx={x} cy={y} r={on ? 15 : 12} className="fill-ink stroke-amber-dim" strokeWidth={1.5} strokeDasharray="3 3" />
                      <text x={x} y={y + 4} textAnchor="middle" className="fill-amber-dim text-[10px]">
                        {s.seat}
                      </text>
                    </g>
                  )
                }
                const glow = 0.3 + 0.7 * (Math.log(1 + s.streak) / Math.log(1 + maxStreak))
                return (
                  <g key={s.seat} onPointerDown={() => setPicked(i)} className="cursor-pointer">
                    <line x1={C + Math.cos(a) * 114} y1={C + Math.sin(a) * 114} x2={x} y2={y} className="stroke-line" strokeWidth={1} />
                    <circle cx={x} cy={y} r={on ? 19 : 16} className="fill-amber" opacity={glow * 0.35} />
                    <circle cx={x} cy={y} r={on ? 15 : 12} className={on ? 'fill-amber stroke-amber' : 'fill-ink stroke-amber'} strokeWidth={on ? 2 : 1.5} opacity={on ? 1 : glow} />
                    <text x={x} y={y + 4} textAnchor="middle" className={`${on ? 'fill-ink' : 'fill-amber'} text-[10px] font-bold`}>
                      {s.seat}
                    </text>
                  </g>
                )
              })}
            </svg>
            {!council && <ServerLine answer={answer} className="mt-2" />}
            {council && !council.available && <p className="mt-2 text-xs text-amber-dim">{t('council.noKeyboards')}</p>}
            {council?.available && council.filled === 0 && <p className="mt-2 text-xs text-amber-dim">{t('council.empty')}</p>}
            {council && council.filled > 0 && seat && (
              <motion.div key={seat.seat} initial={{ y: 4 }} animate={{ y: 0 }} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-xs">
                <span>
                  <span className="text-amber-dim">{t('council.seat', { n: seat.seat })}</span>
                  <b className={seat.empty ? 'text-amber-dim' : 'text-amber'}>{seat.empty ? t('council.emptySeat') : (seat.handle ?? unnamed)}</b>
                </span>
                {!seat.empty && (
                  <span className="flex items-center gap-1 tabular-nums">
                    <Flame /> {t('council.unbroken', { days: fmtDaysT(seat.streak) })}
                  </span>
                )}
              </motion.div>
            )}
          </section>

          <section className="space-y-4">
            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('council.yourSeat')} <Info id="council.seats" />
              </p>
              {!me ? (
                <ServerLine answer={meAnswer} className="mt-1" quiet />
              ) : !me.available ? (
                <p className="mt-1 text-amber/90">{t('council.noKeyboards')}</p>
              ) : me.eligible ? (
                <p className="mt-1 text-sm">
                  {me.seated ? (
                    <b className="text-data">{t('council.youHold', { n: me.rank })}</b>
                  ) : (
                    <>
                      <b className="text-amber">{t('council.nextAt', { n: me.rank })}</b> <span className="text-amber-dim">{t('council.gap', { days: fmtDaysT(me.gap) })}</span>
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-1 text-amber/90">
                  {seatReason(t, me.reason)} {lastSeat && !lastSeat.empty && t('council.lastSeat', { days: fmtDaysT(lastSeat.streak) })}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('council.changesWeek')} <Info id="council.seats" />
              </p>
              {!council ? (
                <ServerLine answer={answer} className="mt-1" quiet />
              ) : council.changes.length === 0 ? (
                <p className="mt-1 text-amber-dim">{council.filled === 0 ? t('council.empty') : t('council.noChangesWeek')}</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {council.changes.slice(0, 6).map((c) => (
                    <li key={`${c.day}-${c.seat}`} className="tabular-nums">
                      <span className="text-amber-dim">{fmtDay(c.day)} · </span>
                      <span className="text-ember">{c.lost ?? unnamed}</span> {t('council.lostSeat', { n: c.seat })}{' '}
                      {c.to != null || c.toStreak != null ? (
                        <>
                          <span className="text-amber-dim">{t('council.seatTo')}</span> <span className="text-data">{c.to ?? unnamed}</span>
                          {c.toStreak != null && ` (${fmtDaysT(c.toStreak)})`}
                        </>
                      ) : (
                        <span className="text-amber-dim">{t('council.seatEmptied')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('council.nextInLine')} <Info id="council.seats" />
              </p>
              {!council && <ServerLine answer={answer} className="mt-1" quiet />}
              {council?.waitlist.length === 0 && <p className="mt-1 text-amber-dim">{t('council.noWaitlist')}</p>}
              <ol className="mt-1 space-y-0.5 tabular-nums">
                {council?.waitlist.map((w, i) => (
                  <li key={i} className={`flex justify-between ${w.you ? 'text-amber' : ''}`}>
                    <span>
                      <span className="text-amber-dim">{COUNCIL_SEATS + i + 1}. </span>
                      {w.handle ?? unnamed}
                    </span>
                    <span className="text-amber-dim">{fmtDaysT(w.streak)}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>

        <section className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3 text-xs md:grid-cols-2">
          <div className="rounded-lg border border-line bg-panel p-3">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('council.does')} <Info id="council.power" />
            </p>
            <dl className="mt-2 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5">
              {(['power', 'binding', 'inScope', 'outScope', 'testing'] as const).map((k) => (
                <Fragment key={k}>
                  <dt className="text-amber-dim">{t(`council.${k}.term`)}</dt>
                  <dd>{t(`council.${k}.def`)}</dd>
                </Fragment>
              ))}
            </dl>
          </div>
          <div className="rounded-lg border border-line bg-panel p-3">
            <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('council.onTable')}</p>
            <ul className="mt-2 space-y-2">
              {CONSULTATIONS.map((c) => (
                <li key={c}>
                  <p className="text-[10px] tracking-[0.15em] text-amber-faint">{upper(t(`consult.${c}.scope`))}</p>
                  <p className="font-bold text-amber">{t(`consult.${c}.title`)}</p>
                  <p className="text-amber-dim">{t(`consult.${c}.stage`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  )
}
