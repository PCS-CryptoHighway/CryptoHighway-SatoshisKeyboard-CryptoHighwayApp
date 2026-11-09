import { Link, useNavigate } from '@tanstack/react-router'
import { AppBar } from '../../components/layout/AppBar'
import { Info } from '../../components/info/Info'
import { useTranslation } from '../../i18n'
import { fetchLessons, fetchTrainPaths, type LessonCard } from '../../api/train'
import { useTrainRead } from '../../store/sunucu/train'
import { ServerLine } from '../forge/ServerLine'
import { Badge, Card, EducationLine, Line, lessonInfoId, useTrainWords, playablePattern } from './parts'

// TRAIN · LESSONS — the web twin of iOS `SKDersListesi` + `SKDersKarti` (TI-2). M0 `train-lessons` order: the header
// card with the path filter → lesson cards. `GET /dersler?yol=` filters on the server (the client never filters the
// list itself); the filter names come from `GET /yollar` (server language); paths unreadable → only ALL stays.
// Not from M0: "LESSONS · 93", "4 DONE · 1 NEXT", fixed filter names — the filters are today's real paths.
export function LessonList({ path }: { path: string | null }) {
  const { t } = useTranslation('train')
  const navigate = useNavigate()
  const lessons = useTrainRead((s) => fetchLessons(path, s), [path]).answer
  const all = useTrainRead((s) => fetchLessons(null, s), []).answer
  const paths = useTrainRead(fetchTrainPaths, []).answer
  const filters = (paths?.data?.paths ?? []).filter((p) => p.published > 0)
  const list = lessons?.data ?? null

  const chip = (id: string | null, label: string) => {
    const on = path === id
    return (
      <button
        key={id ?? '*'}
        type="button"
        aria-pressed={on}
        onClick={() => void navigate({ to: '/train/lessons', search: id ? { yol: id } : {} })}
        className={`shrink-0 rounded-sm border px-2 py-1 text-[10px] tracking-[0.15em] ${on ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
      >
        {label}
      </button>
    )
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto flex max-w-[960px] flex-col gap-3 px-3 py-4">
        <Card label={t('bolum.dersler')} info="train.lessons" badge={<Badge>{t('account:game.usd')}</Badge>}>
          <div className="flex flex-col gap-2">
            <Link to="/train" className="text-[10px] tracking-[0.15em] text-amber-dim hover:text-amber">
              ‹ {t('trainScreen:title')}
            </Link>
            {filters.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {chip(null, t('arcade:filtre.hepsi', { p1: all?.data?.length ?? '' }).trim())}
                {filters.map((p) => chip(p.id, p.name))}
              </div>
            )}
            {!list ? <ServerLine failure={lessons?.failure} /> : list.length === 0 && <Line>{t('kok.kapali')}</Line>}
          </div>
        </Card>
        {list?.map((l) => <LessonCardView key={l.id} lesson={l} />)}
        <EducationLine />
      </main>
    </div>
  )
}

// One lesson card: title + ⓘ + kind badge · promise · length + state + START. Locked → the server's one-line
// condition instead of START (no "LOCKED" word). The card body is not a button: ⓘ and START are two targets.
export function LessonCardView({ lesson }: { lesson: LessonCard }) {
  const w = useTrainWords()
  const length = w.length(lesson.length)
  return (
    <Card label={<span className="text-amber">{lesson.title}</span>} info={lessonInfoId(lesson.id)} badge={<Badge tone="amber">{w.kind(lesson.kind)}</Badge>}>
      <div className="flex flex-col gap-1.5" data-train-lesson={lesson.id}>
        <p className="truncate text-xs text-amber">{lesson.promise}</p>
        {lesson.playerState === 'kilitli' ? (
          <Line>{lesson.condition ?? w.t('hata.LESSON_LOCKED')}</Line>
        ) : (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {length && <span className="truncate text-[10px] tabular-nums tracking-[0.15em] text-amber-dim">{length}</span>}
            {lesson.playerState === 'bitti' && <Badge>{w.t('durum.bitti')}</Badge>}
            {lesson.playerState === 'devam' && (
              <Badge tone="on" dot>
                {w.t('durum.acik')}
              </Badge>
            )}
            <span className="flex-1" />
            {playablePattern(lesson.pattern) ? (
              <Link
                to="/train/lessons/$id"
                params={{ id: lesson.id }}
                className="flex min-h-11 shrink-0 items-center rounded-md border border-amber bg-amber/10 px-4 text-xs font-bold tracking-[0.2em] text-amber hover:bg-amber/20"
              >
                {w.t('eylem.basla')}
              </Link>
            ) : (
              <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{w.t('trainScreen:kart.oynanmiyor')}</span>
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
