import { Link } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import type { TFunction } from 'i18next'
import type { HallChampion, HallSeason } from '../api/topluluk'
import { ServerLine } from '../components/community/ServerLine'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { fmtNum } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { DAY_MS } from '@ch/sk-core/rules/competition'
import { useServerHall } from '../store/sunucu/topluluk'
import { i18n, useTranslation } from '../i18n'
import { currentLang } from '../i18n/lang'

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function fmtSpan(ms: number, t: (key: string, values: Record<string, string | number>) => string): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86_400)
  const h = Math.floor((s % 86_400) / 3_600)
  const m = Math.floor((s % 3_600) / 60)
  return d > 0 ? t('community:span.dhm', { d, h: String(h).padStart(2, '0'), m: String(m).padStart(2, '0') }) : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// The server's words for a season closed without champions (efsane.service.ts KOSUL), in the screen's language.
const SEASON_NOTES: Record<string, string> = {
  'The ranked lanes were not running this season, so no champion was written.': 'hall.noteNoLanes',
  'The ranked lanes ran for part of this season, so no champion was written.': 'hall.notePartial',
}
const seasonNote = (t: TFunction, note: string) => (SEASON_NOTES[note] ? t(SEASON_NOTES[note]) : note)

function Plaque({ season, c }: { season: number; c: HallChampion }) {
  const { t } = useTranslation('leaderboards')
  const reduce = useReducedMotion()
  return (
    <article className={`relative overflow-hidden rounded-md border-2 p-4 ${c.you ? 'border-amber' : 'border-amber-dim'} bg-linear-to-b from-panel-2 via-panel-deep to-ink`}>
      {!reduce && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-linear-to-r from-transparent via-amber/10 to-transparent"
          animate={{ x: ['0%', '420%'] }}
          transition={{ duration: 3.2, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
        />
      )}
      <p className="text-[9px] tracking-[0.35em] text-amber-dim">
        {t('hall.plaqueSeason', { season, lane: t(`hall.lane.${c.lane}`, { defaultValue: c.lane }) })}
        {c.rank > 1 ? ` · #${c.rank}` : ''}
      </p>
      <p className="mt-1 font-forge text-2xl font-bold tracking-[0.06em] text-amber sm:text-3xl">{c.handle ?? t('legend:unnamed')}</p>
      <p className="text-xs tabular-nums text-amber-dim">{t('hall.score', { value: fmtNum(c.score, currentLang()) })}</p>
    </article>
  )
}

function Season({ season }: { season: HallSeason }) {
  const { t } = useTranslation('leaderboards')
  return (
    <section className="mb-8">
      <p className="mb-2 text-[10px] tracking-[0.3em] text-amber-dim">
        {t('hall.seasonRange', { season: season.no, from: fmtDate(Date.parse(season.from)), to: fmtDate(Date.parse(season.to)) })}
      </p>
      {season.champions.length === 0 ? (
        <p className="rounded-lg border border-line bg-panel p-4 text-xs text-amber-dim">{season.note ? seasonNote(t, season.note) : t('hall.noChampion')}</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {season.champions.map((c) => (
            <Plaque key={`${c.lane}-${c.rank}`} season={season.no} c={c} />
          ))}
        </div>
      )}
    </section>
  )
}

export function Hall() {
  const { t } = useTranslation('leaderboards')
  // KARAR 21: seasons and champions are the game server's (real lane winners); before a season closes there is none.
  const answer = useServerHall()
  const hall = answer?.ok ? answer.data : null
  const now = useClockNow(1_000)
  const live = hall?.live ?? null
  const from = live ? Date.parse(live.from) : 0
  const to = live ? Date.parse(live.to) : 0
  const length = live ? Math.round((to - from) / DAY_MS) : 0
  const liveDay = live ? Math.min(length, Math.floor((now - from) / DAY_MS) + 1) : 0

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
          <span className={`flex items-center gap-x-1.5 ${hall ? 'flex-wrap' : 'min-w-0 flex-1'}`}>
            {!hall ? (
              <ServerLine answer={answer} />
            ) : live ? (
              <>
                <b className="text-amber">{t('hall.season', { season: live.no })}</b> <span className="text-amber-dim">{t('hall.seasonDay', { day: liveDay, length, left: fmtSpan(to - now, t) })}</span>
              </>
            ) : (
              <span className="text-amber-dim">{t('hall.season1')}</span>
            )}
            <Info id="hall.season" />
          </span>
          <Link to="/leaderboards" className="rounded-sm border border-amber-dim px-2 py-1 text-amber hover:border-amber">
            {t('hall.seeLeaders')}
          </Link>
        </section>

        {hall && live && hall.seasons.length === 0 && <p className="mb-8 rounded-lg border border-line bg-panel p-4 text-xs text-amber-dim">{t('hall.empty')}</p>}
        {hall?.seasons.map((season) => <Season key={season.no} season={season} />)}
      </main>
    </div>
  )
}
