import { Link } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import { useMemo } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { fmtInt, fmtPct } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { hallOfChampions, type Champion } from '@ch/sk-core/rules/community'
import { DAY_MS, utcMidnight } from '@ch/sk-core/rules/competition'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { useGame } from '../store/store'
import { i18n, useTranslation } from '../i18n'

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function fmtSpan(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3_600)
  const m = Math.floor((s % 3_600) / 60)
  return d > 0 ? `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m` : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

function Plaque({ c, disputeLeft }: { c: Champion; disputeLeft: number | null }) {
  const { t } = useTranslation('boards')
  const reduce = useReducedMotion()
  const struck = c.disqualified != null
  return (
    <article className={`relative overflow-hidden rounded-md border-2 p-4 ${struck ? 'border-ember/60' : 'border-amber-dim'} bg-linear-to-b from-panel-2 via-panel-deep to-ink`}>
      {!reduce && !struck && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-linear-to-r from-transparent via-amber/10 to-transparent"
          animate={{ x: ['0%', '420%'] }}
          transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
        />
      )}
      <p className="text-[9px] tracking-[0.35em] text-amber-dim">
        {t('hall.plaqueSeason', { season: c.season, lane: t(`hall.lane.${c.lane}`) })}
      </p>
      <p className={`mt-1 font-forge text-2xl font-bold tracking-[0.06em] sm:text-3xl ${struck ? 'text-amber-dim' : 'text-amber'}`}>{c.handle}</p>
      <p className="text-xs tabular-nums text-amber-dim">
        {t(c.lane === 'tradeAvg' ? 'hall.valueTradeAvg' : 'hall.valueAccount', { value: fmtPct(c.value) })}
        {c.replaced ? t('hall.replaced', { handle: c.replaced }) : ''}
      </p>
      {disputeLeft != null && !struck && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] tabular-nums text-amber">
          {t('hall.dispute', { keys: fmtInt(DEMO.seasons.championKeys), left: fmtSpan(disputeLeft) })} <Info id="hall.dispute" />
        </p>
      )}
      {c.disqualified && (
        <div className="relative mt-3 rounded-sm border border-ember bg-ember/10 p-2 text-[11px] text-amber/90">
          <span aria-hidden="true" className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-ember" />
          <span aria-hidden="true" className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-ember" />
          <p className="flex items-center gap-1.5 font-bold tracking-[0.15em] text-ember">
            {t('hall.dqNote')} <Info id="hall.record" />
          </p>
          <p className="mt-1">{c.disqualified.reason}</p>
          <p className="mt-1 text-amber-dim">
            {t('hall.dqTrail', { proposed: fmtDate(c.disqualified.proposedAt), approved: fmtDate(c.disqualified.approvedAt), votes: c.disqualified.votes, tx: shortAddress(c.disqualified.tx) })}
          </p>
          <p className="mt-1 text-amber-dim">{t('hall.recordStays')}</p>
        </div>
      )}
    </article>
  )
}

export function Hall() {
  const { t } = useTranslation('boards')
  const seed = useGame((s) => s.worldSeed)
  const anchorMs = useGame((s) => s.wallet?.connectedAt ?? s.trialStartedAt)
  const now = useClockNow(1_000)
  const anchor = utcMidnight(anchorMs ?? now)
  const hall = useMemo(() => hallOfChampions(seed, anchor, DEMO.seasons.lengthDays), [seed, anchor])
  const { live } = hall
  const liveDay = Math.min(DEMO.seasons.lengthDays, Math.floor((now - live.from) / DAY_MS) + 1)
  const designs = hall.seasons[0]?.champions.filter((c) => c.design && !c.disqualified) ?? []

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-5">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
            {t('hall.eyebrow')} <Info id="hall.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-5xl">{t('hall.title')}</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">{t('hall.lead')}</p>
        </header>

        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber bg-amber/5 px-4 py-3 text-xs">
          <span className="flex flex-wrap items-center gap-x-1.5">
            <b className="text-amber">{t('hall.season', { season: live.season })}</b> <span className="text-amber-dim">{t('hall.seasonDay', { day: liveDay, length: DEMO.seasons.lengthDays, left: fmtSpan(live.to - now) })}</span>
            <Info id="hall.season" />
          </span>
          <Link to="/leaderboards" className="rounded-sm border border-amber-dim px-2 py-1 text-amber hover:border-amber">
            {t('hall.seeLeaders')}
          </Link>
        </section>

        {/* KARAR 21: champions are real players' results; before a season ends there is none. */}
        {hall.seasons.length === 0 && <p className="mb-8 rounded-lg border border-line bg-panel p-4 text-xs text-amber-dim">{t('hall.empty')}</p>}
        {hall.seasons.map((season) => {
          const disputeEnds = season.to + DEMO.seasons.disputeDays * DAY_MS
          return (
            <section key={season.season} className="mb-8">
              <p className="mb-2 text-[10px] tracking-[0.3em] text-amber-dim">
                {t('hall.seasonRange', { season: season.season, from: fmtDate(season.from), to: fmtDate(season.to) })}
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {season.champions.map((c) => (
                  <Plaque key={`${c.season}-${c.lane}-${c.handle}`} c={c} disputeLeft={disputeEnds > now ? disputeEnds - now : null} />
                ))}
              </div>
            </section>
          )
        })}

        {designs.length > 0 && (
          <section className="rounded-lg border border-line bg-panel p-4 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('hall.designs')} <Info id="hall.design" />
            </p>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {designs.map((c) => (
                <div key={c.handle} className="rounded-md border border-line p-3">
                  <p className="font-forge text-lg font-bold text-amber">{c.design?.name}</p>
                  <p className="text-amber/85">{c.design?.concept}</p>
                  <p className="mt-1 text-[10px] text-amber-dim">{t('hall.designCredit', { handle: c.handle })}</p>
                </div>
              ))}
            </div>
            <Link to="/vote" className="mt-3 inline-block rounded-sm border border-amber-dim px-2 py-1 text-amber hover:border-amber">
              {t('hall.voteOnIt')}
            </Link>
          </section>
        )}
      </main>
    </div>
  )
}
