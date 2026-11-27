import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Info } from '../../components/info/Info'
import { StatusBadge } from '../../components/layout/StatusBadge'
import { fmtUsdShort, type MoneyLang } from '@ch/sk-core/core/format'
import { currentLang } from '../../i18n/lang'
import { useClockNow } from '../../core/useTicker'
import { useTranslation } from '../../i18n'
import type { FlowBand } from '../../api/sk'
import { flowBadge, flowView, startFlowWatch, useServerFlow, useServerFlowTotals } from '../../store/perpsFlow'
import { useGame } from '../../store/store'
import { fmtAgoT } from '../../i18n/ago'
import { ServerLine } from '../forge/ServerLine'

// Big positions and liquidations among this game's players, beside the chart (GET /sk/flow, DERSLER KARAR 135 a).
// Each row is anonymous and its size is a band, as the server sends it. Loud in Fun, quiet in Ranked.
const band = (b: FlowBand, lang: MoneyLang) => (b.maxUsd == null ? `${fmtUsdShort(b.minUsd, lang)}+` : `${fmtUsdShort(b.minUsd, lang)}–${fmtUsdShort(b.maxUsd, lang)}`)

export function PerpsFlowPanel() {
  const { t } = useTranslation('terminalScreen')
  useEffect(() => startFlowWatch(), [])
  const answer = useServerFlow((s) => s.answer)
  const totals = useServerFlowTotals((s) => s.answer)
  const flashId = useServerFlow((s) => s.flashId)
  const craft = useGame((s) => s.terminalMode === 'ranked')
  const now = useClockNow(1_000)
  const view = flowView(answer)
  const lang = currentLang()

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-1 flex items-center justify-between gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:akis.baslik')}</span>
        <span className="flex items-center gap-1.5">
          <StatusBadge status={flowBadge(answer)} />
          <Info id="perps.flow" />
        </span>
      </h2>
      {view.state === 'asking' && <p className="text-[11px] text-amber-dim">{t('terminal:akis.bekliyor')}</p>}
      {view.state === 'failed' && <ServerLine failure={view.failure} className="border-0 bg-transparent p-0 text-[11px]" />}
      {(view.state === 'empty' || view.state === 'flow') && (
        <p className="mb-2 text-[10px] tabular-nums text-amber-dim" data-flow-state={view.state}>
          {t('terminal:akis.likidasyon', { p1: fmtUsdShort(view.flow.liq10m.longs, lang), p2: fmtUsdShort(view.flow.liq10m.shorts, lang) })}
        </p>
      )}
      {totals?.ok && (
        <p className="mb-2 text-[10px] tabular-nums text-amber-dim" data-flow-totals>
          <span className="font-bold tracking-[0.1em]">{t('flow.open')}</span> · {t('flow.longs', { value: totals.data.open.longs })} · {t('flow.shorts', { value: totals.data.open.shorts })}
        </p>
      )}
      {view.state === 'empty' && <p className="text-[11px] text-amber-dim">{t('terminal:akis.bos')}</p>}
      {view.state === 'flow' && (
        <ul className="max-h-64 space-y-px overflow-y-auto text-[11px] tabular-nums">
          <AnimatePresence initial={false}>
            {view.flow.items.slice(0, 14).map((e) => {
              const liquidation = e.kind === 'liquidation'
              return (
                <motion.li
                  key={e.id}
                  layout={!craft}
                  initial={craft ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`flex items-center gap-1 rounded-sm px-1.5 py-1 ${liquidation ? 'bg-ember/10' : ''} ${liquidation && !craft && e.id === flashId ? 'animate-shake' : ''}`}
                >
                  <span className={`w-7 shrink-0 text-[9px] font-bold tracking-[0.1em] ${liquidation ? 'text-ember' : 'text-amber-dim'}`}>{liquidation ? t('flow.liq') : t('flow.open')}</span>
                  <span className="w-8 shrink-0 font-bold">{e.marketId}</span>
                  <span className={`w-16 shrink-0 whitespace-nowrap ${e.side === 'long' ? 'text-data' : 'text-ember'}`}>
                    {t(e.side === 'long' ? 'side.long' : 'side.short')} {e.leverage}x
                  </span>
                  <span className="min-w-0 flex-1 whitespace-nowrap text-right text-[10px] font-bold text-amber">{band(e.band, lang)}</span>
                  <span className="w-9 shrink-0 whitespace-nowrap text-right text-[10px] text-amber-faint">{fmtAgoT(now - Date.parse(e.at))}</span>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}
