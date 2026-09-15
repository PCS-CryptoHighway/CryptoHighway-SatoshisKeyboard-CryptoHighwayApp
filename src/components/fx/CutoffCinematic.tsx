import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { fmtAmount, fmtKeys, fmtPct } from '../../core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { shortAddress } from '../../sim/handles'
import { useGame } from '../../store/store'
import { Info } from '../info/Info'

const SCRIPT = ['> boards frozen', '> the server signs the winner list', '> the treasury program sends the transfers']
const STEP_MS = 520

// The daily cutoff: boards freeze, the winner list is signed and rewards land in the wallet.
export function CutoffCinematic() {
  const record = useGame((s) => s.cutoffShow)
  const [step, setStep] = useState(0)
  const id = record?.id

  useEffect(() => {
    if (!record) return
    setStep(0)
    play('clang', { gain: 0.35, rate: 0.7 })
    const total = SCRIPT.length + record.lines.length + 2
    const timers: number[] = []
    for (let i = 1; i <= total; i++) {
      timers.push(
        window.setTimeout(() => {
          setStep(i)
          if (i < total) play('tick', { gain: 0.25, rate: 0.9 + i * 0.03 })
          if (i === total && (record.totalKey > 0 || record.h2o > 0 || record.gold > 0)) {
            play('chime', { gain: 0.8 })
            const x = window.innerWidth / 2
            const y = window.innerHeight / 2
            if (record.h2o > 0 || record.gold > 0) emit('keycap', x, y, 70, 1.3)
            emit('spark', x, y, 50, 1.4)
          }
        }, i * STEP_MS),
      )
    }
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [id]) // replays only when a new cutoff arrives

  if (!record) return null
  const paidLines = record.lines

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[74] flex items-center justify-center overflow-y-auto bg-black px-4 py-8 font-mono text-amber"
      role="dialog"
      aria-label="Daily cutoff"
    >
      <div className="w-full max-w-[560px]">
        <p className="flex items-center gap-1.5 text-[10px] tracking-[0.4em] text-amber-dim">
          {record.scheduled ? 'DAILY CUTOFF · 00:00 UTC' : 'CUTOFF · RUN BY THE PRESENTER'} <Info id="craft.cutoff" />
        </p>
        <h2 className="mt-1 font-forge text-4xl font-bold tracking-[0.12em] sm:text-5xl">Cutoff</h2>
        <div className="mt-4 space-y-1 text-sm text-amber/90">
          {SCRIPT.slice(0, step).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        <ul className="mt-4 space-y-1.5 text-xs">
          {paidLines.slice(0, Math.max(0, step - SCRIPT.length)).map((l) => {
            const paid = l.key > 0 || l.h2o > 0 || l.gold > 0
            return (
              <motion.li key={l.lane} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5">
                <span className="min-w-0 truncate text-amber-dim">
                  {l.label}
                  {l.share != null && l.share > 0 ? ` · your share ${(l.share * 100).toFixed(0)}%` : ''}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="text-amber-dim">{l.rank ? `#${l.rank.toLocaleString('en-US')}` : '—'}</span>
                  {l.value != null && <span className="ml-2 text-amber-dim">{fmtPct(l.value)}</span>}
                  <span className={`ml-3 font-bold ${paid ? 'text-data' : 'text-amber-faint'}`}>
                    {l.key > 0 ? `+${fmtKeys(l.key, 2)}` : l.h2o > 0 ? `+${fmtAmount(l.h2o, 2)} H2O · +${fmtAmount(l.gold, 2)} gold` : 'no reward'}
                  </span>
                </span>
              </motion.li>
            )
          })}
        </ul>

        {step > SCRIPT.length + paidLines.length && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-1 text-xs">
            {record.rentKey > 0 && (
              <p className="flex items-center gap-1.5 text-amber-dim">
                Token account rent · −{fmtKeys(record.rentKey, 2)} from your first KEYS reward <Info id="craft.cutoff" />
              </p>
            )}
            {record.keeper === 'protected' && (
              <p className="flex items-center gap-1.5 text-data">
                Satoshi’s Keyboard shield · −{fmtKeys(record.protectionKey ?? 0, 2)} · safe until the next cutoff <Info id="legend.shield" />
              </p>
            )}
            {record.keeper === 'vulnerable' && (
              <p className="flex items-center gap-1.5 text-ember">
                No Craft reward: Satoshi’s Keyboard has no shield until the next cutoff <Info id="legend.shield" />
              </p>
            )}
            <p className="font-forge text-2xl font-bold text-amber">{record.summary}</p>
            {(record.totalKey > 0 || record.h2o > 0) && (
              <p className="flex flex-wrap items-center gap-1.5 text-data">
                Landed in your wallet in {(record.confirmMs / 1000).toFixed(1)} s · tx {shortAddress(record.txSignature)}
                {record.gold > 0 ? ' · gold credited in the game' : ''} <Info id="craft.cutoff" />
              </p>
            )}
          </motion.div>
        )}

        {step > SCRIPT.length + paidLines.length + 1 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5">
            <p className="flex items-center gap-1.5 text-xs text-amber-dim">
              Winners’ signed trade records are now open to everyone. <Info id="boards.records" />
            </p>
            <button type="button" onPointerDown={() => useGame.getState().dismissCutoffShow()} className="pressable mt-4 rounded-md bg-amber px-5 py-2.5 font-bold text-ink">
              Continue
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>,
    document.body,
  )
}
