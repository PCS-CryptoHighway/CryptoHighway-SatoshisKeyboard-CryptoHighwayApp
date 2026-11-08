import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CosmeticGlyph, RARITY_COLOR } from '../components/cosmetics/CosmeticGlyph'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { useClockNow } from '../core/useTicker'
import { fmtAmount, fmtInt, fmtPercent } from '@ch/sk-core/core/format'
import { i18n, t, t as tGlobal, useTranslation } from '../i18n'
import { play, unlockAudio } from '../fx/audio'
import { emit } from '../fx/particles'
import { cosmeticBlurb, cosmeticKindLabel } from './cosmeticText'
import { PACK_CURRENCIES, isPackCurrency, packAmount, type OpeningCurrency, type PackCatalogEntry, type PackCurrency, type PackOpening } from '../api/ekonomi'
import { saidByServer, type ApiResult } from '../api/client'
import { openGiftPack, openPack, sellBackOpen, sellBackPack, usePackCatalog, usePackOpenings } from '../store/sunucu/ekonomi'
import { ServerLine } from './forge/ServerLine'
import { currentLang } from '../i18n/lang'
import { upper } from '../i18n/caps'
import { rarityLabel } from './lfa/lfaText'

// W5: packs are the game server's (GET /sk/packs, POST /sk/packs/open, …/sell-back, GET /sk/packs/openings). The roll
// is made and kept by the server; the crate only opens once the server has answered. Gold or H2O: KEYS-priced opening
// is not drawn here (M2 D8). The one free Cosmetic Pack per connected wallet (S2-k `gift`) opens from the Cosmetic
// card while the server says it is available.

const CURRENCY_LABEL_KEY: Record<PackCurrency, string> = { gold: 'packs:currency.gold', h2o: 'packs:currency.h2o' }

function priceText(amount: number, currency: PackCurrency) {
  return `${fmtAmount(packAmount(amount, currency), currentLang(), 2)} ${t(CURRENCY_LABEL_KEY[currency])}`
}

// An opening made elsewhere may have been paid in another currency; this screen only words gold and H2O amounts.
function openingPriceText(amount: number, currency: OpeningCurrency): string | null {
  return isPackCurrency(currency) ? priceText(amount, currency) : null
}

// A pack's name and an odds row's label are definitions, translated (DERSLER KARAR 82): the Server catalog keys
// `paket:ad.<id>` and `paket:oran.<pack>.<row>`. The DTO's `name`/`label` are English code names and are not drawn; a
// pack or row the catalog does not know yet shows its id.
const packName = (id: string) => (i18n.exists(`paket:ad.${id}`) ? tGlobal(`paket:ad.${id}`) : id)
const oddsLabel = (packId: string, rowId: string) => (i18n.exists(`paket:oran.${packId}.${rowId}`) ? tGlobal(`paket:oran.${packId}.${rowId}`) : rowId)

// One honest toast for a refused open or sell-back. KEYS closed for packs is said in the Server's words (paket.service
// keysKapali { currency, en, tr }, KARAR 85); without them the generic refusal, never an invented reason.
export function packRefusal(r: Extract<ApiResult<unknown>, { ok: false }>): string {
  if (r.code === 'PACK_CURRENCY_CLOSED') {
    const said = saidByServer(r, currentLang())
    if (said) return said
  }
  if (r.code === 'INSUFFICIENT_GOLD') return t('packs:toast.needGold')
  if (r.code === 'INSUFFICIENT_H2O') return t('packs:toast.needH2o')
  if (r.code === 'BUYBACK_CLOSED') return t('packs:toast.sellBackClosed')
  if (r.code === 'GIFT_PACK_USED') return t('packs:toast.giftUsed')
  if (r.code === 'GIFT_PACK_COSMETIC_ONLY') return t('packs:toast.giftCosmeticOnly')
  if (r.code === 'INSUFFICIENT_KEYS') return t('packs:toast.needKeys')
  if (r.code === 'ACCOUNT_REQUIRED') return t('account:server.accountRequired')
  if (r.reason === 'offline') return t('packs:toast.offline')
  if (r.reason === 'signed-out') return t('account:server.signedOut')
  if (r.reason === 'closed') return t('account:server.closed')
  if (r.reason === 'malformed') return t('account:server.malformed')
  return t('account:server.refused', { code: r.code ?? r.reason })
}

