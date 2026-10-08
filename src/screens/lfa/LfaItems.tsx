import { useState } from 'react'
import { MINT_ON_SERVER } from '../../api/config'
import { useTranslation } from '../../i18n'
import { msg } from '../../i18n/msg'
import { RARITY_COLOR } from '../../components/cosmetics/CosmeticGlyph'
import { pushToast } from '../../components/fx/toastStore'
import { Info } from '../../components/info/Info'
import { LfaGlyph } from '../../components/lfa/LfaGlyph'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../../core/clock'
import { fmtAmount, fmtInt, fmtPercent } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emitAt } from '../../fx/particles'
import { RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { LFA_AFFIXES, LFA_BASE_BY_ID, LFA_MAX_PLUS, affixValue, passiveValue, plusChanceBps, plusCostGold, reforgeCostGold, type LfaItemStats } from '@ch/sk-core/rules/lfa'
import { mintCostH2O } from '@ch/sk-core/rules/nft'
import { useQuote, useWatchSymbols } from '../../store/prices'
import { useGame, type LfaItem } from '../../store/store'
import { currentLang } from '../../i18n/lang'

const SOL = ['SOLUSDT']
const NONE: string[] = []

export function itemName(it: Pick<LfaItem, 'baseId' | 'plus'>): string {
  return `${LFA_BASE_BY_ID[it.baseId].name}${it.plus > 0 ? ` +${it.plus}` : ''}`
}

export function passiveText(it: LfaItemStats): string {
  const p = LFA_BASE_BY_ID[it.baseId].passive
  const v = passiveValue(it)
  return `${p.unit === 'ms' ? `+${fmtInt(v, currentLang())} ms` : `+${fmtPercent(v, currentLang(), { min: 0, max: 2 })}`} ${p.label}`
}

export function affixText(it: LfaItemStats): string {
  const a = LFA_AFFIXES[it.affix]
  const v = affixValue(it)
  return `${a.unit === 'ms' ? `+${fmtInt(v, currentLang())} ms` : `+${fmtPercent(v, currentLang(), { min: 0, max: 2 })}`} ${a.label}`
}

// Loadout, the item shelf and what can be done to an item: equip, +, reforge, convert.
export function LfaItems() {
  const { t } = useTranslation('lfk')
  const items = useGame((s) => s.lfa.items)
  const loadout = useGame((s) => s.lfa.loadout)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // The SOL price only prices a mint (KARAR 76: none while the server mints nothing).
  useWatchSymbols(MINT_ON_SERVER ? SOL : NONE)
  const sol = useQuote('SOLUSDT')
  const mintH2O = mintCostH2O(DEMO.nft.mintSol, sol?.price ?? DEMO.nft.solUsdFallback, DEMO.nft.h2oUsd, DEMO.nft.marginPct)
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null

  const equip = (it: LfaItem) => {
    const free = loadout.indexOf(null)
    useGame.getState().equipLfa(free >= 0 ? free : 0, it.id)
    play('click', { gain: 0.5 })
  }

  const plus = (it: LfaItem, target: Element | null) => {
    const r = useGame.getState().plusLfa(it.id)
    if (r.status === 'no-gold') {
      pushToast({ tone: 'risk', title: msg('lfk:toast.plusNoGold', { gold: fmtInt(plusCostGold(it.plus), currentLang()) }) })
      return
    }
    if (r.status !== 'success' && r.status !== 'fail') return
    play('hammer', { gain: 0.6 })
    if (r.status === 'success') {
      play('stamp', { gain: 0.6 })
      emitAt(target, 'spark', 36, 1.2)
      pushToast({ tone: 'good', title: `${LFA_BASE_BY_ID[it.baseId].name} +${it.plus + 1}`, body: msg('lfk:toast.plusOkBody', { roll: fmtInt(r.rollBps, currentLang()), chance: fmtInt(r.chanceBps, currentLang()) }) })
    } else {
      play('hiss', { gain: 0.4 })
      emitAt(target, 'steam', 14, 0.8)
      pushToast({ tone: 'info', title: msg('lfk:toast.plusFail'), body: msg('lfk:toast.plusFailBody', { roll: fmtInt(r.rollBps, currentLang()), chance: fmtInt(r.chanceBps, currentLang()), plus: it.plus }) })
    }
  }

  const reforge = (it: LfaItem, target: Element | null) => {
    const r = useGame.getState().reforgeLfa(it.id)
    if (r === 'no-gold') {
      pushToast({ tone: 'risk', title: msg('lfk:toast.reforgeNoGold', { gold: fmtInt(reforgeCostGold(it.rarity), currentLang()) }) })
      return
    }
    if (r !== 'ok') return
    const after = useGame.getState().lfa.items.find((i) => i.id === it.id)
    play('hammer', { gain: 0.5, rate: 1.2 })
    emitAt(target, 'ember', 24, 1)
    if (after) pushToast({ tone: 'good', title: msg('lfk:toast.reforged'), body: msg('lfk:toast.reforgedBody', { affix: affixText(after) }) })
  }

  const convert = (it: LfaItem, target: Element | null) => {
    if (!useGame.getState().convertLfa(it.id, mintH2O, clock.now())) {
      pushToast({ tone: 'risk', title: msg('lfk:toast.convertNoH2O', { h2o: fmtAmount(mintH2O, currentLang(), 1) }) })
      return
    }
    play('stamp')
    play('chime', { gain: 0.6 })
    emitAt(target, 'spark', 30, 1)
    pushToast({ tone: 'good', title: msg('lfk:toast.minted'), body: msg('lfk:toast.mintedBody', { h2o: fmtAmount(mintH2O, currentLang(), 1) }) })
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs">
      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('items.loadout')} <Info id="lfa.items" />
      </p>
      <ul className="grid gap-1.5">
        {loadout.map((id, slot) => {
          const it = items.find((i) => i.id === id)
          return (
            <li key={slot} className="flex items-center gap-2 rounded-md border border-line px-2 py-1.5">
              <kbd className="grid h-6 w-6 shrink-0 place-items-center rounded-sm border border-amber-dim font-mono text-[11px] font-bold text-amber">{slot + 1}</kbd>
              {it ? (
                <>
                  <LfaGlyph baseId={it.baseId} rarity={it.rarity} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-amber">{itemName(it)}</span>
                    <span className="block truncate text-[10px] text-amber-dim">
                      {LFA_BASE_BY_ID[it.baseId].active.name} · {passiveText(it)}
                    </span>
                  </span>
                  <button type="button" aria-label={t('items.unequip')} onPointerDown={() => useGame.getState().equipLfa(slot, null)} className="px-1 text-amber-dim hover:text-amber">
                    ✕
                  </button>
                </>
              ) : (
                <span className="text-amber-faint">{t('items.emptySlot')}</span>
              )}
            </li>
          )
        })}
      </ul>

      <p className="mb-1 mt-3 flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
        {t('items.yours', { count: items.length })} <Info id="lfa.drops" />
      </p>
      {items.length === 0 ? (
        <p className="text-amber-dim">{t('items.empty')}</p>
      ) : (
        <ul className="max-h-[210px] space-y-1 overflow-y-auto pr-1">
          {items.map((it) => (
            <li key={it.id}>
              <button
                type="button"
                onPointerDown={() => setSelectedId(it.id)}
                className={`flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left ${selected?.id === it.id ? 'border-amber bg-amber/10' : 'border-transparent hover:border-line'}`}
              >
                <LfaGlyph baseId={it.baseId} rarity={it.rarity} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-amber">{itemName(it)}</span>
                  <span className="block text-[10px]" style={{ color: RARITY_COLOR[it.rarity] }}>
                    {t('items.meta', { rarity: RARITY_LABEL[it.rarity], serial: fmtInt(it.serial, currentLang()) })}
                    {MINT_ON_SERVER && it.nft ? ` · ${t('items.coreNft')}` : ''}
                  </span>
                </span>
                {loadout.includes(it.id) && <span className="text-[9px] tracking-[0.15em] text-data">{t('items.equipped')}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && (
        <div className="mt-2 rounded-md border border-line p-2.5">
          <div className="flex items-center gap-2.5">
            <LfaGlyph baseId={selected.baseId} rarity={selected.rarity} size={46} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-amber">{itemName(selected)}</p>
              <p className="text-[11px]" style={{ color: RARITY_COLOR[selected.rarity] }}>
                {t('detail.meta', { rarity: RARITY_LABEL[selected.rarity], season: selected.season, serial: fmtInt(selected.serial, currentLang()) })}
              </p>
            </div>
          </div>
          <dl className="mt-2 space-y-1">
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('detail.passive')} <Info id="lfa.items" />
              </dt>
              <dd className="text-right">{passiveText(selected)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('detail.active')} <Info id="lfa.powers" />
              </dt>
              <dd className="text-right">
                <b className="text-amber">{LFA_BASE_BY_ID[selected.baseId].active.name}</b>: {LFA_BASE_BY_ID[selected.baseId].active.describe}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-1 text-amber-dim">
                {t('detail.secondary')} <Info id="lfa.reforge" />
              </dt>
              <dd className="text-right">{affixText(selected)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-amber-dim">{t('detail.form')}</dt>
              <dd className="text-right">{MINT_ON_SERVER && selected.nft ? <span className="text-data">{t('detail.coreNftMint', { mint: shortAddress(selected.nft.mint) })}</span> : t('detail.inGame')}</dd>
            </div>
          </dl>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button type="button" disabled={loadout.includes(selected.id)} onPointerDown={() => equip(selected)} className="pressable rounded-sm border border-line px-2 py-1.5 text-amber disabled:opacity-40">
              {loadout.includes(selected.id) ? t('detail.equipped') : t('detail.equip')}
            </button>
            <button
              type="button"
              disabled={selected.plus >= LFA_MAX_PLUS}
              onPointerDown={(e) => plus(selected, e.currentTarget)}
              className="pressable rounded-sm border border-amber bg-amber/10 px-2 py-1.5 font-bold text-amber disabled:opacity-40"
            >
              {selected.plus >= LFA_MAX_PLUS ? t('detail.atMax') : t('detail.plus', { next: selected.plus + 1, gold: fmtInt(plusCostGold(selected.plus), currentLang()), pct: plusChanceBps(selected.plus) / 100 })}
            </button>
            <button type="button" onPointerDown={(e) => reforge(selected, e.currentTarget)} className={`pressable rounded-sm border border-line px-2 py-1.5 text-amber ${MINT_ON_SERVER ? '' : 'col-span-2'}`}>
              {t('detail.reforge', { gold: fmtInt(reforgeCostGold(selected.rarity), currentLang()) })}
            </button>
            {MINT_ON_SERVER && (
              <button type="button" disabled={selected.nft != null} onPointerDown={(e) => convert(selected, e.currentTarget)} className="pressable rounded-sm border border-line px-2 py-1.5 text-amber disabled:opacity-40">
                {selected.nft ? t('items.coreNft') : t('detail.toNft', { h2o: fmtAmount(mintH2O, currentLang(), 1) })}
              </button>
            )}
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-amber-dim">
            {t('detail.dice')} <Info id="lfa.plus" /> <Info id="lfa.reforge" /> {MINT_ON_SERVER && <Info id="inventory.nft" />}
          </p>
        </div>
      )}
    </section>
  )
}
