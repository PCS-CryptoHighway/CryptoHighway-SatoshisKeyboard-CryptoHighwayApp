import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from '../../i18n'
import { fmtAmount, fmtInt, fmtKeys, fmtPct } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { ceremonyPaid, ceremonyScript, dismissCeremony, startCutoffWatch, useIlerleme } from '../../store/sunucu/ilerleme'
import { rewardSummary } from '../../store/noticeText'
import { Info } from '../info/Info'
import { cutoffLaneLabel } from '../../screens/leaderboardLabels'
import { currentLang } from '../../i18n/lang'

const STEP_MS = 520

// The daily cutoff, as the game server ran it: boards frozen, the player's record signed, the rewards credited.
export function CutoffCinematic() {
  const { t } = useTranslation('fx')
  // Only the game server's record, once it has arrived. A cutoff the browser ran by itself is never drawn here.
  const record = useIlerleme((s) => s.ceremony)
  const [step, setStep] = useState(0)
  const id = record?.windowStart

  // Watches for the server's record for the whole visit (it needs a session; without one nothing is asked).
  useEffect(() => startCutoffWatch(), [])

  useEffect(() => {
    if (!record) return
    setStep(0)
    play('clang', { gain: 0.35, rate: 0.7 })
    const total = ceremonyScript(record).length + record.lines.length + 2
    const timers: number[] = []
    for (let i = 1; i <= total; i++) {
      timers.push(
        window.setTimeout(() => {
          setStep(i)
          if (i < total) play('tick', { gain: 0.25, rate: 0.9 + i * 0.03 })
          if (i === total && ceremonyPaid(record)) {
            play('chime', { gain: 0.8 })
            const x = window.innerWidth / 2
            const y = window.innerHeight / 2
            if (record.h2o > 0 || record.goldPaid > 0) emit('keycap', x, y, 70, 1.3)
            emit('spark', x, y, 50, 1.4)
          }
        }, i * STEP_MS),
      )
    }
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [id]) // replays only when a new record arrives

  if (!record) return null
  const script = ceremonyScript(record)
  const lines = record.lines
  const credited = record.paidAt ? new Date(record.paidAt).toISOString().slice(11, 16) : null

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[74] flex items-center justify-center overflow-y-auto bg-black px-4 py-8 font-mono text-amber"
      role="dialog"
      aria-label={t('cutoff.aria')}
    >
      <div className="w-full max-w-[560px]">
        <p className="flex items-center gap-1.5 text-[10px] tracking-[0.4em] text-amber-dim">
          {t('cutoff.kickerDaily')} <Info id="craft.cutoff" />
        </p>
        <h2 className="mt-1 font-forge text-4xl font-bold tracking-[0.12em] sm:text-5xl">{t('cutoff.title')}</h2>
        <p className="mt-1 text-[10px] tracking-[0.2em] text-amber-faint">{new Date(record.windowStart).toISOString().slice(0, 10)}</p>
        <div className="mt-4 space-y-1 text-sm text-amber/90">
          {script.slice(0, step).map(([key, values]) => (
            <p key={key}>{t(key, values)}</p>
          ))}
        </div>

        <ul className="mt-4 space-y-1.5 text-xs">
          {lines.slice(0, Math.max(0, step - script.length)).map((l) => {
            const linePaid = l.key > 0 || l.h2o > 0 || l.gold > 0
            return (
              <motion.li key={l.lane} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5">
                <span className="min-w-0 truncate text-amber-dim">
                  {cutoffLaneLabel(l.lane, l.label)}
                  {l.share != null && l.share > 0 ? t('cutoff.yourShare', { pct: fmtInt(l.share * 100, currentLang()) }) : ''}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="text-amber-dim">{l.rank ? `#${fmtInt(l.rank, currentLang())}` : '—'}</span>
                  {l.value != null && <span className="ml-2 text-amber-dim">{fmtPct(l.value, currentLang())}</span>}
                  <span className={`ml-3 font-bold ${linePaid ? 'text-data' : 'text-amber-faint'}`}>
                    {l.key > 0 ? `+${fmtKeys(l.key, currentLang())}` : linePaid ? `${t('kesimKayit:h2oArti', { p1: fmtAmount(l.h2o, currentLang(), 2) })} · ${t('kesimKayit:goldArti', { p1: fmtAmount(l.gold, currentLang(), 2) })}` : t('cutoff.noReward')}
                  </span>
                </span>
              </motion.li>
            )
          })}
        </ul>

        {step > script.length + lines.length && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-1 text-xs">
            {record.rentKeyUnits > 0 && (
              <p className="flex items-center gap-1.5 text-amber-dim">
                {t('cutoff.rent', { amount: fmtKeys(record.rentKeyUnits, currentLang()) })} <Info id="craft.cutoff" />
              </p>
            )}
            {record.shieldKeyUnits > 0 && (
              <p className="flex items-center gap-1.5 text-data">
                {t('cutoff.shielded', { amount: fmtKeys(record.shieldKeyUnits, currentLang()) })} <Info id="legend.shield" />
              </p>
            )}
            <p className="font-forge text-2xl font-bold text-amber">{rewardSummary({ totalKey: record.totalKeyUnits, h2o: record.h2o, gold: record.goldPaid })}</p>
            {credited && ceremonyPaid(record) && (
              <p className="flex flex-wrap items-center gap-1.5 text-data">
                {t('cutoff.credited', { at: credited, ref: (record.mutationId ?? '—').slice(0, 10) })} <Info id="craft.cutoff" />
              </p>
            )}
          </motion.div>
        )}

        {step > script.length + lines.length + 1 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5">
            <p className="flex items-center gap-1.5 text-xs text-amber-dim">
              {t('cutoff.recordsLater')} <Info id="boards.records" />
            </p>
            <button type="button" onPointerDown={dismissCeremony} className="pressable mt-4 rounded-md bg-amber px-5 py-2.5 font-bold text-ink">
              {t('common:continue')}
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>,
    document.body,
  )
}
