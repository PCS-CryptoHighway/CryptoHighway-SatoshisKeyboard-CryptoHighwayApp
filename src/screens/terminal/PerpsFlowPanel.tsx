import { AnimatePresence, motion } from 'motion/react'
import { Info } from '../../components/info/Info'
import { StatusBadge } from '../../components/layout/StatusBadge'
import { fmtPrice, fmtUsdShort } from '@ch/sk-core/core/format'
import { currentLang } from '../../i18n/lang'
import { useClockNow } from '../../core/useTicker'
import { useTranslation } from '../../i18n'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { PERPS_FLOW, flowTotals } from '@ch/sk-core/rules/perps-flow'
import { usePerpsFeed } from '../../store/perpsFlow'
import { useGame } from '../../store/store'
import { fmtAgoT } from '../../i18n/ago'

// Big positions and liquidations on Jupiter Perps, beside the chart. Loud in Fun, quiet in Ranked.
// The game server does not carry this flow, so the panel is OFFLINE: the generated book is not started.
export function PerpsFlowPanel() {
  const { t } = useTranslation('terminalScreen')
  const events = usePerpsFeed((s) => s.events)
  const flashId = usePerpsFeed((s) => s.flashId)
  const craft = useGame((s) => s.terminalMode === 'ranked')
  const now = useClockNow(1_000)
  const totals = flowTotals(events, now, 10 * 60_000)

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-1 flex items-center justify-between gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('flow.title')}</span>
        <span className="flex items-center gap-1.5">
          <StatusBadge status="offline" />
          <Info id="perps.flow" />
        </span>
      </h2>
      {events.length > 0 && (
        <p className="mb-2 text-[10px] tabular-nums text-amber-dim">
          {t('flow.liquidated')} <span className="text-data">{t('flow.longs', { value: fmtUsdShort(totals.longsUsd, currentLang()) })}</span> · <span className="text-ember">{t('flow.shorts', { value: fmtUsdShort(totals.shortsUsd, currentLang()) })}</span>
        </p>
      )}
      {events.length === 0 ? (
        <p className="text-[11px] text-amber-dim">{t('flow.offline')}</p>
      ) : (
        <ul className="max-h-64 space-y-px overflow-y-auto text-[11px] tabular-nums">
          <AnimatePresence initial={false}>
            {events.slice(0, 14).map((e) => {
              const p = e.position
              const liquidation = e.kind === 'liquidation'
              const big = p.sizeUsd >= PERPS_FLOW.bigUsd
              return (
                <motion.li
                  key={e.id}
                  layout={!craft}
                  initial={craft ? false : { opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  title={t('flow.rowTitle', { owner: shortAddress(p.owner), entry: fmtPrice(p.entry, currentLang()), liq: fmtPrice(p.liq, currentLang()) })}
                  className={`flex items-center gap-1.5 rounded-sm px-1.5 py-1 ${liquidation ? 'bg-ember/10' : ''} ${liquidation && big && !craft && e.id === flashId ? 'animate-shake' : ''}`}
                >
                  <span className={`w-8 shrink-0 text-[9px] font-bold tracking-[0.1em] ${liquidation ? 'text-ember' : 'text-amber-dim'}`}>{liquidation ? t('flow.liq') : t('flow.open')}</span>
                  <span className="w-8 shrink-0 font-bold">{p.market}</span>
                  <span className={`w-14 shrink-0 ${p.side === 'long' ? 'text-data' : 'text-ember'}`}>
                    {p.side === 'long' ? '↑' : '↓'} {p.leverage}x
                  </span>
                  <span className={`min-w-0 flex-1 text-right ${big ? 'font-bold text-amber' : ''}`}>{fmtUsdShort(p.sizeUsd, currentLang())}</span>
                  <span className="hidden w-[74px] shrink-0 text-right text-[10px] text-amber-faint sm:inline lg:hidden">{shortAddress(p.owner)}</span>
                  <span className="w-8 shrink-0 text-right text-[10px] text-amber-faint">{fmtAgoT(now - e.at)}</span>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}
