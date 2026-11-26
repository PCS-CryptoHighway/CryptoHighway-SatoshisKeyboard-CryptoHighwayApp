import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { CountUp } from '../../components/fx/CountUp'
import { Info } from '../../components/info/Info'
import { useInfoSheet } from '../../components/info/infoStore'
import { fmtInt, fmtPct } from '@ch/sk-core/core/format'
import { createRng } from '@ch/sk-core/core/rng'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { CHAT_AFTER_LOSS, CHAT_AFTER_WIN, makeHandle } from '@ch/sk-core/rules/handles'
import { getSession, useSession } from '../../api/session'
import { useGame } from '../../store/store'
import { useOnboarding } from './onboarding'
import { currentLang } from '../../i18n/lang'
import { printedTone } from '../../theme/yon'

// The First Strike board: the game server's field (Server strike.rules `Alan` + `playersLive`) — other real players'
// best strikes in the last `windowHours`, a handle and a net percent each (no keyboard: the server sends none). Nobody
// else → an honest empty board that says why and how it fills (iOS SKUyanisSiralama.emptyState). Players live is the
// field's own count; unread (null) → no line. The own row is the signed-in player's name, else YOU / SEN (KARAR 88 c).
export function LeaderboardSlide() {
  const beat = useOnboarding((s) => s.beat)
  const outcome = useOnboarding((s) => s.outcome)
  const worldSeed = useGame((s) => s.worldSeed)
  // Re-reads the session's handle when the session changes.
  useSession((s) => s.uid)
  const handle = getSession()?.handle?.trim() || null
  const field = outcome?.field ?? null
  const show = beat === 'leaderboard' && field != null
  const [rank, setRank] = useState(() => field?.rankAtZero ?? 0)
  const [chat, setChat] = useState<{ handle: string; line: string } | null>(null)
  const strikeId = outcome?.strikeId
  const { t } = useTranslation()

  useEffect(() => {
    if (!show || !field || !outcome) return
    setRank(field.rankAtZero)
    setChat(null)
    play('whoosh', { gain: 0.6 })
    const up = window.setTimeout(() => setRank(field.rankAfter), 500)
    // KARAR 21: no crowd voice in a build; another player's words come from the game server.
    if (!SIM_CROWD) return () => window.clearTimeout(up)
    const rng = createRng(`${worldSeed}:chat:${outcome.strikeId}`)
    const talk = window.setTimeout(() => {
      setChat({ handle: makeHandle(rng), line: rng.pick(outcome.won === true ? CHAT_AFTER_WIN : CHAT_AFTER_LOSS) })
      play('click', { gain: 0.3 })
    }, 1_500)
    return () => {
      window.clearTimeout(up)
      window.clearTimeout(talk)
    }
  }, [show, strikeId])

  const pnlPct = outcome?.pnlPct ?? null

  return (
    <AnimatePresence>
      {show && field && outcome && (
        <motion.aside
          initial={{ x: '115%' }}
          animate={{ x: 0 }}
          exit={{ x: '115%' }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          className="fixed bottom-3 right-3 z-30 w-[min(340px,calc(100vw-24px))] rounded-lg border border-line bg-panel/95 p-3 text-xs shadow-2xl backdrop-blur sm:bottom-auto sm:top-20"
        >
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[10px] tracking-[0.25em] text-amber-dim">{t('strike:board.title', { h: field.windowHours })}</span>
            <Info id="strike.leaderboard" />
          </div>
          {field.playersLive != null && (
            <div className="mb-2 flex items-center gap-2 text-[11px] text-data">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
              {t('strike:board.live', { players: fmtInt(field.playersLive, currentLang()) })} <Info id="strike.result" />
            </div>
          )}
          {field.top.length === 0 ? (
            <div className="mb-2 flex flex-col gap-1">
              <p className="text-amber/90">{t('strike:board.empty')}</p>
              <p className="text-[11px] text-amber-dim">{t('strike:board.empty.why', { h: field.windowHours })}</p>
              <button
                type="button"
                onClick={() => useInfoSheet.getState().open('strike.leaderboard')}
                className="min-h-[44px] self-start text-[11px] font-bold tracking-wider text-amber hover:text-amber"
              >
                {t('strike:board.how')}
              </button>
            </div>
          ) : (
            <>
              <ol className="space-y-1">
                {field.top.map((row, i) => (
                  <li key={`${i}:${row.handle}`} className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="w-8 text-amber-dim">#{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">{row.handle}</span>
                    <span className={printedTone(fmtPct(row.pnlPct, currentLang()))}>{fmtPct(row.pnlPct, currentLang())}</span>
                  </li>
                ))}
              </ol>
              <div className="my-1 text-center text-amber-faint">⋯</div>
            </>
          )}
          <div className="flex items-center justify-between gap-2 rounded-sm border border-amber bg-amber/10 px-2 py-1.5 tabular-nums">
            <span className="flex items-center gap-1 font-bold text-amber">
              #<CountUp value={rank} format={(n) => fmtInt(n, currentLang())} durationMs={1_400} />
              {field.rankAfter < field.rankAtZero && <span className="text-data">▲</span>}
            </span>
            <span className="min-w-0 flex-1 truncate font-bold">{handle ?? t('strike:board.you')}</span>
            {pnlPct != null && <span className={printedTone(fmtPct(pnlPct, currentLang()))}>{fmtPct(pnlPct, currentLang())}</span>}
          </div>
          <AnimatePresence>
            {chat && (
              <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-2 rounded-sm bg-panel-2 px-2 py-1.5 text-amber/90">
                <span className="text-data">{chat.handle}</span> {chat.line}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
