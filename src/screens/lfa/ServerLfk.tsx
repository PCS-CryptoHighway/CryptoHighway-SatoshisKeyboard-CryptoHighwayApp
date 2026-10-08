import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { RARITY_COLOR } from '../../components/cosmetics/CosmeticGlyph'
import { Ring } from '../../components/fx/Ring'
import { Info } from '../../components/info/Info'
import { LfaGlyph } from '../../components/lfa/LfaGlyph'
import { MARKETS, MARKET_BY_ID, type MarketId } from '@ch/sk-core/config/markets'
import { fmtClock, fmtDuration, fmtInt, fmtPct, fmtPercent, fmtPrice, fmtUsd } from '@ch/sk-core/core/format'
import { RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'
import { fmtLeverage, tierName } from '@ch/sk-core/rules/keyboard'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { FOCUS, LFA_BASE_BY_ID, LFA_MAX_PLUS, plusChanceBps, plusCostGold, reforgeCostGold, type LfaBaseId } from '@ch/sk-core/rules/lfa'
import { pushToast } from '../../components/fx/toastStore'
import { checkRevealedRolls } from '../../store/sunucu/ekonomi'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emitAt } from '../../fx/particles'
import { useTranslation } from '../../i18n'
import type { FocusSessionDto, LfkItem, LfkMe } from '../../api/m4'
import { usePrices, useWatchSymbols } from '../../store/prices'
import { endFocus, equipLfk, focusPower, forgeLfk, loadLfkForgeLog, matchTrade, readFocus, refreshLfk, setFocusPosition, startFocus, useM4, whyKey, type M4Fail } from '../../store/sunucu/m4'
import { useGame } from '../../store/store'
import { PriceChart } from '../terminal/PriceChart'
import { currentLang } from '../../i18n/lang'
import { fmtAgoT } from '../../i18n/ago'

// The LFK page for a signed-in player: everything here is the game server's (W8). Items, loadout, runs and the
// board are your game account's; a focus session's bankroll, battery and trades go through the server's terminal.

const ALL_SYMBOLS = MARKETS.map((m) => m.symbol)
const knownBase = (id: string): id is LfaBaseId => id in LFA_BASE_BY_ID
const label = (it: LfkItem) => `${it.name}${it.plus > 0 ? ` +${it.plus}` : ''}`
const statText = (s: LfkItem['passive']) => `${s.unit === 'ms' ? `+${fmtInt(s.value, currentLang())} ms` : `+${fmtPercent(s.value, currentLang(), { min: 0, max: 2 })}`} ${s.label}`

