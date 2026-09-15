import { useState } from 'react'
import { Info } from '../../components/info/Info'
import { clock } from '../../core/clock'
import { fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '../../core/format'
import { play } from '../../fx/audio'
import { fmtLeverage } from '../../sim/keyboard'
import { sessionSecret, verifyTrade, type SignedTrade } from '../../sim/trade-log'
import { useGame } from '../../store/store'

const REASON: Record<SignedTrade['reason'], string> = {
  manual: 'closed',
  liquidation: 'liquidated',
  'stop-loss': 'stop-loss',
  'take-profit': 'take-profit',
  'trailing-stop': 'trailing stop',
  'strike-timer': 'First Strike',
  'trial-ended': 'trial ended',
}

export function TradeHistory() {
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
        <span>SIGNED TRADE RECORD</span>
        <Info id="terminal.history" />
      </h2>
      <p className="mb-2 text-[11px]">
        This month you paid <b className="text-amber">{fmtUsd(monthCosts)}</b> in costs. <Info id="terminal.costs" className="ml-1 align-middle" />
      </p>
      {history.length === 0 ? (
        <p className="text-xs text-amber-dim">Closed trades appear here, each signed with its price and timestamp.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[11px] tabular-nums">
            <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
              <tr>
                <th className="py-1 font-normal">TRADE</th>
                <th className="py-1 font-normal">ENTRY → EXIT</th>
                <th className="py-1 text-right font-normal">PNL</th>
                <th className="py-1 text-right font-normal">COSTS</th>
                <th className="py-1 font-normal">SIGNATURE</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(0, 12).map((t) => (
                <tr key={t.id} className="border-t border-line">
                  <td className="py-1.5">
                    <span className={t.side === 'long' ? 'text-data' : 'text-ember'}>{t.side.toUpperCase()}</span> {t.marketId} {fmtLeverage(t.leverage)}{' '}
                    <span className="rounded-sm border border-line px-1 text-[9px] tracking-wider text-amber-dim">{(t.mode ?? 'play').toUpperCase()}</span>
                    <div className="text-[10px] text-amber-dim">{REASON[t.reason]}</div>
                  </td>
                  <td className="py-1.5">
                    ${fmtPrice(t.entryPrice)} → ${fmtPrice(t.exitPrice)}
                  </td>
                  <td className={`py-1.5 text-right ${t.pnlNet < 0 ? 'text-ember' : 'text-data'}`}>
                    {fmtSignedUsd(t.pnlNet)}
                    <div className="text-[10px]">{fmtPct(t.pnlPct)}</div>
                  </td>
                  <td className="py-1.5 text-right">{t.waived ? 'gifted' : fmtUsd(t.costs.total)}</td>
                  <td className="py-1.5">
                    <span className="text-amber-dim">{t.signature.slice(0, 10)}…</span>{' '}
                    <button type="button" onPointerDown={() => verify(t)} className="rounded-sm border border-line px-1.5 text-[10px] text-amber hover:border-amber-dim">
                      {checks[t.id] === undefined ? 'Verify' : checks[t.id] ? 'Valid ✓' : 'Invalid'}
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
