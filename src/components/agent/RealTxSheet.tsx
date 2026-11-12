import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { renderMsg } from '../../i18n/msg'
import { fmtAmount, fmtPercent, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { AGENT_SAYS, describeTx, quoteRealTx, type RealToken } from '@ch/sk-core/rules/agent'
import { agentSay } from '../../store/agentRuntime'
import { useQuote, useWatchSymbols } from '../../store/prices'
import { useRealTx } from '../../store/realTx'
import { Info } from '../info/Info'
import { currentLang } from '../../i18n/lang'

const HOLD_MS = 1_200
const SYMBOLS = ['SOLUSDT', 'JUPUSDT', 'SIM:H2OUSD', 'SIM:KEYSUSD']
const WALLET_LINES = ['realTx.wallet.received', 'realTx.wallet.simulating', 'realTx.wallet.signed'] as const

type Step = 'review' | 'wallet' | 'done'

function Row({ label, value, note, strong = false }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-amber-dim">{label}</dt>
      <dd className={`text-right ${strong ? 'font-bold text-amber' : ''}`}>
        {value}
        {note && <span className="block text-[10px] text-amber-faint">{note}</span>}
      </dd>
    </div>
  )
}

// Every real transaction gets its own red screen, apart from game orders. The AI prepared it unsigned; only the wallet signs.
export function RealTxSheet() {
  const { t } = useTranslation('agent')
  const tx = useRealTx((s) => s.tx)
  const openedAt = useRealTx((s) => s.openedAt)
  const [step, setStep] = useState<Step>('review')
  const [hold, setHold] = useState(0)
  const [lines, setLines] = useState(0)
  const holdStart = useRef<number | null>(null)
  const frame = useRef<number | null>(null)
  const timeout = useRef<number | null>(null)
  useWatchSymbols(tx ? SYMBOLS : [])
  const sol = useQuote('SOLUSDT')
  const jup = useQuote('JUPUSDT')
  const h2o = useQuote('SIM:H2OUSD')
  const keys = useQuote('SIM:KEYSUSD')

  useEffect(() => {
    if (!tx) return
    setStep('review')
    setHold(0)
    setLines(0)
    play('clang', { gain: 0.3, rate: 0.6 })
  }, [openedAt])

  useEffect(() => {
    if (step !== 'wallet') return
    if (lines >= WALLET_LINES.length) {
      const t = window.setTimeout(() => {
        setStep('done')
        play('chime', { gain: 0.4 })
        agentSay(AGENT_SAYS.realTxDemo(), { kind: 'tx' })
      }, 500)
      return () => window.clearTimeout(t)
    }
    const t = window.setTimeout(() => {
      setLines((n) => n + 1)
      play('tick', { gain: 0.25 })
    }, 520)
    return () => window.clearTimeout(t)
  }, [step, lines])

  const usd: Record<RealToken, number> = { SOL: sol?.price ?? 0, USDC: 1, H2O: h2o?.price ?? 0, KEYS: keys?.price ?? 0, JUP: jup?.price ?? 0 }
  const quote = tx ? quoteRealTx(tx, usd) : null

  const clearHold = () => {
    if (frame.current != null) cancelAnimationFrame(frame.current)
    if (timeout.current != null) window.clearTimeout(timeout.current)
    frame.current = null
    timeout.current = null
    holdStart.current = null
  }

  const signed = () => {
    clearHold()
    setHold(1)
    setStep('wallet')
    play('stamp', { gain: 0.6 })
  }

  const startHold = () => {
    if (!quote || step !== 'review' || holdStart.current != null) return
    holdStart.current = performance.now()
    play('tick', { gain: 0.3 })
    const run = () => {
      if (holdStart.current == null) return
      const progress = Math.min(1, (performance.now() - holdStart.current) / HOLD_MS)
      setHold(progress)
      if (progress >= 1) signed()
      else frame.current = requestAnimationFrame(run)
    }
    frame.current = requestAnimationFrame(run)
    // Frames can pause in a hidden tab; the timer still finishes the hold.
    timeout.current = window.setTimeout(() => {
      if (holdStart.current != null) signed()
    }, HOLD_MS + 40)
  }

  const stopHold = () => {
    if (holdStart.current == null) return
    clearHold()
    setHold(0)
  }

  const dismiss = () => {
    clearHold()
    if (tx && step !== 'done') agentSay(AGENT_SAYS.realTxCancelled(), { kind: 'tx' })
    useRealTx.getState().close()
  }

  return (
    <Dialog.Root
      open={tx != null}
      onOpenChange={(open) => {
        if (!open) dismiss()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[57] bg-black/75" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[58] w-[min(440px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-md border-2 border-ember bg-ink font-mono text-xs text-amber shadow-[0_0_60px_rgba(255,90,31,0.25)]">
          <div className="bg-ember px-3 py-1.5 text-[10px] font-bold tracking-[0.25em] text-ink">{t('realTx.banner')}</div>
          {tx && (
            <div className="p-4">
              <Dialog.Title className="flex items-center gap-2 text-base font-bold">
                {t('realTx.title')} <Info id="agent.realtx" />
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[11px] text-amber-dim">
                {t('realTx.description', { tx: renderMsg(t, describeTx(tx)) })}
              </Dialog.Description>

              {quote ? (
                <dl className="mt-3 space-y-1 rounded-sm border border-line p-2 tabular-nums">
                  <Row label={t('realTx.row.pay')} value={`${fmtAmount(quote.payAmount, currentLang(), 6)} ${quote.payToken}`} note={`≈ ${fmtUsd(quote.usdValue, currentLang())}`} />
                  <Row label={t('realTx.row.receive')} value={`${fmtAmount(quote.getAmount, currentLang(), 4)} ${quote.getToken}`} strong />
                  <Row label={t('realTx.row.minimum')} value={`${fmtAmount(quote.minReceived, currentLang(), 4)} ${quote.getToken}`} />
                  <Row label={t('realTx.row.route')} value={quote.route.join(' → ')} />
                  <Row label={t('realTx.row.impact')} value={quote.priceImpactPct < 0.001 ? `<${fmtPercent(0.001, currentLang(), { min: 3, max: 3 })}` : fmtPercent(quote.priceImpactPct, currentLang(), { min: 3, max: 3 })} />
                  <Row label={t('realTx.row.fee')} value={`${quote.networkFeeSol} SOL`} />
                </dl>
              ) : (
                <p className="mt-3 text-amber-dim">{t('realTx.loading')}</p>
              )}
              <p className="mt-1.5 text-[10px] tabular-nums text-amber-faint">
                SOL {sol ? `$${fmtPrice(sol.price, currentLang())} ${sol.status === 'live' ? t('terminalScreen:feed.live') : sol.status === 'lastTrade' ? t('terminalScreen:feed.lastTrade') : t('terminalScreen:feed.offline')}` : '…'} · JUP {jup ? `$${fmtPrice(jup.price, currentLang())}` : t('terminalScreen:feed.offline')} · H2O {h2o ? `$${fmtPrice(h2o.price, currentLang())}` : t('terminalScreen:feed.offline')} · KEYS {keys ? `$${fmtPrice(keys.price, currentLang())}` : t('terminalScreen:feed.offline')}
              </p>

              <p className="mt-3 rounded-sm border border-ember/70 bg-ember/10 px-2 py-1.5 text-[11px] text-ember">{t('realTx.warning')}</p>

              {step === 'review' ? (
                <div className="mt-3 flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={!quote}
                    onPointerDown={startHold}
                    onPointerUp={stopHold}
                    onPointerLeave={stopHold}
                    onPointerCancel={stopHold}
                    onKeyDown={(e) => {
                      if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
                        e.preventDefault()
                        startHold()
                      }
                    }}
                    onKeyUp={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') stopHold()
                    }}
                    className="relative overflow-hidden rounded-md border-2 border-ember py-2.5 text-[11px] font-bold tracking-[0.2em] text-ember disabled:opacity-40"
                  >
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-ember/30" style={{ width: `${hold * 100}%` }} />
                    <span className="relative">{hold > 0 ? t('realTx.holding') : t('realTx.hold')}</span>
                  </button>
                  <button type="button" onPointerDown={dismiss} className="py-1 text-[11px] text-amber-dim hover:text-amber">
                    {t('realTx.cancel')}
                  </button>
                </div>
              ) : (
                <div className="mt-3 rounded-lg border border-line bg-panel p-2 text-[11px]">
                  {WALLET_LINES.slice(0, lines).map((line) => (
                    <p key={line} className="text-data">
                      {t(line)}
                    </p>
                  ))}
                  {step === 'wallet' && <p className="animate-blink text-amber">▌</p>}
                  {step === 'done' && (
                    <>
                      <p className="mt-2 text-amber">{t('realTx.nothingSent')}</p>
                      <button type="button" onPointerDown={dismiss} className="mt-2 w-full rounded-sm border border-amber py-1.5 font-bold tracking-[0.15em] text-amber">
                        {t('realTx.close')}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
