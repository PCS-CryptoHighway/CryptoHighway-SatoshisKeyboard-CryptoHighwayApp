import { motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { decimalInputChars, fmtPct, toInputText, fmtPrice, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { emit } from '../../fx/particles'
import { t as tGlobal, useTranslation } from '../../i18n'
import { displayName, fmtLeverage } from '@ch/sk-core/rules/keyboard'
import { markPosition, trailStopPrice, type Position } from '@ch/sk-core/rules/perps'
import { PNL_FADED_OPACITY, pnlAge } from './pnlAge'
import { useSession } from '../../api/session'
import type { ServerPosition, ServerTrade, TriggerPatch } from '../../api/terminal'
import { play } from '../../fx/audio'
import { closeWithFeedback } from '../../store/engine'
import { getQuote, useQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { TERMINAL_SOURCE, closeServerPosition, onServerClose, positionFromServer, updateServerTriggers, useServerTerminal } from '../../store/sunucu/terminal'
import { optionalNumber, serverRefusal, trailProblem, triggerProblem } from './OrderPanel'
import { useTerminal } from './terminalStore'
import { closeReasonKey } from '../serverLabels'
import { currentLang } from '../../i18n/lang'
import { printedTone } from '../../theme/yon'

// X165 web (KARAR 153 K3 · iOS SKPnlYasiKatmani): the PnL and its % fade when the price they were marked with is older than
// 5 s, and «last seen · N s» says how old; a fresh price or no price → as before. The wall clock reads the tick's own clock.
function PnlValue({ m, asOf }: { m: ReturnType<typeof markPosition> | null; asOf: number | undefined }) {
  const { t } = useTranslation('terminalScreen')
  const age = m ? pnlAge(asOf, Date.now()) : ({ kind: 'none' } as const)
  const faded = age.kind === 'faded'
  // X381: the colour reads the printed text (a PnL that prints «+$0.00» is neutral; «—» too).
  const pnlText = m ? fmtSignedUsd(m.pnlNet, currentLang()) : '—'
  return (
    <>
      <div style={faded ? { opacity: PNL_FADED_OPACITY } : undefined} data-pnl-faded={faded ? 'on' : undefined}>
        <div className={`text-xl font-bold tabular-nums ${printedTone(pnlText)}`}>{pnlText}</div>
        <div className="flex items-center justify-end gap-1.5 text-[11px] tabular-nums">
          {m ? fmtPct(m.pnlPct, currentLang()) : ''} <Info id="terminal.position" />
        </div>
      </div>
      {faded && (
        <div className="text-[10px] tabular-nums text-amber-dim" data-pnl-age>
          {t('terminal:sonGorulenKisa', { p1: age.seconds })}
        </div>
      )}
    </>
  )
}

function PositionCard({ pos }: { pos: Position }) {
  const { t } = useTranslation('terminalScreen')
  const market = MARKET_BY_ID[pos.marketId]
  const live = useQuote(market.symbol)
  const now = useClockNow(250)
  const keyboard = useGame((s) => s.keyboards.find((k) => k.id === pos.keyboardId))
  const armedAt = useTerminal((s) => s.armedClose)
  const [tp, setTp] = useState(pos.tp != null ? toInputText(pos.tp, currentLang()) : '')
  const [sl, setSl] = useState(pos.sl != null ? toInputText(pos.sl, currentLang()) : '')
  const [trail, setTrail] = useState(pos.trailPct != null ? toInputText(pos.trailPct, currentLang()) : '')

  const m = live ? markPosition(pos, live.price, now) : null
  const armed = now - armedAt < 8_000 && armedAt > 0

  const close = (target: HTMLElement) => {
    const q = getQuote(market.symbol)
    if (!q) return
    const r = target.getBoundingClientRect()
    emit('spark', r.left + r.width / 2, r.top + r.height / 2, 30, 1.1)
    closeWithFeedback(pos, q.price, clock.now(), 'manual')
  }

  const applyTriggers = () => {
    const q = getQuote(market.symbol)
    if (!q) return
    const next = { tp: optionalNumber(tp), sl: optionalNumber(sl), trailPct: optionalNumber(trail) }
    const problem = triggerProblem(pos.side, q.price, next.tp, next.sl)
    if (problem) {
      pushToast({ tone: 'risk', title: problem })
      return
    }
    useGame.getState().patchPosition(pos.id, { ...next, trailAnchor: next.trailPct != null && pos.trailPct == null ? q.price : pos.trailAnchor })
    pushToast({ tone: 'info', title: t('position.updated') })
  }

  const paid = pos.waived ? 0 : pos.openFee + pos.impactFee + pos.entrySlippageUsd

  return (
    <div className="rounded-lg border border-line bg-panel-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs">
          <div className={`font-bold ${pos.side === 'long' ? 'text-data' : 'text-ember'}`}>
            {pos.side === 'long' ? t('side.long') : t('side.short')} {market.id} · {fmtLeverage(pos.leverage, currentLang())} · {t(`mode.${pos.mode ?? 'fun'}`)}
          </div>
          <div className="text-[10px] text-amber-dim">{keyboard ? displayName(keyboard) : t('position.keyboard')}</div>
        </div>
        <div className="text-right">
          <PnlValue m={m} asOf={live?.ts} />
        </div>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums">
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.entry')}</dt>
          <dd>${fmtPrice(pos.entryPrice, currentLang())}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.mark')}</dt>
          <dd>{live ? `$${fmtPrice(live.price, currentLang())}` : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.size')}</dt>
          <dd>{fmtUsd(pos.size, currentLang())}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('terminal:poz.liq')} <Info id="terminal.liquidation" />
          </dt>
          <dd className="text-ember">{m ? `$${fmtPrice(m.liqPrice, currentLang())}` : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('terminal:poz.odenen')} <Info id="terminal.costs" />
          </dt>
          <dd>{fmtUsd(paid, currentLang())}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('terminal:poz.odunc')} <Info id="terminal.costs" />
          </dt>
          <dd>{m ? fmtUsd(m.borrow, currentLang()) : '—'}</dd>
        </div>
        {pos.trailPct != null && (
          <div className="col-span-2 flex justify-between">
            <dt className="flex items-center gap-1 text-amber-dim">
              {t('terminal:poz.trail')} <Info id="terminal.orders" />
            </dt>
            <dd>${fmtPrice(trailStopPrice(pos) ?? 0, currentLang())}</dd>
          </div>
        )}
      </dl>

      <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
        {(
          [
            [t('position.tp'), tp, setTp],
            [t('position.sl'), sl, setSl],
            [t('terminal:poz.trailPct'), trail, setTrail],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="flex flex-col gap-0.5 text-amber-dim">
            {label}
            <input
              inputMode="decimal"
              value={value}
              onChange={(e) => set(decimalInputChars(e.target.value))}
              className="rounded-sm border border-line bg-ink px-1.5 py-1 text-xs text-amber focus:border-amber-dim focus:outline-none"
            />
          </label>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onPointerDown={applyTriggers} className="rounded-sm border border-line px-2 py-1.5 text-[11px] text-amber hover:border-amber-dim">
          {t('position.update')}
        </button>
        <Info id="terminal.orders" />
        <Info id="terminal.close" className="ml-auto" />
        <motion.button
          type="button"
          whileTap={{ y: 3 }}
          onPointerDown={(e) => close(e.currentTarget)}
          className={`rounded-md border-2 border-amber px-4 py-1.5 text-sm font-bold tracking-[0.2em] text-amber shadow-[0_5px_0_var(--color-key-shadow)] ${armed ? 'animate-pulse-amber bg-amber/15' : 'bg-panel'}`}
        >
          {t('terminal:poz.kapat')}
        </motion.button>
      </div>
    </div>
  )
}

function LocalPositionPanel() {
  const { t } = useTranslation('terminalScreen')
  const positions = useGame((s) => s.positions)
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
      <h2 className="flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:poz.baslik')}</span>
        <Info id="terminal.position" />
      </h2>
      {positions.length === 0 ? (
        <p className="text-xs text-amber-dim">{t('terminal:poz.bos')}</p>
      ) : (
        positions.map((p) => <PositionCard key={p.id} pos={p} />)
      )}
    </section>
  )
}

// ── the terminal on the game server ─────────────────────────────────────────────────────────────────────────────

const closedTitle = (tr: ServerTrade) => `${tGlobal(closeReasonKey(tr.reason))} · ${tr.marketId} ${tr.side.toUpperCase()}`

function closedFeedback(tr: ServerTrade) {
  if (tr.reason === 'liquidation') play('clang', { gain: 0.5, rate: 0.8 })
  else play(tr.pnlNetUsd >= 0 ? 'chime' : 'hiss', { gain: 0.45 })
  pushToast({ tone: tr.reason === 'liquidation' || tr.pnlNetUsd < 0 ? 'risk' : 'good', title: closedTitle(tr), body: fmtSignedUsd(tr.pnlNetUsd, currentLang()) })
}

// A field the player left as it was is not sent; an emptied field is sent as null (the server removes it).
function triggerPatch(dto: ServerPosition, next: { tp: number | null; sl: number | null; trailPct: number | null }): TriggerPatch {
  const out: TriggerPatch = {}
  if (next.tp !== dto.tp) out.tp = next.tp
  if (next.sl !== dto.sl) out.sl = next.sl
  if (next.trailPct !== dto.trailPct) out.trailPct = next.trailPct
  return out
}

function ServerPositionCard({ dto }: { dto: ServerPosition }) {
  const { t } = useTranslation('terminalScreen')
  const pos = useMemo(() => positionFromServer(dto), [dto])
  // SK_1 rows are always one of the terminal's markets (api/terminal.ts parsePosition).
  const market = MARKET_BY_ID[dto.marketId as keyof typeof MARKET_BY_ID]
  const live = useQuote(market.symbol)
  const now = useClockNow(250)
  const armedAt = useTerminal((s) => s.armedClose)
  const [tp, setTp] = useState(dto.tp != null ? toInputText(dto.tp, currentLang()) : '')
  const [sl, setSl] = useState(dto.sl != null ? toInputText(dto.sl, currentLang()) : '')
  const [trail, setTrail] = useState(dto.trailPct != null ? toInputText(dto.trailPct, currentLang()) : '')
  const [pending, setPending] = useState(false)
  if (!pos) return null

  // Display only (§4.6): the card marks with the server's frozen numbers; the money is the server's when it closes.
  const m = live ? markPosition(pos, live.price, now) : null
  const armed = now - armedAt < 8_000 && armedAt > 0

  const close = async (target: HTMLElement) => {
    if (pending) return
    const r = target.getBoundingClientRect()
    emit('spark', r.left + r.width / 2, r.top + r.height / 2, 30, 1.1)
    setPending(true)
    const res = await closeServerPosition(dto.id)
    setPending(false)
    if (res.ok) closedFeedback(res.data)
    else pushToast({ tone: 'risk', title: serverRefusal(res, { market: market.id, side: dto.side, close: true }) })
  }

  const applyTriggers = async () => {
    if (pending) return
    const next = { tp: optionalNumber(tp), sl: optionalNumber(sl), trailPct: optionalNumber(trail) }
    const q = getQuote(market.symbol)
    const problem = (q ? triggerProblem(pos.side, q.price, next.tp !== dto.tp ? next.tp : null, next.sl !== dto.sl ? next.sl : null) : null) ?? trailProblem(next.trailPct !== dto.trailPct ? next.trailPct : null)
    if (problem) {
      pushToast({ tone: 'risk', title: problem })
      return
    }
    const patch = triggerPatch(dto, next)
    if (Object.keys(patch).length === 0) return
    setPending(true)
    const res = await updateServerTriggers(dto.id, patch)
    setPending(false)
    if (res.ok) pushToast({ tone: 'info', title: t('position.updated') })
    else pushToast({ tone: 'risk', title: serverRefusal(res, { market: market.id, side: dto.side }) })
  }

  const paid = dto.costsSoFar ? dto.costsSoFar.open + dto.costsSoFar.impact + dto.costsSoFar.slipEntry : 0

  return (
    <div className="rounded-lg border border-line bg-panel-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs">
          <div className={`font-bold ${pos.side === 'long' ? 'text-data' : 'text-ember'}`}>
            {pos.side === 'long' ? t('side.long') : t('side.short')} {market.id} · {fmtLeverage(pos.leverage, currentLang())} · {t(`mode.${pos.mode}`)}
          </div>
          <div className="text-[10px] text-amber-dim">{dto.keyboard ? t('position.openedOn', { keyboard: dto.keyboard.name }) : t('position.keyboard')}</div>
        </div>
        <div className="text-right">
          <PnlValue m={m} asOf={live?.ts} />
        </div>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums">
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.entry')}</dt>
          <dd>${fmtPrice(pos.entryPrice, currentLang())}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.mark')}</dt>
          <dd>{live ? `$${fmtPrice(live.price, currentLang())}` : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.size')}</dt>
          <dd>{fmtUsd(pos.size, currentLang())}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('terminal:poz.liq')} <Info id="terminal.liquidation" />
          </dt>
          <dd className="text-ember">{m ? `$${fmtPrice(m.liqPrice, currentLang())}` : dto.liqPrice != null ? `$${fmtPrice(dto.liqPrice, currentLang())}` : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('terminal:poz.odenen')} <Info id="terminal.costs" />
          </dt>
          <dd>{fmtUsd(paid, currentLang())}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="flex items-center gap-1 text-amber-dim">
            {t('terminal:poz.odunc')} <Info id="terminal.costs" />
          </dt>
          <dd>{m ? fmtUsd(m.borrow, currentLang()) : '—'}</dd>
        </div>
        {pos.trailPct != null && (
          <div className="col-span-2 flex justify-between">
            <dt className="flex items-center gap-1 text-amber-dim">
              {t('terminal:poz.trail')} <Info id="terminal.orders" />
            </dt>
            <dd>${fmtPrice(trailStopPrice(pos) ?? 0, currentLang())}</dd>
          </div>
        )}
      </dl>

      <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
        {(
          [
            [t('position.tp'), tp, setTp],
            [t('position.sl'), sl, setSl],
            [t('terminal:poz.trailPct'), trail, setTrail],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="flex flex-col gap-0.5 text-amber-dim">
            {label}
            <input
              inputMode="decimal"
              value={value}
              onChange={(e) => set(decimalInputChars(e.target.value))}
              className="rounded-sm border border-line bg-ink px-1.5 py-1 text-xs text-amber focus:border-amber-dim focus:outline-none"
            />
          </label>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" aria-busy={pending} onPointerDown={() => void applyTriggers()} className={`rounded-sm border border-line px-2 py-1.5 text-[11px] text-amber hover:border-amber-dim ${pending ? 'opacity-40' : ''}`}>
          {t('position.update')}
        </button>
        <Info id="terminal.orders" />
        <Info id="terminal.close" className="ml-auto" />
        <motion.button
          type="button"
          whileTap={{ y: 3 }}
          aria-busy={pending}
          onPointerDown={(e) => void close(e.currentTarget)}
          className={`rounded-md border-2 border-amber px-4 py-1.5 text-sm font-bold tracking-[0.2em] text-amber shadow-[0_5px_0_var(--color-key-shadow)] ${armed ? 'animate-pulse-amber bg-amber/15' : 'bg-panel'} ${pending ? 'opacity-40' : ''}`}
        >
          {t('terminal:poz.kapat')}
        </motion.button>
      </div>
    </div>
  )
}

// A position opened under the 1.3 rules: in the same list, closed by its own rules, never by this terminal.
function ClassicPositionCard({ dto }: { dto: ServerPosition }) {
  const { t } = useTranslation('terminalScreen')
  return (
    <div className="rounded-lg border border-line bg-panel-2 p-3 text-xs">
      <div className={`font-bold ${dto.side === 'long' ? 'text-data' : 'text-ember'}`}>
        {dto.side === 'long' ? t('side.long') : t('side.short')} {dto.marketId} · {fmtLeverage(dto.leverage, currentLang())}
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums">
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.entry')}</dt>
          <dd>{dto.entryPrice != null ? `$${fmtPrice(dto.entryPrice, currentLang())}` : '—'}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-amber-dim">{t('terminal:poz.size')}</dt>
          <dd>{fmtUsd(dto.sizeUsd, currentLang())}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[11px] text-amber-dim">{t('position.classic')}</p>
    </div>
  )
}

function ServerPositionPanel() {
  const { t } = useTranslation('terminalScreen')
  const uid = useSession((s) => s.uid)
  const positions = useServerTerminal((s) => s.positions)
  // A close the server made on its own (trigger, liquidation, another device) is told here, once.
  useEffect(() => onServerClose(closedFeedback), [])
  const list = positions?.data
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
      <h2 className="flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:poz.baslik')}</span>
        <Info id="terminal.position" />
      </h2>
      {!uid ? (
        <p className="text-xs text-amber-dim">{t('server.notAsked')}</p>
      ) : positions === undefined ? (
        <p className="text-xs text-amber-dim">{t('server.asking')}</p>
      ) : !list ? (
        <p className="text-xs text-amber-dim">{serverRefusal(positions.failure!, { market: '' })}</p>
      ) : list.length === 0 ? (
        <p className="text-xs text-amber-dim">{t('terminal:poz.bos')}</p>
      ) : (
        list.map((p) => (p.rulesVersion === 'SK_1' ? <ServerPositionCard key={p.id} dto={p} /> : <ClassicPositionCard key={p.id} dto={p} />))
      )}
    </section>
  )
}

export function PositionPanel() {
  return TERMINAL_SOURCE === 'server' ? <ServerPositionPanel /> : <LocalPositionPanel />
}