// Today's LFK board: real finished runs only (best run per player, LASER and LSA); nobody yet = the empty line.
export function ServerLfkBoard({ me, now }: { me: LfkMe; now: number }) {
  const { t } = useTranslation('lfk')
  const windowStart = useGame((s) => s.competition.windowStart)
  const b = me.board
  return (
    <div className="flex items-start gap-1.5">
      <Link to="/leaderboards" className="block rounded-md border border-line bg-panel px-3 py-2 text-xs hover:border-amber-dim">
        <p className="text-[10px] tracking-[0.22em] text-amber-dim">{t('board.title')}</p>
        <p className="mt-0.5 tabular-nums">
          {b.you ? <b className="text-amber">#{fmtInt(b.you.rank, currentLang())}</b> : <span className="text-amber-dim">{t('board.notRanked')}</span>}
          {b.you?.tier && <span className="ml-1 text-[10px] text-amber-dim">{t('m4:board.keyboard', { tier: tierName(b.you.tier), plus: b.you.plus ?? 0 })}</span>} {b.total > 0 && <span className="text-amber-dim">{t('board.of', { total: fmtInt(b.total, currentLang()) })}</span>} · {t('board.best')}{' '}
          <span className="text-amber">{b.you ? fmtInt(b.you.value, currentLang()) : '—'}</span>
        </p>
        <p className="tabular-nums text-amber-dim">
          {t('board.leaderCutoff', { leader: b.rows[0] ? fmtInt(b.rows[0].value, currentLang()) : '—', cutoff: fmtDuration(nextCutoffAt(windowStart) - now) })}
          {b.rows[0]?.tier && <span className="ml-1 text-[10px]">{t('m4:board.leaderKeyboard', { handle: b.rows[0].handle, tier: tierName(b.rows[0].tier), plus: b.rows[0].plus ?? 0 })}</span>}
        </p>
        <p className="text-[10px] text-amber-faint">{b.total === 0 ? t('m4:board.nobody') : t('m4:board.server')}</p>
      </Link>
      <Info id="lfa.board" />
    </div>
  )
}

export function ServerRuns({ me, now }: { me: LfkMe; now: number }) {
  const { t } = useTranslation('lfk')
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('m4:runs.server')} <Info id="lfa.grade" />
      </p>
      {me.runs.length === 0 ? (
        <p className="text-amber-dim">{t('runs.empty')}</p>
      ) : (
        <ul className="space-y-1 tabular-nums">
          {me.runs.slice(0, 6).map((r) => (
            <li key={r.id} className="flex items-center gap-2">
              <b className="w-5 font-forge text-base text-amber">{r.status === 'VOID' ? '—' : r.grade}</b>
              <span className="min-w-0 flex-1 truncate text-amber-dim">
                {r.status === 'VOID'
                  ? `${r.kind === 'laser' ? 'LASER' : 'LSA'} · ${t('m4:runs.void')}`
                  : r.kind === 'laser'
                    ? t('runs.reflex', { combo: r.maxCombo ?? 0 })
                    : t('m4:runs.focusPct', { coin: r.market ?? '—', pct: fmtPct(r.pnlPct ?? 0, currentLang()) })}
              </span>
              <span className="text-amber">{r.points != null ? fmtInt(r.points, currentLang()) : '—'}</span>
              <span className="w-16 text-right text-amber-dim">{r.gold != null ? t('runs.gold', { gold: r.gold }) : ''}</span>
              <span className="w-10 text-right text-amber-faint">{fmtAgoT(now - Date.parse(r.at))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// The account's items and loadout. + and reforge roll the forge's verifiable dice on the server (S5-a′): the press
// sends one attemptId, the server charges the gold, rolls and answers; the screen shows that answer. The cost and
// chance on the keys are the shared rules' (@ch/sk-core lfa, the server's same functions — tests/web4-sunucu.test.ts);
// the server keeps the last word (402 NO_GOLD, 409 MAX_PLUS). An older server (forge closed) keeps them shut.

// The item's forge record: the server's rolls, and every roll whose seed is out recomputed in this browser.
function ForgeRecord({ itemId }: { itemId: string }) {
  const { t } = useTranslation('m4')
  const log = useM4((s) => s.forgeLog?.[itemId])
  useEffect(() => {
    if (log !== undefined) return
    const c = new AbortController()
    void loadLfkForgeLog(itemId, c.signal)
    return () => c.abort()
  }, [itemId, log])
  if (log === undefined) return null
  if (!log.data) return <p className="mt-1 text-[10px] text-amber-faint">{t(whyKey(log.failure))}</p>
  if (log.data.length === 0) return <p className="mt-1 text-[10px] text-amber-faint">{t('items.log.empty')}</p>
  const check = checkRevealedRolls(log.data.flatMap((r) => r.rolls), [])
  return (
    <div className="mt-2 border-t border-line pt-1.5 text-[10px] tabular-nums" data-forge-log={log.data.length}>
      <p className="mb-0.5 tracking-[0.2em] text-amber-dim">{t('items.log.title')}</p>
      <ul className="space-y-0.5">
        {log.data.slice(0, 5).map((r) => (
          <li key={r.attemptId} className={r.action === 'plus' && !r.success ? 'text-amber-dim' : 'text-amber'}>
            {r.action === 'reforge'
              ? t('items.log.reforge', { affix: statText(r.item.secondary), gold: fmtInt(r.costGold, currentLang()) })
              : t(r.success ? 'items.log.plusOk' : 'items.log.plusFail', { plus: r.item.plus, roll: fmtInt(r.rolls[0]!.bps, currentLang()), chance: fmtInt(r.chanceBps ?? 0, currentLang()), gold: fmtInt(r.costGold, currentLang()) })}
          </li>
        ))}
      </ul>
      {check.checked > 0 && <p className="mt-0.5 text-amber-faint">{t('items.log.checked', { valid: check.valid, checked: check.checked })}</p>}
    </div>
  )
}
export function ServerLfaItems({ me }: { me: LfkMe }) {
  const { t } = useTranslation('lfk')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [fail, setFail] = useState<M4Fail | null>(null)
  const items = me.items.filter((it) => knownBase(it.baseId))
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null
  const slots = Array.from({ length: me.slots }, (_, k) => me.loadout[k] ?? null)

  const equip = async (it: LfkItem, on: boolean) => {
    const r = await equipLfk(it.id, on)
    setFail(r.ok ? null : r)
    play(r.ok ? 'click' : 'hiss', { gain: 0.5 })
  }

  const [forging, setForging] = useState<'plus' | 'reforge' | null>(null)
  const forge = async (it: LfkItem, action: 'plus' | 'reforge', target: Element | null) => {
    if (forging) return
    setForging(action)
    const r = await forgeLfk(it.id, action)
    setForging(null)
    if (!r.ok) {
      play('tick', { gain: 0.4 })
      const cost = typeof r.details?.costGold === 'number' ? r.details.costGold : action === 'plus' ? plusCostGold(it.plus) : reforgeCostGold(it.rarity)
      if (r.code === 'NO_GOLD') pushToast({ tone: 'risk', title: t(action === 'plus' ? 'toast.plusNoGold' : 'toast.reforgeNoGold', { gold: fmtInt(cost, currentLang()) }) })
      else pushToast({ tone: 'risk', title: t(whyKey(r)) })
      return
    }
    const d = r.data
    play('hammer', { gain: 0.6 })
    if (d.action === 'reforge') {
      emitAt(target, 'ember', 24, 1)
      pushToast({ tone: 'good', title: t('toast.reforged'), body: t('toast.reforgedBody', { affix: statText(d.item.secondary) }) })
    } else if (d.success) {
      play('stamp', { gain: 0.6 })
      emitAt(target, 'spark', 36, 1.2)
      pushToast({ tone: 'good', title: label(d.item), body: t('toast.plusOkBody', { roll: fmtInt(d.rolls[0]!.bps, currentLang()), chance: fmtInt(d.chanceBps ?? 0, currentLang()) }) })
    } else {
      play('hiss', { gain: 0.4 })
      emitAt(target, 'steam', 14, 0.8)
      pushToast({ tone: 'info', title: t('toast.plusFail'), body: t('toast.plusFailBody', { roll: fmtInt(d.rolls[0]!.bps, currentLang()), chance: fmtInt(d.chanceBps ?? 0, currentLang()), plus: d.item.plus }) })
    }
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('items.loadout')} <Info id="lfa.items" />
      </p>
      <ul className="grid gap-1.5">
        {slots.map((it, slot) => (
          <li key={slot} className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5">
            <kbd className="grid h-6 w-6 shrink-0 place-items-center rounded-sm border border-amber-dim font-mono text-[11px] font-bold text-amber">{slot + 1}</kbd>
            {it && knownBase(it.baseId) ? (
              <>
                <LfaGlyph baseId={it.baseId} rarity={it.rarity} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-amber">{label(it)}</span>
                  <span className="block truncate text-[10px] text-amber-dim">
                    {it.active.name} · {statText(it.passive)}
                  </span>
                </span>
                <button type="button" aria-label={t('items.unequip')} onPointerDown={() => void equip(it, false)} className="px-1 text-amber-dim hover:text-amber">
                  ✕
                </button>
              </>
            ) : (
              <span className="text-amber-faint">{t('items.emptySlot')}</span>
            )}
          </li>
        ))}
      </ul>
      {fail && <p className="mt-1 text-[10px] text-ember">{t(whyKey(fail))}</p>}

      <p className="mb-1 mt-3 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('m4:items.server', { count: items.length })} <Info id="lfa.drops" />
      </p>
      {items.length === 0 ? (
        <p className="text-amber-dim">{t('m4:items.serverEmpty')}</p>
      ) : (
        <ul className="max-h-[210px] space-y-1 overflow-y-auto pr-1">
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                onPointerDown={() => setSelectedId(it.id)}
                className={`flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left ${selected?.id === it.id ? 'border-amber bg-amber/10' : 'border-transparent hover:border-line'}`}
              >
                <LfaGlyph baseId={it.baseId as LfaBaseId} rarity={it.rarity} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-amber">{label(it)}</span>
                  <span className="block text-[10px]" style={{ color: RARITY_COLOR[it.rarity] }}>
                    {RARITY_LABEL[it.rarity]}
                  </span>
                </span>
                {it.equipped && <span className="text-[9px] tracking-[0.15em] text-data">{t('items.equipped')}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="mt-2 rounded-md border border-line p-2.5">
          <div className="flex items-center gap-2.5">
            <LfaGlyph baseId={selected.baseId as LfaBaseId} rarity={selected.rarity} size={46} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-amber">{label(selected)}</p>
              <p className="text-[11px]" style={{ color: RARITY_COLOR[selected.rarity] }}>
                {selected.serial != null && selected.season != null ? t('detail.meta', { rarity: RARITY_LABEL[selected.rarity], season: selected.season, serial: fmtInt(selected.serial, currentLang()) }) : RARITY_LABEL[selected.rarity]}
              </p>
            </div>
          </div>
          <dl className="mt-2 space-y-1">
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('detail.passive')} <Info id="lfa.items" />
              </dt>
              <dd className="text-right">{statText(selected.passive)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('detail.active')} <Info id="lfa.powers" />
              </dt>
              <dd className="text-right">
                <b className="text-amber">{selected.active.name}</b>
                {knownBase(selected.baseId) ? `: ${LFA_BASE_BY_ID[selected.baseId].active.describe}` : ''}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('detail.secondary')} <Info id="lfa.reforge" />
              </dt>
              <dd className="text-right">{statText(selected.secondary)}</dd>
            </div>
          </dl>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button type="button" onPointerDown={() => void equip(selected, !selected.equipped)} className="pressable rounded-sm border border-line px-2 py-1.5 text-amber">
              {selected.equipped ? t('items.unequip') : t('m4:items.equip')}
            </button>
            {me.forgeOpen ? (
              <button
                type="button"
                data-lfk-forge="plus"
                disabled={selected.plus >= LFA_MAX_PLUS || forging != null}
                onPointerDown={(e) => void forge(selected, 'plus', e.currentTarget)}
                className="pressable rounded-sm border border-amber bg-amber/10 px-2 py-1.5 font-bold text-amber disabled:opacity-40"
              >
                {selected.plus >= LFA_MAX_PLUS ? t('detail.atMax') : t('detail.plus', { next: selected.plus + 1, gold: fmtInt(plusCostGold(selected.plus), currentLang()), pct: plusChanceBps(selected.plus) / 100 })}
              </button>
            ) : (
              <button type="button" disabled className="rounded-sm border border-amber bg-amber/10 px-2 py-1.5 font-bold text-amber opacity-40">
                +{selected.plus + 1}
              </button>
            )}
            {me.forgeOpen && (
              <button
                type="button"
                data-lfk-forge="reforge"
                disabled={forging != null}
                onPointerDown={(e) => void forge(selected, 'reforge', e.currentTarget)}
                className="pressable col-span-2 rounded-sm border border-line px-2 py-1.5 text-amber disabled:opacity-40"
              >
                {t('detail.reforge', { gold: fmtInt(reforgeCostGold(selected.rarity), currentLang()) })}
              </button>
            )}
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-amber-dim">
            {me.forgeOpen ? t('detail.dice') : t('m4:items.forgeLocked', { why: me.forgeRequires ?? t('m4:code.FORGE_NOT_OPEN') })} <Info id="lfa.plus" /> <Info id="lfa.reforge" />
          </p>
          {me.forgeOpen && <ForgeRecord itemId={selected.id} />}
        </div>
      )}
    </section>
  )
}

// An LSA focus session on the game server: the server holds the bankroll, the clock and the result; trades are the
// terminal's own, with the session as their match. The screen asks the session again every 2 seconds (the server
// ends it when its clock runs out) and right after every trade.
export function ServerFocusSession({ me }: { me: LfkMe }) {
  const { t } = useTranslation('lfk')
  const quotes = usePrices((s) => s.quotes)
  const position = useM4((s) => s.focusPosition)
  const now = useClockNow(250)
  const [coin, setCoin] = useState<MarketId>('BTC')
  const [durationMs, setDurationMs] = useState<number>(FOCUS.durationsMs[1])
  const [session, setSession] = useState<FocusSessionDto | null>(me.openFocus)
  const [fail, setFail] = useState<{ key: string; f: M4Fail } | null>(null)
  const [busy, setBusy] = useState(false)
  const actionRef = useRef<HTMLDivElement>(null)
  // The clock as the server measured it: endsAt against this screen's clock offset is the remaining time.
  const endsAt = session ? Date.parse(session.endsAt) : 0
  useWatchSymbols(ALL_SYMBOLS)

  useEffect(() => {
    if (!session && me.openFocus) {
      setSession(me.openFocus)
      if (me.openFocus.position !== undefined) setFocusPosition(me.openFocus.position)
    }
  }, [me.openFocus, session])

  const open = session?.status === 'OPEN'
  useEffect(() => {
    if (!open || !session) return
    const id = window.setInterval(() => {
      void readFocus(session.sessionId).then((r) => {
        if (!r.ok) return
        setSession(r.data)
        // sk-lfk-uclar: the server says which position is open (after a reload too); an older server says nothing.
        if (r.data.position !== undefined) setFocusPosition(r.data.position)
        if (r.data.status !== 'OPEN') {
          setFocusPosition(null)
          void refreshLfk()
        }
      })
    }, 2_000)
    return () => window.clearInterval(id)
  }, [open, session?.sessionId])

  const start = async () => {
    if (busy) return
    setBusy(true)
    const r = await startFocus(durationMs / 1000, coin)
    setBusy(false)
    if (!r.ok) {
      setFail({ key: 'm4:focus.notStarted', f: r })
      play('hiss', { gain: 0.4 })
      return
    }
    setFail(null)
    setSession(r.data)
    play('wake', { gain: 0.6 })
  }

  const act = async (action: 'long' | 'short' | 'close') => {
    if (!session || session.status !== 'OPEN' || busy) return
    if (action === 'close' && !position) return
    setBusy(true)
    const r = await matchTrade(session.sessionId, session.market, action, position, session.bankrollP1x / 100)
    setBusy(false)
    if (r.closed?.ok) {
      setFocusPosition(null)
      play(r.closed.data.pnlNetUsd >= 0 ? 'zap' : 'hiss', { gain: 0.45 })
      emitAt(actionRef.current, r.closed.data.pnlNetUsd >= 0 ? 'spark' : 'steam', 16, 1)
    }
    const bad = r.closed && !r.closed.ok ? r.closed : r.opened && !r.opened.ok ? r.opened : null
    setFail(bad ? { key: 'm4:focus.tradeFailed', f: bad } : null)
    if (r.opened?.ok) {
      setFocusPosition(r.opened.data)
      play('thock', { gain: 0.7 })
    }
    const fresh = await readFocus(session.sessionId)
    if (fresh.ok) setSession(fresh.data)
  }

  const power = async (it: LfkItem) => {
    if (!session) return
    const r = await focusPower(session.sessionId, it.id)
    if (r.ok) {
      setSession(r.data)
      play('whoosh', { gain: 0.55 })
    } else setFail({ key: 'm4:focus.powerFailed', f: r })
  }

  const end = async () => {
    if (!session || busy) return
    setBusy(true)
    const r = await endFocus(session.sessionId)
    setBusy(false)
    if (r.ok) setSession(r.data)
    else setFail({ key: 'm4:focus.tradeFailed', f: r })
  }

  // Arrow up or L: long. Arrow down or S: short. Space or X: close. 1, 2, 3: item powers.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return
      const loadout = session?.loadout ?? []
      const map: Record<string, () => void> = {
        ArrowUp: () => void act('long'),
        KeyL: () => void act('long'),
        ArrowDown: () => void act('short'),
        KeyS: () => void act('short'),
        Space: () => void act('close'),
        KeyX: () => void act('close'),
        Digit1: () => loadout[0] && void power(loadout[0]),
        Digit2: () => loadout[1] && void power(loadout[1]),
        Digit3: () => loadout[2] && void power(loadout[2]),
      }
      const fn = map[e.code]
      if (!fn) return
      e.preventDefault()
      fn()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const failLine = fail && <p className="mt-2 text-[11px] text-ember">{t(fail.key, { why: t(whyKey(fail.f)) })}</p>

  if (!session || session.status !== 'OPEN') {
    const res = session?.result ?? null
    return (
      <section className="rounded-lg border border-line bg-panel p-3 text-xs">
        <p className="mb-2 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
          {t('focus.title')} <Info id="lfa.focus" />
        </p>
        {session && res && (
          <div className="mb-3 flex flex-wrap items-center gap-4 rounded-md border border-amber-dim p-3">
            <motion.p initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="glow font-forge text-6xl font-bold text-amber">
              {session.status === 'VOID' ? '—' : res.grade}
            </motion.p>
            <div className="space-y-0.5 tabular-nums">
              <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('focus.over', { coin: session.market })}</p>
              {session.status === 'VOID' ? (
                <p className="text-ember">{t('m4:focus.resultVoid', { reason: res.voidReason ?? '—' })}</p>
              ) : (
                <>
                  <p className={`text-lg font-bold ${res.pnlPct >= 0 ? 'text-data' : 'text-ember'}`}>
                    {fmtUsd(res.equityEndP1x / 100, currentLang())} ({fmtPct(res.pnlPct, currentLang())})
                  </p>
                  <p className="flex items-center gap-1.5">
                    {fmtInt(res.points, currentLang())} · {t('m4:focus.trades', { trades: res.trades, wins: res.wins, combo: res.maxCombo })} <Info id="lfa.grade" />
                  </p>
                  <p className="text-amber">
                    {t('result.gold', { gold: res.gold })}
                    {res.drops.filter((d) => d.kind !== 'none').length > 0 ? ` · ${t('result.drops', { n: res.drops.filter((d) => d.kind !== 'none').length })}` : ''}
                  </p>
                  <p className="text-[10px] text-amber-dim">{t('m4:source.server')}</p>
                </>
              )}
            </div>
          </div>
        )}
        <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.coin')}</p>
        <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {MARKETS.map((m) => (
            <button key={m.id} type="button" onPointerDown={() => setCoin(m.id)} className={`rounded-md border px-2 py-2 text-left ${coin === m.id ? 'border-amber bg-amber/10' : 'border-line hover:border-amber-dim'}`}>
              <span className="block font-bold text-amber">{m.id}</span>
              <span className="block tabular-nums text-amber-dim">{quotes[m.symbol] ? `$${fmtPrice(quotes[m.symbol]!.price, currentLang())}` : '…'}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.length')}</p>
        <div className="mt-1 grid grid-cols-3 gap-1.5">
          {FOCUS.durationsMs.map((d) => (
            <button key={d} type="button" onPointerDown={() => setDurationMs(d)} className={`rounded-md border px-2 py-1.5 font-bold tabular-nums ${durationMs === d ? 'border-amber bg-amber text-ink' : 'border-line text-amber'}`}>
              {t('focus.minutes', { min: d / 60_000 })}
            </button>
          ))}
        </div>
        <dl className="mt-3 space-y-1 tabular-nums">
          <div className="flex justify-between gap-2">
            <dt className="text-amber-dim">{t('focus.stakeLabel')}</dt>
            <dd className="text-right">{t('m4:focus.stakeValue')}</dd>
          </div>
          {me.focusKeyboard && (
            <div className="flex justify-between gap-2" data-focus-keyboard={me.focusKeyboard.keyboardId ?? 'default'}>
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('focus.keyboard')} <Info id="lfa.focus" />
              </dt>
              <dd className="text-right">{t('m4:focus.keyboardValue', { name: me.focusKeyboard.name, leverage: fmtLeverage(me.focusKeyboard.leverage, currentLang()) })}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt className="text-amber-dim">{t('focus.battery')}</dt>
            <dd className="text-right">
              {session ? t('m4:focus.batteryValue', { gold: session.batteryGold }) : me.focusKeyboard ? t('m4:focus.batteryValue', { gold: me.focusKeyboard.battery.gold }) : t('m4:focus.batteryUnknown')}
            </dd>
          </div>
        </dl>
        <button type="button" disabled={busy} onPointerDown={() => void start()} className="pressable mt-3 w-full rounded-md bg-amber px-3 py-2.5 font-bold tracking-[0.15em] text-ink disabled:opacity-40">
          {busy ? t('m4:connecting') : t('focus.lockOnButton', { coin, min: durationMs / 60_000 })}
        </button>
        {failLine}
        <p className="mt-2 text-[11px] text-amber-dim">{t('m4:focus.serverNote')}</p>
        <p className="mt-1 text-[11px] text-amber-dim">{t('focus.keysHelp')}</p>
      </section>
    )
  }

  const market = MARKET_BY_ID[session.market as MarketId] ?? MARKET_BY_ID.BTC
  const price = quotes[market.symbol]?.price
  const remaining = Math.max(0, endsAt - now)
  const usedPowers = new Set(session.powers.map((p) => p.itemId))
  const cash = session.bankrollP1x / 100

  return (
    <section className="rounded-lg border border-amber-dim bg-panel p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Ring progress={remaining / (session.durationS * 1000)} size={58} barClass={remaining < 10_000 ? 'stroke-ember' : 'stroke-amber'} />
            <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{fmtClock(remaining)}</span>
          </div>
          <div>
            <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('focus.lockedOnMarket', { market: market.name.toUpperCase() })}</p>
            <p className="text-2xl font-bold tabular-nums text-amber">{price != null ? `$${fmtPrice(price, currentLang())}` : '…'}</p>
          </div>
        </div>
        <div className="tabular-nums">
          <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('focus.session')}</p>
          <p className="text-lg font-bold text-amber">{t('m4:focus.cash', { cash: fmtUsd(cash, currentLang()) })}</p>
          <p className="text-[10px] text-amber-dim">{t('m4:preview')}</p>
        </div>
      </div>

      <div className="relative mt-3 h-[280px]">
        <PriceChart marketId={market.id} position={null} />
      </div>

      <div ref={actionRef} data-no-info-press className="mt-3 grid grid-cols-3 gap-2">
        <button type="button" disabled={busy} onPointerDown={() => void act('long')} className={`pressable rounded-md border-2 border-data py-3 font-bold tracking-[0.15em] text-data disabled:opacity-40 ${position?.side === 'long' ? 'bg-data/20' : 'bg-panel-2'}`}>
          {t('focus.long')}
          <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('focus.longKeys')}</span>
        </button>
        <button type="button" disabled={busy || !position} onPointerDown={() => void act('close')} className="pressable rounded-md border-2 border-amber py-3 font-bold tracking-[0.15em] text-amber disabled:opacity-40">
          {t('focus.close')}
          <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('focus.closeKeys')}</span>
        </button>
        <button type="button" disabled={busy} onPointerDown={() => void act('short')} className={`pressable rounded-md border-2 border-ember py-3 font-bold tracking-[0.15em] text-ember disabled:opacity-40 ${position?.side === 'short' ? 'bg-ember/20' : 'bg-panel-2'}`}>
          {t('focus.short')}
          <span className="block text-[10px] font-normal tracking-normal text-amber-dim">{t('focus.shortKeys')}</span>
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <span className="text-amber-dim">
          {position
            ? t('m4:focus.position', { side: t(`focus.side.${position.side}`), size: fmtUsd(position.sizeUsd, currentLang()), entry: fmtPrice(position.entryPrice, currentLang()), liq: fmtPrice(position.liqPrice, currentLang()) })
            : t('m4:focus.flat', { cash: fmtUsd(cash, currentLang()) })}
        </span>
        <button type="button" disabled={busy} onPointerDown={() => void end()} className="text-[11px] tracking-wider text-amber-dim underline decoration-amber-faint underline-offset-2 hover:text-amber disabled:opacity-40">
          {busy ? t('m4:focus.ending') : t('focus.end')}
        </button>
      </div>
      {failLine}

      <p className="mb-1 mt-3 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
        {t('focus.powers')} <Info id="lfa.powers" />
      </p>
      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
        {[0, 1, 2].map((slot) => {
          const it = session.loadout[slot] ?? null
          const usable = it != null && (it.active.id === 'lock-on' || it.active.id === 'lucky-strike')
          const spent = it != null && usedPowers.has(it.id)
          return (
            <button key={slot} type="button" disabled={!usable || spent} onPointerDown={() => it && void power(it)} className={`rounded-md border px-1.5 py-1 text-left ${usable && !spent ? 'border-amber-dim' : 'border-line opacity-45'}`}>
              <span className="block truncate font-bold text-amber">
                {slot + 1} · {it ? it.active.name : t('slot.empty')}
              </span>
              <span className="block truncate text-[10px] text-amber-dim">{it ? (usable ? label(it) : t('focus.reflexOnly')) : '—'}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
