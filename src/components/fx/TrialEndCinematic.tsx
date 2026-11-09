import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from '../../i18n'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useShallow } from 'zustand/react/shallow'
import { play } from '../../fx/audio'
import { QUESTS } from '@ch/sk-core/rules/growth'
import { tierName, type Tier } from '@ch/sk-core/rules/keyboard'
import { questSnapshot } from '../../store/progress'
import { STANDARD_ID, useGame } from '../../store/store'
import { dismissServerEnd, useDeneme } from '../../store/sunucu/deneme'
import { useIlerleme } from '../../store/sunucu/ilerleme'
import { Info } from '../info/Info'
import { KeyboardIcon } from '../keyboard/KeyboardIcon'
import { Flame } from '../layout/AppBar'

type Ember = { id: number; x: number; y: number; dx: number; dy: number; lift: number; delay: number }

const CRACK_MS = 1_000
const AI_MS = 2_700
const NEXT_MS = 4_300

// Minute 30: the trial keyboards turn to embers and flow back to the forge.
export function TrialEndCinematic() {
  const { t } = useTranslation('fx')
  // Blok 221: the server's end (store/sunucu/deneme.ts, `ended` or a replay keyboard gone) when the server has answered
  // a trial; this browser's own only while it has not. The positions on the trial keyboards were closed by the server.
  const serverShow = useDeneme((s) => s.endShow)
  const serverAnswered = useIlerleme((s) => s.guide?.data?.trial != null)
  const localShow = useGame((s) => s.trialEndShow)
  const show = serverShow ? { tiers: serverShow.tiers as Tier[], at: serverShow.at, replay: serverShow.replay } : serverAnswered ? null : localShow
  const standardPlus = useGame((s) => s.keyboards.find((k) => k.id === STANDARD_ID)?.plus ?? 0)
  // KARAR 135 b: the streak is the game server's (GET /sk/streak); not answered, the day line is not drawn.
  const streakDays = useIlerleme((s) => s.streak?.data?.currentStreak ?? null)
  const notify = useGame((s) => s.notifyOptIn)
  const claimed = useGame((s) => s.questsClaimed)
  const snapshot = useGame(useShallow(questSnapshot))
  const navigate = useNavigate()
  const [phase, setPhase] = useState<'crack' | 'burn' | 'ai' | 'next'>('crack')
  const [embers, setEmbers] = useState<Ember[]>([])
  const [typed, setTyped] = useState(0)
  const iconRefs = useRef<Array<HTMLDivElement | null>>([])

  const aiLine = standardPlus >= 1 ? t('trialEnd.aiPlus', { plus: standardPlus }) : t('trialEnd.aiZero')

  useEffect(() => {
    if (!show) return
    setPhase('crack')
    setEmbers([])
    setTyped(0)
    play('heartbeat', { gain: 0.8 })
    const timers = [
      window.setTimeout(() => {
        setPhase('burn')
        play('fire', { gain: 0.7 })
        play('whoosh', { gain: 0.5 })
        const target = [...document.querySelectorAll('a[href$="/forge"]')].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0)
        const tx = target ? target.left + target.width / 2 : 80
        const ty = target ? target.top + target.height / 2 : 24
        const next: Ember[] = []
        iconRefs.current.forEach((el, i) => {
          const r = el?.getBoundingClientRect()
          if (!r) return
          for (let j = 0; j < 14; j++) {
            const x = r.left + r.width * (0.15 + ((j * 37) % 70) / 100)
            const y = r.top + r.height * (0.2 + ((j * 53) % 60) / 100)
            next.push({ id: i * 100 + j, x, y, dx: tx - x, dy: ty - y, lift: 40 + ((j * 29) % 80), delay: i * 0.12 + j * 0.035 })
          }
        })
        setEmbers(next)
      }, CRACK_MS),
      window.setTimeout(() => setPhase('ai'), AI_MS),
      window.setTimeout(() => {
        setPhase('next')
        play('chime', { gain: 0.5 })
      }, NEXT_MS),
    ]
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [show?.at]) // replays only for a new ending

  useEffect(() => {
    if (!show || (phase !== 'ai' && phase !== 'next')) return
    const id = window.setInterval(() => setTyped((n) => (n >= aiLine.length ? n : n + 1)), 26)
    return () => window.clearInterval(id)
  }, [phase, show, aiLine.length])

  if (!show) return null
  const quests = QUESTS.filter((q) => !claimed.includes(q.id)).slice(0, 3)
  const done = () => (serverShow ? dismissServerEnd() : useGame.getState().dismissTrialEnd())

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[72] overflow-y-auto bg-linear-to-b from-black/40 via-black/92 to-black px-4 pb-8 pt-24 font-mono text-amber"
      role="dialog"
      aria-label={t('trialEnd.title')}
    >
      <div className="mx-auto w-full max-w-[600px] text-center">
        <p className="text-[10px] tracking-[0.4em] text-ember">{show.replay ? t('trialEnd.fiveMinutesUp') : t('trialEnd.minute30')}</p>
        <h2 className="mt-1 font-forge text-4xl font-bold tracking-[0.1em] sm:text-5xl">{t('trialEnd.title')}</h2>

        <div className="mt-6 flex items-end justify-center gap-6">
          {show.tiers.map((tier, i) => (
            <motion.div
              key={tier}
              ref={(el) => {
                iconRefs.current[i] = el
              }}
              animate={phase === 'crack' ? { x: [0, -3, 3, -2, 2, 0] } : { opacity: 0, scale: 0.6, filter: 'blur(3px)' }}
              transition={phase === 'crack' ? { duration: 0.5, repeat: 1 } : { duration: 0.7, delay: i * 0.12 }}
              className="flex flex-col items-center gap-1"
            >
              <KeyboardIcon tier={tier} size={72} />
              <span className="text-[10px] tracking-[0.2em] text-amber-dim">{tierName(tier).toUpperCase()}</span>
            </motion.div>
          ))}
        </div>

        {(phase === 'ai' || phase === 'next') && (
          <p className="mx-auto mt-6 max-w-[46ch] rounded-md border border-data-dim bg-panel/80 px-3 py-2 text-left text-sm text-data">
            <span className="mr-2 text-[10px] tracking-[0.2em] text-data-dim">SK·AI</span>
            {aiLine.slice(0, typed)}
          </p>
        )}

        {phase === 'next' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3 text-left sm:grid-cols-2">
            <section className="rounded-lg border border-line bg-panel p-3 sm:col-span-2">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('trialEnd.quests')} <Info id="quests.page" />
              </p>
              <ul className="mt-2 space-y-2">
                {quests.map((q) => {
                  const value = Math.min(q.goal, q.value(snapshot))
                  return (
                    <li key={q.id} className="text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="truncate">{q.title}</span>
                        <span className="shrink-0 tabular-nums text-amber-dim">
                          {t('trialEnd.questProgress', { value, goal: q.goal, gold: q.gold })}
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-panel-2">
                        <div className="h-full origin-left bg-amber" style={{ transform: `scaleX(${value / q.goal})` }} />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
            <section className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('trialEnd.streak')} <Info id="streak.page" />
              </p>
              {streakDays != null && (
                <p className="mt-2 flex items-center gap-2 text-lg font-bold">
                  <Flame className="h-6 w-5" /> {t('trialEnd.day', { n: Math.max(1, streakDays) })}
                </p>
              )}
              <p className="text-[11px] text-amber-dim">{t('trialEnd.streakHint')}</p>
            </section>
            <section className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                {t('trialEnd.notifications')} <Info id="notify.page" />
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={notify}
                onPointerDown={() => useGame.getState().setNotifyOptIn(!notify)}
                className={`mt-2 flex w-full items-center justify-between rounded-md border px-2.5 py-2 text-xs ${notify ? 'border-data text-data' : 'border-line text-amber'}`}
              >
                <span>{notify ? t('trialEnd.notifyOn') : t('trialEnd.notifyOff')}</span>
                <span className={`h-4 w-7 rounded-full p-0.5 ${notify ? 'bg-data' : 'bg-panel-2'}`}>
                  <span className={`block h-3 w-3 rounded-full bg-ink transition-transform ${notify ? 'translate-x-3' : ''}`} />
                </span>
              </button>
              <p className="mt-1 text-[10px] text-amber-faint">{t('trialEnd.notifyHint')}</p>
            </section>
            <div className="flex flex-wrap justify-center gap-2 sm:col-span-2">
              <button
                type="button"
                onPointerDown={() => {
                  done()
                  void navigate({ to: '/forge' })
                }}
                className="pressable rounded-md bg-amber px-5 py-2.5 font-bold text-ink"
              >
                {t('trialEnd.goToForge')}
              </button>
              <button type="button" onPointerDown={done} className="rounded-md border border-line px-4 py-2 text-sm text-amber hover:border-amber-dim">
                {t('trialEnd.keepPlaying')}
              </button>
            </div>
          </motion.div>
        )}
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-amber-faint">
          {t('trialEnd.ownStay')} <Info id="trial.end" />
        </p>
      </div>

      {embers.map((e) => (
        <motion.span
          key={e.id}
          aria-hidden="true"
          className="pointer-events-none fixed h-1.5 w-1.5 rounded-full bg-ember shadow-[0_0_10px_3px_rgba(255,90,31,0.75)]"
          style={{ left: e.x, top: e.y }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 1 }}
          animate={{ x: [0, e.dx * 0.35, e.dx], y: [0, e.dy * 0.35 - e.lift, e.dy], opacity: [0, 1, 0], scale: [1.2, 1, 0.3] }}
          transition={{ duration: 1.6, delay: e.delay, ease: 'easeInOut' }}
        />
      ))}
    </motion.div>,
    document.body,
  )
}
