import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CosmeticGlyph, RARITY_COLOR } from '../components/cosmetics/CosmeticGlyph'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { fmtAmount } from '@ch/sk-core/core/format'
import { t, useTranslation } from '../i18n'
import { play, unlockAudio } from '../fx/audio'
import { emit } from '../fx/particles'
import { COSMETIC_BY_ID, KIND_LABEL, RARITY_LABEL, type Rarity } from '@ch/sk-core/rules/cosmetics'
import { BUYBACK_RATE, PACKS, buybackAmount, type PackCurrency, type PackDef } from '@ch/sk-core/rules/packs'
import { useGame, type PackOpening } from '../store/store'

const CURRENCY_LABEL_KEY: Record<PackCurrency, string> = { gold: 'packs:currency.gold', h2o: 'packs:currency.h2o', keys: 'packs:currency.keys' }

function priceText(amount: number, currency: PackCurrency) {
  return `${fmtAmount(amount, 2)} ${t(CURRENCY_LABEL_KEY[currency])}`
}

function rarityOf(o: PackOpening): Rarity {
  const pack = PACKS.find((p) => p.id === o.packId)!
  return pack.odds.find((r) => r.id === o.oddsId)?.rarity ?? 'common'
}

function PackCard({ pack, onOpen }: { pack: PackDef; onOpen: (pack: PackDef, currency: PackCurrency, gift: boolean) => void }) {
  const { t } = useTranslation('packs')
  const [currency, setCurrency] = useState<PackCurrency>('gold')
  const giftAvailable = useGame((s) => pack.id === 'cosmetic' && !s.giftPackOpened && s.wallet != null)
  return (
    <section className="flex flex-col rounded-lg border-2 border-line bg-panel-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-forge text-xl font-bold text-amber">{pack.name}</h2>
          <p className="mt-0.5 text-xs text-amber-dim">{pack.blurb}</p>
        </div>
        <Info id="packs.currency" />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {(['gold', 'h2o', 'keys'] as const).map((c) => (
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
        <span>{t('card.fees', { fee: priceText(pack.chainFee[currency], currency), buyback: priceText(buybackAmount(pack, currency), currency) })}</span>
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
                {row.label}
              </span>
              <span className="text-amber-dim">{(row.weightBps / 100).toFixed(row.weightBps % 100 ? 1 : 0)}%</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <motion.button
          type="button"
          whileTap={{ y: 3 }}
          onPointerDown={() => onOpen(pack, currency, false)}
          className="flex-1 rounded-md border-2 border-amber bg-amber/10 px-4 py-2.5 font-forge text-sm font-bold tracking-[0.18em] text-amber shadow-[0_5px_0_var(--color-key-shadow)]"
        >
          {t('card.open', { price: priceText(pack.price[currency], currency) })}
        </motion.button>
        {giftAvailable && (
          <span className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ y: 3 }}
              onPointerDown={() => onOpen(pack, 'gold', true)}
              className="rounded-md border-2 border-data px-4 py-2.5 text-sm font-bold text-data shadow-[0_5px_0_var(--color-key-shadow-data)]"
            >
              {t('card.openGift')}
            </motion.button>
            <Info id="packs.gift" />
          </span>
        )}
      </div>
    </section>
  )
}

function Crate({ opening, onClose }: { opening: PackOpening; onClose: () => void }) {
  const { t } = useTranslation('packs')
  const [phase, setPhase] = useState<'shake' | 'reveal'>('shake')
  const cardRef = useRef<HTMLDivElement>(null)
  const current = useGame((s) => s.packOpenings.find((o) => o.id === opening.id) ?? opening)
  const rarity = rarityOf(opening)
  const color = RARITY_COLOR[rarity]
  const pack = PACKS.find((p) => p.id === opening.packId)!
  const refund = opening.gift ? Math.round(DEMO.packs.giftPackValueGold * BUYBACK_RATE * 100) / 100 : buybackAmount(pack, opening.currency)
  const refundCurrency: PackCurrency = opening.gift ? 'gold' : opening.currency
  const revealAt = rarity === 'relic' ? 2_300 : rarity === 'epic' ? 1_500 : 1_100

  useEffect(() => {
    const timers = [0, 240, 520, 820].map((t) => window.setTimeout(() => play('crate', { gain: 0.7, rate: 0.9 + Math.random() * 0.2 }), t))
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
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [opening.id, rarity, revealAt])

  const sell = () => {
    if (useGame.getState().sellBack(opening.id)) {
      play('tick', { gain: 0.6, rate: 1.3 })
      pushToast({ tone: 'info', title: t('toast.soldBack.title', { price: priceText(refund, refundCurrency) }), body: t('toast.soldBack.body') })
      onClose()
    } else {
      pushToast({ tone: 'risk', title: t('toast.sellBackClosed') })
    }
  }

  const cosmetic = current.reward.type === 'cosmetic' ? COSMETIC_BY_ID[current.reward.cosmeticId] : null
  const scrollParts =
    current.reward.type === 'scrolls'
      ? [
          current.reward.copy ? t(current.reward.copy > 1 ? 'crate.copyScroll.other' : 'crate.copyScroll.one', { n: current.reward.copy }) : '',
          current.reward.boost ? t(current.reward.boost > 1 ? 'crate.boostScroll.other' : 'crate.boostScroll.one', { n: current.reward.boost }) : '',
        ].filter(Boolean)
      : []
  const scrollLabel = scrollParts.length === 2 ? t('crate.scrollJoin', { first: scrollParts[0], second: scrollParts[1] }) : (scrollParts[0] ?? '')
  const owned = useGame((s) => (current.reward.type === 'cosmetic' ? s.cosmetics.find((c) => c.id === (current.reward as { ownedId: string }).ownedId) : undefined))

  return createPortal(
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[72] flex flex-col items-center justify-center gap-5 bg-black/90 px-4 font-mono text-amber">
      <p className="text-[10px] tracking-[0.4em] text-amber-dim">{opening.gift ? t('crate.header.gift', { pack: pack.name.toUpperCase() }) : pack.name.toUpperCase()}</p>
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
            {RARITY_LABEL[rarity].toUpperCase()}
          </div>
          <div className="mt-3 flex justify-center">
            {cosmetic ? <CosmeticGlyph kind={cosmetic.kind} rarity={cosmetic.rarity} size={96} /> : <span className="font-forge text-5xl font-bold">✦</span>}
          </div>
          <div className="mt-3 font-forge text-xl font-bold">
            {cosmetic ? cosmetic.name : scrollLabel}
          </div>
          {cosmetic && <div className="mt-1 text-xs text-amber-dim">{KIND_LABEL[cosmetic.kind]} · {cosmetic.blurb}</div>}
          {owned && (
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-amber-dim">
              {t('crate.serial', { season: owned.season, serial: owned.serial.toLocaleString('en-US') })} <Info id="inventory.serial" />
            </div>
          )}
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onPointerDown={onClose} className="pressable rounded-md bg-amber px-4 py-2 font-bold text-ink">
              {t('crate.keep')}
            </button>
            {!current.soldBack && (
              <span className="flex items-center justify-center gap-2">
                <button type="button" onPointerDown={sell} className="flex-1 rounded-md border border-line px-4 py-2 text-sm text-amber hover:border-amber-dim">
                  {t('crate.sellBack', { price: priceText(refund, refundCurrency) })}
                </button>
                <Info id="packs.buyback" />
              </span>
            )}
          </div>
          {opening.forced && <p className="mt-2 text-[10px] text-amber-faint">{t('crate.forced')}</p>}
        </motion.div>
      )}
    </motion.div>,
    document.body,
  )
}

