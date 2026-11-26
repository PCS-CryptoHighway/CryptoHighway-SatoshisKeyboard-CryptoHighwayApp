import { Info } from '../../components/info/Info'
import { clock } from '../../core/clock'
import { fmtPct, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { fmtLeverage } from '@ch/sk-core/rules/keyboard'
import { useSession } from '../../api/session'
import { isUnreadable, type ServerTrade } from '../../api/terminal'
import type { Verdict } from '../../core/imza'
import { useGame } from '../../store/store'
import { TERMINAL_SOURCE, useServerTerminal, verifyServerRecord } from '../../store/sunucu/terminal'
import { serverRefusal } from './OrderPanel'
import { closeReasonKey } from '../serverLabels'
import { currentLang } from '../../i18n/lang'
import { printedTone } from '../../theme/yon'

// Every close reason has its label: the Server's `terminal:sebep.*`, Strike's own timer line (serverLabels.ts).

// The browser's own engine keeps its trades in this browser. They carry an HMAC made with a secret the browser
// derives itself, which proves nothing to anyone: they are shown as this browser's records, never as signed.
function LocalTradeHistory() {
  const { t } = useTranslation('terminalScreen')
  const history = useGame((s) => s.history)

  const now = new Date(clock.now())
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  const monthCosts = history.filter((t) => t.closedAt >= monthStart).reduce((n, t) => n + t.costs.total, 0)

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('history.title.local')}</span>
        <Info id="terminal.history" />
      </h2>
      <p className="mb-2 text-[11px]">
        {t('history.monthPaid.before')} <b className="text-amber">{fmtUsd(monthCosts, currentLang())}</b> {t('history.monthPaid.after')} <Info id="terminal.costs" className="ml-1 align-middle" />
      </p>
      {history.length === 0 ? (
        <p className="text-xs text-amber-dim">{t('history.empty.local')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[11px] tabular-nums">
            <thead className="text-[10px] tracking-[0.15em] text-amber-dim">
              <tr>
                <th className="py-1 font-normal">{t('history.col.trade')}</th>
                <th className="py-1 font-normal">{t('history.col.entryExit')}</th>
                <th className="py-1 text-right font-normal">{t('history.col.pnl')}</th>
                <th className="py-1 text-right font-normal">{t('history.col.costs')}</th>
                <th className="py-1 font-normal">{t('history.col.record')}</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(0, 12).map((trade) => (
                <tr key={trade.id} className="border-t border-line">
                  <td className="py-1.5">
                    <span className={trade.side === 'long' ? 'text-data' : 'text-ember'}>{trade.side.toUpperCase()}</span> {trade.marketId} {fmtLeverage(trade.leverage, currentLang())}{' '}
                    <span className="rounded-sm border border-line px-1 text-[9px] tracking-wider text-amber-dim">{t(`mode.${trade.mode ?? 'fun'}`)}</span>
                    <div className="text-[10px] text-amber-dim">{t(closeReasonKey(trade.reason))}</div>
                  </td>
                  <td className="py-1.5">
                    ${fmtPrice(trade.entryPrice, currentLang())} → ${fmtPrice(trade.exitPrice, currentLang())}
                  </td>
                  <td className={`py-1.5 text-right ${printedTone(fmtSignedUsd(trade.pnlNet, currentLang()))}`}>
                    {fmtSignedUsd(trade.pnlNet, currentLang())}
                    <div className={`text-[10px] ${printedTone(fmtPct(trade.pnlPct, currentLang()))}`}>{fmtPct(trade.pnlPct, currentLang())}</div>
                  </td>
                  <td className="py-1.5 text-right">{trade.waived ? t('history.gifted') : fmtUsd(trade.costs.total, currentLang())}</td>
                  <td className="py-1.5 text-[10px] text-amber-dim">{t('history.local')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const VERDICT_KEY: Record<Verdict | 'checking', string> = {
  valid: 'history.valid',
  invalid: 'terminal:kayit.gecersiz',
  unsigned: 'history.unsigned',
  'unknown-key': 'history.unknownKey',
  unsupported: 'history.unsupported',
  checking: 'history.checking',
}

function SignatureCell({ trade }: { trade: ServerTrade }) {
  const { t } = useTranslation('terminalScreen')
  const verdict = useServerTerminal((s) => s.verdicts[trade.id])
  // Closed while the server had no signing key (K4): nothing to check, and it is not called signed.
  if (trade.signature == null) return <span className="text-[10px] text-amber-dim">{t('history.unsigned')}</span>
  const check = async () => {
    const v = await verifyServerRecord(trade)
    play(v === 'valid' ? 'tick' : 'hiss', { gain: 0.4 })
  }
  return (
    <>
      <span className="text-amber-dim" title={t('history.signedBy', { key: trade.signatureKeyId })}>
        {trade.signature.slice(0, 10)}…
      </span>{' '}
      <button
        type="button"
        disabled={verdict === 'checking'}
        onPointerDown={() => void check()}
        className={`rounded-sm border px-1.5 text-[10px] hover:border-amber-dim ${verdict === 'valid' ? 'border-data-dim text-data' : verdict === 'invalid' ? 'border-ember/60 text-ember' : 'border-line text-amber'}`}
      >
        {verdict === undefined ? t('terminal:kayit.dogrula') : t(VERDICT_KEY[verdict], { key: trade.signatureKeyId })}
      </button>
    </>
  )
}

const entryExit = (t: ServerTrade) => `$${fmtPrice(t.entryPrice, currentLang())} → $${fmtPrice(t.exitPrice, currentLang())}`

// The record the game server keeps and signs (Ed25519): each "Verify" checks the signature here, in this browser,
// against the server's public key (core/imza.ts).
function ServerTradeHistory() {
  const { t } = useTranslation('terminalScreen')
  const uid = useSession((s) => s.uid)
  const trades = useServerTerminal((s) => s.trades)
  const page = trades?.data

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:kayit.baslik')}</span>
        <Info id="terminal.history" />
      </h2>
      {page && (
        <p className="mb-2 text-[11px]">
          {t('history.monthPaid.before')} <b className="text-amber">{fmtUsd(page.monthCostsUsd, currentLang())}</b> {t('history.monthPaid.after')} <Info id="terminal.costs" className="ml-1 align-middle" />
        </p>
      )}
      {!uid ? (
        <p className="text-xs text-amber-dim">{t('server.notAsked')}</p>
      ) : trades === undefined ? (
        <p className="text-xs text-amber-dim">{t('server.asking')}</p>
      ) : !page ? (
        <p className="text-xs text-amber-dim">{serverRefusal(trades.failure!, { market: '' })}</p>
      ) : page.items.length === 0 ? (
        <p className="text-xs text-amber-dim">{t('terminal:kayit.bos')}</p>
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
              {page.rows.slice(0, 12).map((trade, i) =>
                isUnreadable(trade) ? (
                  // A card this build cannot read keeps its place: nothing filled in, nothing checked (X408).
                  <tr key={trade.id ?? `unreadable-${i}`} className="border-t border-line text-amber-dim" data-unreadable="">
                    <td className="py-1.5">—</td>
                    <td className="py-1.5">—</td>
                    <td className="py-1.5 text-right">—</td>
                    <td className="py-1.5 text-right">—</td>
                    <td className="py-1.5">—</td>
                  </tr>
                ) : (
                  <tr key={trade.id} className="border-t border-line">
                    <td className="py-1.5">
                      <span className={trade.side === 'long' ? 'text-data' : 'text-ember'}>{trade.side.toUpperCase()}</span> {trade.marketId} {fmtLeverage(trade.leverage, currentLang())}{' '}
                      <span className="rounded-sm border border-line px-1 text-[9px] tracking-wider text-amber-dim">{t(`mode.${trade.mode}`)}</span>
                      {trade.source === 'first-strike' && <span className="ml-1 rounded-sm border border-amber-dim px-1 text-[9px] tracking-wider text-amber">{t('history.source.first-strike')}</span>}
                      <div className="text-[10px] text-amber-dim">{t(closeReasonKey(trade.reason))}</div>
                    </td>
                    <td className="py-1.5">{entryExit(trade)}</td>
                    <td className={`py-1.5 text-right ${printedTone(fmtSignedUsd(trade.pnlNetUsd, currentLang()))}`}>
                      {fmtSignedUsd(trade.pnlNetUsd, currentLang())}
                      <div className={`text-[10px] ${printedTone(fmtPct(trade.pnlPct, currentLang()))}`}>{fmtPct(trade.pnlPct, currentLang())}</div>
                    </td>
                    {/* A gift paid these costs (First Strike); they were real and are shown (no fee forgiveness, KARAR 3 + 10). */}
                    <td className="py-1.5 text-right">
                      {fmtUsd(trade.costs.total, currentLang())}
                      {trade.costsGifted && <div className="text-[10px] text-amber-dim">{t('history.giftedBy')}</div>}
                    </td>
                    <td className="py-1.5">
                      <SignatureCell trade={trade} />
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function TradeHistory() {
  return TERMINAL_SOURCE === 'server' ? <ServerTradeHistory /> : <LocalTradeHistory />
}
