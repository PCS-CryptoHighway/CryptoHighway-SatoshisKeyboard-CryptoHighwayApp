import { Link } from '@tanstack/react-router'
import { fmtInt } from '@ch/sk-core/core/format'
import { AppBar } from '../components/layout/AppBar'
import { Info } from '../components/info/Info'
import { useTranslation } from '../i18n'
import { fetchTrainHome, type LessonCard, type Masterclass, type Path, type TrainHome } from '../api/train'
import { useTrainRead } from '../store/sunucu/train'
import { ServerLine } from './forge/ServerLine'
import { Badge, Card, EducationLine, Line, lang, playablePattern, useTrainWords } from './train/parts'

// TRAIN · the Lessons root — the web twin of iOS `SK/Train/SKTrainKoku.swift` (plan TI-1 §1). Sections in M0's order:
// header · TODAY'S LESSON · PATHS · three counters · PRACTICE · MASTERCLASS. Every number from `GET /sk/train/home`;
// the client computes nothing (T1). Asking → the asking line; no answer → OFFLINE; SK_TRAIN_ENABLED off (404) → the
// closed line; no lesson published → "No lesson is open to play." A failure clears the old answer.
// Not drawn on purpose: TRUE MIND (the web has no True Mind system: a dark system has no surface), TUTORIALS (no web
// target), M0's sample numbers ("+25 gold", "9 min", "93 lessons", "QUIZ AVG").
export function Train() {
  const { t } = useTranslation('train')
  const { answer } = useTrainRead(fetchTrainHome, [])
  const home = answer?.data ?? null
  const empty = home != null && home.today == null && home.paths.length === 0

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4">
        <header>
          <div className="flex items-center gap-2">
            <h1 className="text-[10px] tracking-[0.35em] text-amber-dim">{t('trainScreen:title')}</h1>
            <Info id="train.page" />
            <span className="ml-auto">
              <Badge>{t('account:game.usd')}</Badge>
            </span>
          </div>
          <EducationLine />
        </header>

        <Card label={t('bolum.bugun')} info="train.lesson">
          {!home ? <ServerLine failure={answer?.failure} /> : home.today ? <Today lesson={home.today} /> : <Line>{t('kok.kapali')}</Line>}
        </Card>

        {home && !empty && <Paths paths={home.paths} />}
        {home && <Counters counters={home.counters} />}
        <Practice />
        {home && <MasterclassCard m={home.masterclass} />}
      </main>
    </div>
  )
}

function Today({ lesson }: { lesson: LessonCard }) {
  const w = useTrainWords()
  const state = w.playerState(lesson.playerState)
  const length = w.length(lesson.length)
  return (
    <div className="flex flex-col gap-1.5" data-train-today={lesson.id}>
      <p className="truncate text-base font-bold text-amber">{lesson.title}</p>
      <Line>{lesson.promise}</Line>
      <div className="flex items-center gap-2 text-[10px] tracking-[0.15em] text-amber-dim">
        <Badge tone="amber">{w.kind(lesson.kind)}</Badge>
        {length && <span className="truncate tabular-nums">{length}</span>}
        <span className="flex-1" />
        {state && <span className="shrink-0">{state}</span>}
      </div>
      {lesson.condition && <Line>{lesson.condition}</Line>}
      {lesson.playerState !== 'kilitli' && !playablePattern(lesson.pattern) && <Line>{w.t('trainScreen:kart.oynanmiyor')}</Line>}
      {lesson.playerState !== 'kilitli' && playablePattern(lesson.pattern) && (
        // M0 CONTINUE → `train-lessons`: the button opens the lesson list; the card's START opens the player.
        <Link to="/train/lessons" className="mt-1 flex min-h-11 items-center justify-center rounded-md border border-amber bg-amber/10 text-xs font-bold tracking-[0.2em] text-amber hover:bg-amber/20">
          {lesson.playerState === 'devam' ? w.t('common:continue') : w.t('eylem.basla')}
        </Link>
      )}
    </div>
  )
}

function Paths({ paths }: { paths: Path[] }) {
  const { t } = useTranslation('train')
  if (paths.length === 0) return null
  return (
    <Card label={t('bolum.yollar')} info="train.paths">
      <ul className="flex flex-col gap-2">
        {paths.map((p) => (
          <li key={p.id}>
            <Link to="/train/lessons" search={{ yol: p.id }} className="block">
              <div className="flex items-baseline gap-2 text-xs">
                <span className={`min-w-0 flex-1 truncate ${p.locked ? 'text-amber-dim' : 'text-amber'}`}>{p.name}</span>
                <span className="shrink-0 tabular-nums text-amber-dim">
                  {fmtInt(p.done, lang())}/{fmtInt(p.published, lang())}
                </span>
              </div>
              {/* M0 `bar`: the ratio is only the bar's geometry (done / published). */}
              <div className="mt-1 h-[3px] overflow-hidden bg-line">
                <div className="h-full origin-left bg-amber" style={{ transform: `scaleX(${p.published > 0 ? p.done / p.published : 0})` }} />
              </div>
              {p.locked && p.condition && <Line>{p.condition}</Line>}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function Counters({ counters }: { counters: TrainHome['counters'] }) {
  const { t } = useTranslation('train')
  const l = lang()
  // Scorecard points 0–100 (Server tur.service); no point yet → "—".
  const avg = counters.scorecardAvg == null ? '—' : fmtInt(Math.round(counters.scorecardAvg), l)
  // The streak in the top bar's own words (same role); zero is the plain number.
  const streak = counters.dailyStreak > 0 ? t('appbar:day', { days: counters.dailyStreak }) : fmtInt(0, l)
  const cells: Array<[string, string]> = [
    [t('bolum.dersler'), fmtInt(counters.lessonsDone, l)],
    [t('etiket.karneOrtalama'), avg],
    [t('etiket.seri'), streak],
  ]
  return (
    <div className="grid grid-cols-3 gap-2" data-train-counters>
      {cells.map(([label, value]) => (
        <Card key={label} dense>
          <p className="truncate text-[10px] tracking-[0.15em] text-amber-dim">{label}</p>
          <p className="truncate text-lg font-bold tabular-nums text-amber">{value}</p>
        </Card>
      ))}
    </div>
  )
}

// PRACTICE: real screens only (TI-1 K-5). The web has no Dōjō wing: its practice ring is LFK.
function Practice() {
  const { t } = useTranslation('train')
  const links = [
    { to: '/terminal', label: t('appbar:nav.terminal') },
    { to: '/arcade', label: t('appbar:nav.arcade') },
    { to: '/lfk', label: t('appbar:nav.lfk') },
  ] as const
  return (
    <Card label={t('bolum.pratik')} info="train.practice">
      <div className="grid grid-cols-3 gap-2">
        {links.map((x) => (
          <Link key={x.to} to={x.to} className="flex min-h-11 items-center justify-center rounded-md border border-line px-1 text-[10px] tracking-[0.15em] text-amber-dim hover:border-amber-dim hover:text-amber">
            <span className="truncate">{x.label}</span>
          </Link>
        ))}
      </div>
    </Card>
  )
}

// MASTERCLASS: not drawn while no lesson is published (D10).
function MasterclassCard({ m }: { m: Masterclass }) {
  const { t } = useTranslation('train')
  if (m.published <= 0) return null
  return (
    <Card label={t('bolum.ustalik')} info="train.masterclass">
      <Link to="/train/lessons" className="block">
        <p className="text-lg font-bold tabular-nums text-amber">{fmtInt(m.published, lang())}</p>
        {!m.open && m.condition && <Line>{m.condition}</Line>}
      </Link>
    </Card>
  )
}
