import { useEffect, useRef, useState } from 'react'
import { Info } from '../../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { clock } from '../../core/clock'
import { fmtClock } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { useTranslation } from '../../i18n'
import { TIERS, displayName, fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { markPosition } from '@ch/sk-core/rules/perps'
import { useQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { useSession } from '../../api/session'
import { pushToast } from '../../components/fx/toastStore'
import { AccountGate } from '../../components/wallet/AccountGate'
import { TERMINAL_SOURCE, equipKeyboard, holdKeyboardSlots, positionFromServer, useServerTerminal } from '../../store/sunucu/terminal'
import { serverRefusal } from './OrderPanel'
import { currentLang } from '../../i18n/lang'

// The browser's own engine (prototype): its keyboards, batteries and positions.
function LocalKeyboardDock() {
  const { t } = useTranslation('terminalScreen')
  const noWallet = useGame((s) => s.wallet == null)
  const keyboards = useGame((s) => s.keyboards)
  const equippedId = useGame((s) => s.equippedId)
  const positions = useGame((s) => s.positions)
  const now = useClockNow(1000)
  const kbRef = useRef<KeyboardApi>(null)
  const equipped = keyboards.find((k) => k.id === equippedId) ?? keyboards[0]
  const position = equipped ? positions.find((p) => p.keyboardId === equipped.id) : undefined
  const quote = useQuote(position ? MARKET_BY_ID[position.marketId].symbol : '')
  const price = quote?.price

  // Profit warms the keyboard; loss dims it and vents steam.
  useEffect(() => {
    const api = kbRef.current
    if (!api) return
    if (!position || price == null) {
      api.setHeat(0)
      return
    }
    const m = markPosition(position, price, clock.now())
    api.setHeat(m.pnlPct / 5)
    if (m.pnlPct < -1 && Math.random() < 0.3) {
      const r = api.element()?.getBoundingClientRect()
      if (r) emit('steam', r.left + Math.random() * r.width, r.top + r.height * 0.3, 1, 1)
    }
  }, [position, price])

  if (!equipped) {
    return (
      noWallet ? (
        <AccountGate line={t('dock.noKeyboard')} className="rounded-md text-xs" />
      ) : (
        <section className="rounded-md border border-line bg-panel p-3 text-xs text-amber-dim">
          {t('dock.noKeyboard')}
        </section>
      )
    )
  }

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('terminal:klavye.baslik')}</span>
        <Info id="terminal.heat" />
      </h2>
      <KeyboardArt ref={kbRef} tier={equipped.tier} legend={equipped.legend} awake={equipped.tier !== 'standard' || position != null} />
      <div className="mt-2 text-xs font-bold leading-snug">{displayName(equipped)}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-dim">
        <span className="flex items-center gap-1 text-amber">
          {fmtLeverage(leverageOf(equipped.tier, equipped.plus), currentLang())} <Info id="terminal.leverage" />
        </span>
        <span className="flex items-center gap-1">
          {t('dock.batteries', { fun: equipped.batteries, ranked: equipped.craftBatteries ?? 0 })} <Info id="terminal.battery" />
        </span>
        {equipped.trialEndsAt != null && (
          <span className="flex items-center gap-1">
            {t('dock.trial', { time: fmtClock(equipped.trialEndsAt - now) })} <Info id="bar.trial" />
          </span>
        )}
      </div>
      {keyboards.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {keyboards.map((k) => (
            <button
              key={k.id}
              type="button"
              onPointerDown={() => {
                useGame.getState().equip(k.id)
                play('click', { gain: 0.5 })
              }}
              className={`rounded-sm border px-2 py-1 text-[10px] ${k.id === equipped.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
            >
              {tierName(k.tier)} +{k.plus}
              {k.trialEndsAt != null ? t('dock.trialSuffix') : ''}
            </button>
          ))}
          <Info id="terminal.equip" className="self-center" />
        </div>
      )}
    </section>
  )
}

// ── the keyboard slot on the game server (S2-b' /sk/keyboard/*) ─────────────────────────────────────────────────
// The server equips; the dock shows what it says. Flag off (404) → the terminal opens on the default slot,
// Standard +0, 1.0x (TR 1,0x), and the dock says so. The leverage is the server's for that keyboard; the battery per open is
// on the order panel's quote. Open positions stay on the keyboard that opened them.
// The default slot is the ladder's first tier, Standard (the server's `klavyeOzeti(null)`).
const DEFAULT_SLOT_TIER = TIERS[0]!.id

function ServerKeyboardDock() {
  const { t } = useTranslation('terminalScreen')
  const uid = useSession((s) => s.uid)
  const slots = useServerTerminal((s) => s.slots)
  const positions = useServerTerminal((s) => s.positions?.data ?? null)
  const [busy, setBusy] = useState<string | null>(null)
  const now = useClockNow(1000)
  const kbRef = useRef<KeyboardApi>(null)
  useEffect(() => (uid ? holdKeyboardSlots() : undefined), [uid])
  const data = slots?.data ?? null
  const equipped = data?.equipped ?? null
  const open = data?.openPositionId ? positions?.find((p) => p.id === data.openPositionId) : undefined
  const position = open ? positionFromServer(open) : null
  const quote = useQuote(position ? MARKET_BY_ID[position.marketId].symbol : '')
  const price = quote?.price

  useEffect(() => {
    const api = kbRef.current
    if (!api) return
    if (!position || price == null) {
      api.setHeat(0)
      return
    }
    api.setHeat(markPosition(position, price, clock.now()).pnlPct / 5)
  }, [position, price])

  const equip = async (id: string) => {
    if (busy) return
    setBusy(id)
    const r = await equipKeyboard(id)
    setBusy(null)
    play(r.ok ? 'click' : 'tick', { gain: 0.5 })
    if (!r.ok) pushToast({ tone: 'risk', title: serverRefusal(r, { market: '' }) })
  }

  const header = (
    <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
      <span>{t('terminal:klavye.baslik')}</span>
      <Info id="terminal.heat" />
    </h2>
  )
  if (!uid) return <section className="rounded-md border border-line bg-panel p-3 text-xs text-amber-dim">{header}{t('server.notAsked')}</section>
  if (!slots) return <section className="rounded-md border border-line bg-panel p-3 text-xs text-amber-dim">{header}{t('server.asking')}</section>
  if (slots.data === null) {
    // 404: SK_TERMINAL_KLAVYE_ENABLED is off — the server's own answer is the default slot.
    const failure = slots.failure
    const closed = failure.reason === 'closed'
    return (
      <section className="rounded-md border border-line bg-panel p-3 text-xs" data-server-state={failure.reason}>
        {header}
        <p className={closed ? 'text-amber-dim' : 'text-ember'}>{closed ? t('dock.server.defaultSlot') : serverRefusal(failure, { market: '' })}</p>
      </section>
    )
  }
  if (!data) return null

  return (
    <section className="rounded-md border border-line bg-panel p-3" data-server-state="ok">
      {header}
      <KeyboardArt ref={kbRef} tier={equipped?.tier ?? DEFAULT_SLOT_TIER} legend={equipped?.legend ?? false} awake={(equipped != null && equipped.tier !== 'standard') || position != null} />
      <div className="mt-2 text-xs font-bold leading-snug">{equipped ? equipped.name : t('dock.server.defaultName')}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-dim">
        <span className="flex items-center gap-1 text-amber">
          {equipped ? fmtLeverage(equipped.leverage, currentLang()) : fmtLeverage(leverageOf(DEFAULT_SLOT_TIER, 0), currentLang())} <Info id="terminal.leverage" />
        </span>
        {equipped?.trialEndsAt != null && (
          <span className="flex items-center gap-1">
            {t('dock.trial', { time: fmtClock(Date.parse(equipped.trialEndsAt) - now) })} <Info id="bar.trial" />
          </span>
        )}
        {data.openPositionId && <span>{t('dock.server.positionHere')}</span>}
      </div>
      {data.keyboards.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {data.keyboards.map((k) => (
            <button
              key={k.id}
              type="button"
              data-equip={k.id}
              aria-pressed={k.equipped}
              aria-busy={busy === k.id}
              onPointerDown={() => void (k.equipped ? undefined : equip(k.id))}
              className={`rounded-sm border px-2 py-1 text-[10px] ${k.equipped ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
            >
              {tierName(k.tier)} +{k.plus}
              {k.trialEndsAt != null ? t('dock.trialSuffix') : ''}
              {k.openPositionId ? t('dock.server.openSuffix') : ''}
            </button>
          ))}
          <Info id="terminal.equip" className="self-center" />
        </div>
      )}
    </section>
  )
}

export function KeyboardDock() {
  return TERMINAL_SOURCE === 'server' ? <ServerKeyboardDock /> : <LocalKeyboardDock />
}
