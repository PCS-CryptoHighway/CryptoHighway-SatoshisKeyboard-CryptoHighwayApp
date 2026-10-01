import { useState } from 'react'
import { Info } from '../../components/info/Info'
import { clock } from '../../core/clock'
import { fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { fmtLeverage } from '@ch/sk-core/rules/keyboard'
import { sessionSecret, verifyTrade, type SignedTrade } from '@ch/sk-core/rules/trade-log'
import { useGame } from '../../store/store'

// Every close reason has its label at `terminal:history.reason.<reason>`.
const reasonKey = (reason: SignedTrade['reason']) => `history.reason.${reason}`

export function TradeHistory() {
  const { t } = useTranslation('terminal')
  const history = useGame((s) => s.history)
  const [checks, setChecks] = useState<Record<string, boolean>>({})

  const now = new Date(clock.now())
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  const monthCosts = history.filter((t) => t.closedAt >= monthStart).reduce((n, t) => n + t.costs.total, 0)

  const verify = (t: SignedTrade) => {
    const s = useGame.getState()
    const secrets = [sessionSecret(s.worldSeed, s.wallet?.address ?? 'guest'), sessionSecret(s.worldSeed, 'guest')]
    const ok = secrets.some((secret) => verifyTrade(t, secret))
    setChecks((c) => ({ ...c, [t.id]: ok }))
    play(ok ? 'tick' : 'hiss', { gain: 0.4 })
  }

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('history.title')}</span>
        <Info id="terminal.history" />
      </h2>
      <p className="mb-2 text-[11px]">
        {t('history.monthPaid.before')} <b className="text-amber">{fmtUsd(monthCosts)}</b> {t('history.monthPaid.after')} <Info id="terminal.costs" className="ml-1 align-middle" />
      </p>
      {history.length === 0 ? (
        <p className="text-xs text-amber-dim">{t('history.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[11px] tabular-nums">
            <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
              <tr>
                <th className="py-1 font-normal">{t('history.col.trade')}</th>
                <th className="py-1 font-normal">{t('history.col.entryExit')}</th>
                <th className="py-1 text-right font-normal">{t('history.col.pnl')}</th>
                <th className="py-1 text-right font-normal">{t('history.col.costs')}</th>
                <th className="py-1 font-normal">{t('history.col.signature')}</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(0, 12).map((trade) => (
                <tr key={trade.id} className="border-t border-line">
                  <td className="py-1.5">
                    <span className={trade.side === 'long' ? 'text-data' : 'text-ember'}>{trade.side.toUpperCase()}</span> {trade.marketId} {fmtLeverage(trade.leverage)}{' '}
                    <span className="rounded-sm border border-line px-1 text-[9px] tracking-wider text-amber-dim">{t(`mode.${trade.mode ?? 'fun'}`)}</span>
                    <div className="text-[10px] text-amber-dim">{t(reasonKey(trade.reason))}</div>
                  </td>
                  <td className="py-1.5">
                    ${fmtPrice(trade.entryPrice)} → ${fmtPrice(trade.exitPrice)}
                  </td>
                  <td className={`py-1.5 text-right ${trade.pnlNet < 0 ? 'text-ember' : 'text-data'}`}>
                    {fmtSignedUsd(trade.pnlNet)}
                    <div className="text-[10px]">{fmtPct(trade.pnlPct)}</div>
                  </td>
                  <td className="py-1.5 text-right">{trade.waived ? t('history.gifted') : fmtUsd(trade.costs.total)}</td>
                  <td className="py-1.5">
                    <span className="text-amber-dim">{trade.signature.slice(0, 10)}…</span>{' '}
                    <button type="button" onPointerDown={() => verify(trade)} className="rounded-sm border border-line px-1.5 text-[10px] text-amber hover:border-amber-dim">
                      {checks[trade.id] === undefined ? t('history.verify') : checks[trade.id] ? t('history.valid') : t('history.invalid')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