export function Packs() {
  const { t } = useTranslation('packs')
  const wallet = useGame((s) => s.wallet)
  const openings = useGame((s) => s.packOpenings)
  const [active, setActive] = useState<PackOpening | null>(null)

  const open = (pack: PackDef, currency: PackCurrency, gift: boolean) => {
    unlockAudio()
    const res = useGame.getState().openPack({ packId: pack.id, currency, gift, now: clock.now() })
    if (res.status === 'blocked') {
      pushToast({ tone: 'risk', title: res.reason })
      play('tick', { gain: 0.4 })
      return
    }
    setActive(res.opening)
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('header.kicker')}</p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          <p className="mt-1 max-w-[62ch] text-xs text-amber-dim">{t('header.blurb')}</p>
        </header>
        {!wallet && <p className="mb-4 rounded-lg border border-line bg-panel p-3 text-sm text-amber-dim">{t('noWallet')}</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {PACKS.map((pack) => (
            <PackCard key={pack.id} pack={pack} onOpen={open} />
          ))}
        </div>

        <section className="mt-4 rounded-lg border border-line bg-panel p-3 text-xs">
          <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
            <span>{t('recent.title')}</span>
            <Info id="packs.odds" />
          </h2>
          {openings.length === 0 ? (
            <p className="text-amber-dim">{t('recent.empty')}</p>
          ) : (
            <ul className="space-y-1">
              {openings.slice(0, 6).map((o) => {
                const rarity = rarityOf(o)
                const label = o.reward.type === 'cosmetic' ? COSMETIC_BY_ID[o.reward.cosmeticId]?.name : t('recent.scrolls', { copy: o.reward.copy, boost: o.reward.boost })
                return (
                  <li key={o.id} className="flex items-center justify-between gap-2 tabular-nums">
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: RARITY_COLOR[rarity] }} />
                      {label}
                    </span>
                    <span className="text-amber-dim">
                      {t(o.soldBack ? 'recent.meta.soldBack' : 'recent.meta', { roll: o.rollBps, nonce: o.nonce })}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </main>
      <AnimatePresence>{active && <Crate key={active.id} opening={active} onClose={() => setActive(null)} />}</AnimatePresence>
    </div>
  )
}