function PackCard({ pack, busy, onOpen, onGift }: { pack: PackCatalogEntry; busy: boolean; onOpen: (pack: PackCatalogEntry, currency: PackCurrency) => void; onGift: () => void }) {
  const { t } = useTranslation('packs')
  const [currency, setCurrency] = useState<PackCurrency>('gold')
  return (
    <section className="flex flex-col rounded-lg border-2 border-line bg-panel-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-forge text-xl font-bold text-amber">{packName(pack.id)}</h2>
          {i18n.exists(`paket:blurb.${pack.id}`) && <p className="mt-0.5 text-xs text-amber-dim">{tGlobal(`paket:blurb.${pack.id}`)}</p>}
        </div>
        <Info id="packs.currency" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {PACK_CURRENCIES.map((c) => (
          <button
            key={c}
            type="button"
            onPointerDown={() => setCurrency(c)}
            className={`rounded-sm border px-2 py-1.5 text-center text-xs tabular-nums ${currency === c ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
          >
            {priceText(pack.price[c], c)}
          </button>
        ))}
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[10px] text-amber-faint">
        <span>{t('card.feesServer', { fee: priceText(pack.chainFee[currency], currency), buyback: priceText(pack.buyback[currency], currency) })}</span>
        <Info id="packs.buyback" />
      </p>

      <div className="mt-3 rounded-md border border-line p-2">
        <div className="mb-1 flex items-center justify-between text-[10px] tracking-[0.2em] text-amber-dim">
          {t('card.odds')} <Info id="packs.odds" />
        </div>
        <ul className="space-y-1 text-xs">
          {pack.odds.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-2 tabular-nums">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: RARITY_COLOR[row.rarity] }} />
                {oddsLabel(pack.id, row.id)}
              </span>
              <span className="text-amber-dim">{fmtPercent(row.weightBps / 100, currentLang(), row.weightBps % 100 ? { min: 1, max: 1 } : { min: 0, max: 0 })}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <motion.button
          type="button"
          whileTap={{ y: 3 }}
          disabled={busy}
          onPointerDown={() => onOpen(pack, currency)}
          className="flex-1 rounded-md border-2 border-amber bg-amber/10 px-4 py-2.5 font-forge text-sm font-bold tracking-[0.18em] text-amber shadow-[0_5px_0_var(--color-key-shadow)] disabled:opacity-50"
        >
          {busy ? t('card.opening') : t('card.open', { price: priceText(pack.price[currency], currency) })}
        </motion.button>
        {pack.gift?.available && (
          <motion.button
            type="button"
            whileTap={{ y: 3 }}
            disabled={busy}
            onPointerDown={onGift}
            data-gift-pack
            className="rounded-md border-2 border-data-dim bg-data/10 px-4 py-2.5 font-forge text-sm font-bold tracking-[0.18em] text-data disabled:opacity-50"
          >
            {t('card.openGift')}
          </motion.button>
        )}
      </div>
      {pack.gift?.available && (
        <p className="mt-1 flex items-center gap-1.5 text-[10px] text-amber-faint">
          <span>{t('card.giftValue', { value: priceText(pack.gift.valueGold, 'gold'), buyback: priceText(pack.gift.buyback, 'gold') })}</span>
          <Info id="packs.gift" />
        </p>
      )}
    </section>
  )
}

function Crate({ opening, onClose }: { opening: PackOpening; onClose: () => void }) {
  const { t } = useTranslation('packs')
  const [phase, setPhase] = useState<'shake' | 'reveal'>('shake')
  const [selling, setSelling] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const openings = usePackOpenings()
  const now = useClockNow(500)
  // The server's latest word on this opening (sold back, window closed by a newer opening).
  const current = openings?.data?.find((o) => o.id === opening.id) ?? opening
  const latestId = openings?.data?.[0]?.id ?? opening.id
  const rarity = opening.rarity
  const color = RARITY_COLOR[rarity]
  const revealAt = rarity === 'relic' ? 2_300 : rarity === 'epic' ? 1_500 : 1_100
  const canSell = sellBackOpen(current, latestId, now)
  const secondsLeft = Math.max(0, Math.ceil((Date.parse(current.buybackUntil) - now) / 1000))

  useEffect(() => {
    const timers = [0, 240, 520, 820].map((at) => window.setTimeout(() => play('crate', { gain: 0.7, rate: 0.9 + Math.random() * 0.2 }), at))
    if (rarity === 'relic') timers.push(window.setTimeout(() => play('heartbeat', { gain: 0.8 }), 1_300))
    timers.push(
      window.setTimeout(() => {
        setPhase('reveal')
        play('rarity', { gain: 0.8, rate: rarity === 'common' ? 0.8 : rarity === 'rare' ? 1 : rarity === 'epic' ? 1.15 : 1.3 })
        const r = cardRef.current?.getBoundingClientRect()
        const x = r ? r.left + r.width / 2 : window.innerWidth / 2
        const y = r ? r.top + r.height / 2 : window.innerHeight / 2
        if (rarity === 'relic') {
          play('clang', { gain: 0.5, rate: 1.4 })
          emit('keycap', x, y, 90, 1.5)
          emit('spark', x, y, 70, 1.8)
        } else if (rarity === 'epic') {
          emit('spark', x, y, 50, 1.4)
          emit('ember', x, y, 40, 1.2)
        } else {
          emit('spark', x, y, rarity === 'rare' ? 30 : 14, 1)
        }
      }, revealAt),
    )
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [opening.id, rarity, revealAt])

  const sell = async () => {
    if (selling) return
    setSelling(true)
    const r = await sellBackPack(opening.id)
    setSelling(false)
    if (r.ok) {
      play('tick', { gain: 0.6, rate: 1.3 })
      pushToast({ tone: 'info', title: t('toast.soldBack.title', { price: openingPriceText(r.data.refund, r.data.currency) ?? fmtAmount(r.data.refund, currentLang(), 2) }), body: t('toast.soldBack.body') })
      onClose()
    } else {
      pushToast({ tone: 'risk', title: packRefusal(r) })
    }
  }

  const reward = opening.reward
  const cosmetic = reward.type === 'cosmetic' ? reward : null
  const blurb = cosmetic ? cosmeticBlurb(cosmetic.cosmeticId) : undefined
  const scrollParts =
    reward.type === 'scrolls'
      ? [
          reward.copy ? t(reward.copy > 1 ? 'crate.copyScroll.other' : 'crate.copyScroll.one', { n: reward.copy }) : '',
          reward.boost ? t(reward.boost > 1 ? 'crate.boostScroll.other' : 'crate.boostScroll.one', { n: reward.boost }) : '',
        ].filter(Boolean)
      : []
  const scrollLabel = scrollParts.length === 2 ? t('crate.scrollJoin', { first: scrollParts[0], second: scrollParts[1] }) : (scrollParts[0] ?? '')

  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[72] flex flex-col items-center justify-center gap-5 bg-black/90 px-4 font-mono text-amber">
      <p className="text-[10px] tracking-[0.4em] text-amber-dim">{opening.gift ? t('crate.header.gift', { pack: upper(packName(opening.packId)) }) : upper(packName(opening.packId))}</p>
      {phase === 'shake' ? (
        <motion.div
          animate={{ rotate: [0, -4, 4, -6, 6, -3, 3, 0], y: [0, -2, 0, -4, 0] }}
          transition={{ duration: rarity === 'relic' ? 0.5 : 0.36, repeat: Infinity }}
          className="relative h-40 w-52"
        >
          <div className="absolute inset-0 rounded-lg border-4 border-amber-dim bg-panel-2 shadow-2xl" />
          <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 bg-amber-dim" />
          <div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-amber-dim" />
          {rarity !== 'common' && <div className="absolute inset-0 animate-pulse rounded-lg" style={{ boxShadow: `0 0 60px 10px ${color}` }} />}
        </motion.div>
      ) : (
        <motion.div
          ref={cardRef}
          initial={{ rotateY: 180, scale: 0.7 }}
          animate={{ rotateY: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 18 }}
          className="w-[min(320px,86vw)] rounded-xl border-2 bg-panel-2 p-5 text-center"
          style={{ borderColor: color, boxShadow: `0 0 50px ${color}55` }}
        >
          <div className="text-[10px] font-bold tracking-[0.35em]" style={{ color }}>
            {upper(rarityLabel(rarity))}
          </div>
          <div className="mt-3 flex justify-center">
            {cosmetic ? <CosmeticGlyph kind={cosmetic.kind} rarity={cosmetic.rarity} size={96} /> : <span className="font-forge text-5xl font-bold">✦</span>}
          </div>
          <div className="mt-3 font-forge text-xl font-bold">{cosmetic ? cosmetic.name : scrollLabel}</div>
          {cosmetic && (
            <div className="mt-1 text-xs text-amber-dim">
              {cosmeticKindLabel(cosmetic.kind)}
              {blurb ? ` · ${blurb}` : ''}
            </div>
          )}
          {cosmetic && (
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-amber-dim">
              {t('crate.serial', { season: cosmetic.season, serial: fmtInt(cosmetic.serial, currentLang()) })} <Info id="inventory.serial" />
            </div>
          )}
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onPointerDown={onClose} className="pressable rounded-md bg-amber px-4 py-2 font-bold text-ink">
              {t('crate.keep')}
            </button>
            {canSell && openingPriceText(opening.buybackAmount, opening.currency) && (
              <span className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={selling}
                  onPointerDown={() => void sell()}
                  className="flex-1 rounded-md border border-line px-4 py-2 text-sm text-amber hover:border-amber-dim disabled:opacity-50"
                >
                  {t('crate.sellBackUntil', { price: openingPriceText(opening.buybackAmount, opening.currency), s: secondsLeft })}
                </button>
                <Info id="packs.buyback" />
              </span>
            )}
          </div>
        </motion.div>
      )}
    </motion.div>,
    document.body,
  )
}

export function Packs() {
  const { t } = useTranslation('packs')
  const catalog = usePackCatalog()
  const openings = usePackOpenings()
  const [active, setActive] = useState<PackOpening | null>(null)
  const [busy, setBusy] = useState(false)
  const packs = catalog?.data ?? null

  const open = async (pack: PackCatalogEntry, currency: PackCurrency) => {
    if (busy) return
    unlockAudio()
    setBusy(true)
    const r = await openPack(pack.id, currency)
    setBusy(false)
    if (!r.ok) {
      pushToast({ tone: 'risk', title: packRefusal(r) })
      play('tick', { gain: 0.4 })
      return
    }
    setActive(r.data.opening)
  }

  const openGift = async () => {
    if (busy) return
    unlockAudio()
    setBusy(true)
    const r = await openGiftPack()
    setBusy(false)
    if (!r.ok) {
      pushToast({ tone: 'risk', title: packRefusal(r) })
      play('tick', { gain: 0.4 })
      return
    }
    setActive(r.data.opening)
  }

  const list = openings?.data ?? []

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('header.kicker')}</p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          <p className="mt-1 max-w-[62ch] text-xs text-amber-dim">{t('header.blurbServer')}</p>
        </header>
        {!packs ? (
          <ServerLine failure={catalog === undefined ? undefined : catalog.failure} />
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
              {packs.map((pack) => (
                <PackCard key={pack.id} pack={pack} busy={busy} onOpen={(p, c) => void open(p, c)} onGift={() => void openGift()} />
              ))}
            </div>

            <section className="mt-4 rounded-lg border border-line bg-panel p-3 text-xs">
              <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
                <span>{t('recent.title')}</span>
                <Info id="packs.gift" />
              </h2>
              {openings?.failure ? (
                <ServerLine failure={openings.failure} className="border-0 bg-transparent p-0 text-xs" />
              ) : list.length === 0 ? (
                <p className="text-amber-dim">{openings === undefined ? t('account:server.asking') : t('recent.empty')}</p>
              ) : (
                <ul className="space-y-1">
                  {list.slice(0, 6).map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ background: RARITY_COLOR[o.rarity] }} />
                        {o.reward.type === 'cosmetic' ? o.reward.name : t('recent.scrolls', { copy: o.reward.copy, boost: o.reward.boost })}
                      </span>
                      <span className="text-amber-dim">{t(o.soldBackAt ? 'recent.meta.soldBack' : 'recent.meta', { roll: o.roll.bps, nonce: o.roll.nonce })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
      <AnimatePresence>{active && <Crate key={active.id} opening={active} onClose={() => setActive(null)} />}</AnimatePresence>
    </div>
  )
}
