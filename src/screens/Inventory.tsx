import { useNavigate } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { CosmeticGlyph, RARITY_COLOR } from '../components/cosmetics/CosmeticGlyph'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { KeyboardArt } from '../components/keyboard/KeyboardArt'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { MasterArt } from '../components/keyboard/MasterArt'
import { TIER_LOOK } from '../components/keyboard/tierPalette'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { fmtAmount, fmtKeys } from '@ch/sk-core/core/format'
import { play } from '../fx/audio'
import { emit } from '../fx/particles'
import { COSMETIC_BY_ID, KIND_LABEL, RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'
import { globalLevel } from '@ch/sk-core/rules/forge'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { displayName, fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { mintCostH2O } from '@ch/sk-core/rules/nft'
import { useQuote, useWatchSymbols } from '../store/prices'
import { useGame, type NftInfo } from '../store/store'
import { useTranslation } from '../i18n'
import { useForgeSelection } from './forge/forgeSelection'

type Tab = 'keyboards' | 'master' | 'scrolls' | 'cosmetics'
type Selected = { kind: 'keyboard' | 'master' | 'cosmetic'; id: string } | null

const SOL = ['SOLUSDT']

function sparkAt(target: HTMLElement) {
  const r = target.getBoundingClientRect()
  emit('spark', r.left + r.width / 2, r.top + r.height / 2, 40, 1.3)
}

function ShelfCard({ active, onPick, art, title, sub, badge }: { active: boolean; onPick: () => void; art: ReactNode; title: string; sub: string; badge: string }) {
  return (
    <button
      type="button"
      onPointerDown={() => {
        play('click', { gain: 0.35 })
        onPick()
      }}
      className={`group flex flex-col items-center rounded-t-md border px-3 pb-2 pt-3 text-center transition-colors ${active ? 'border-amber bg-amber/10' : 'border-transparent hover:border-line'}`}
    >
      <span className="flex h-16 items-center justify-center">{art}</span>
      <span className="mt-2 block w-full truncate text-xs font-bold text-amber">{title}</span>
      <span className="block w-full truncate text-[10px] text-amber-dim">{sub}</span>
      <span className="mt-1 rounded-sm border border-line px-1 text-[9px] tracking-wider text-amber-dim">{badge}</span>
      <span aria-hidden="true" className="mt-2 block h-1.5 w-[115%] rounded-sm bg-gradient-to-b from-amber-faint to-panel" />
    </button>
  )
}

function NftLine({ nft }: { nft: NftInfo | null }) {
  const { t } = useTranslation('inventory')
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-amber-dim">{t('nft.form')}</span>
      <span className="flex items-center gap-1.5">
        {nft ? <span className="text-data">{t('nft.core', { address: shortAddress(nft.mint) })}</span> : t('nft.inGameItem')}
        <Info id="inventory.nft" />
      </span>
    </div>
  )
}

function SerialCard({ accent, front, back }: { accent: string; front: ReactNode; back: ReactNode }) {
  const { t } = useTranslation('inventory')
  const [flipped, setFlipped] = useState(false)
  return (
    <div className="[perspective:1200px]">
      <motion.div
        role="button"
        tabIndex={0}
        aria-label={t('card.turnAria')}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        onPointerDown={() => {
          setFlipped((f) => !f)
          play('whoosh', { gain: 0.3 })
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setFlipped((f) => !f)
          }
        }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative h-[330px] cursor-pointer"
      >
        <div className="absolute inset-0 flex flex-col rounded-xl border-2 bg-panel-2 p-4 [backface-visibility:hidden]" style={{ borderColor: accent }}>
          {front}
          <p className="mt-auto text-center text-[10px] tracking-[0.2em] text-amber-faint">{t('card.tapToTurn')}</p>
        </div>
        <div className="absolute inset-0 flex flex-col rounded-xl border-2 bg-panel-2 p-4 text-xs [backface-visibility:hidden] [transform:rotateY(180deg)]" style={{ borderColor: accent }}>
          {back}
        </div>
      </motion.div>
    </div>
  )
}

export function Inventory() {
  const { t } = useTranslation('inventory')
  useWatchSymbols(SOL)
  const sol = useQuote('SOLUSDT')
  const mintH2O = mintCostH2O(DEMO.nft.mintSol, sol?.price ?? DEMO.nft.solUsdFallback, DEMO.nft.h2oUsd, DEMO.nft.marginPct)
  const navigate = useNavigate()
  const wallet = useGame((s) => s.wallet)
  const keyboards = useGame((s) => s.keyboards)
  const masters = useGame((s) => s.masters)
  const cosmetics = useGame((s) => s.cosmetics)
  const scrolls = useGame((s) => s.scrolls)
  const equippedId = useGame((s) => s.equippedId)
  const [tab, setTab] = useState<Tab>('keyboards')
  const [selected, setSelected] = useState<Selected>(null)

  useEffect(() => {
    if (tab === 'keyboards' && keyboards[0]) setSelected({ kind: 'keyboard', id: keyboards[0].id })
    else if (tab === 'master' && masters[0]) setSelected({ kind: 'master', id: masters[0].id })
    else if (tab === 'cosmetics' && cosmetics[0]) setSelected({ kind: 'cosmetic', id: cosmetics[0].id })
    else setSelected(null)
  }, [tab]) // the first item is selected only when the tab changes

  const forgeIt = (kind: 'keyboard' | 'master', id: string) => {
    useForgeSelection.getState().select(kind, id)
    void navigate({ to: '/forge' })
  }

  const tabs: Array<[Tab, string, number]> = [
    ['keyboards', 'tabs.keyboards', keyboards.length],
    ['master', 'tabs.master', masters.length],
    ['scrolls', 'tabs.scrolls', scrolls.copy + scrolls.boost + scrolls.copyNft + scrolls.boostNft],
    ['cosmetics', 'tabs.cosmetics', cosmetics.length],
  ]

  const kb = selected?.kind === 'keyboard' ? keyboards.find((k) => k.id === selected.id) : undefined
  const master = selected?.kind === 'master' ? masters.find((m) => m.id === selected.id) : undefined
  const cosmetic = selected?.kind === 'cosmetic' ? cosmetics.find((c) => c.id === selected.id) : undefined
  const cosmeticDef = cosmetic ? COSMETIC_BY_ID[cosmetic.defId] : undefined

  let detail: ReactNode = <p className="text-xs text-amber-dim">{t('detail.empty')}</p>
  if (kb) {
    detail = (
      <SerialCard
        accent={TIER_LOOK[kb.tier].caseEdge}
        front={
          <>
            <KeyboardArt tier={kb.tier} legend={kb.legend} alive={false} />
            <div className="mt-3 text-center font-forge text-base font-bold">{displayName(kb)}</div>
            <div className="text-center text-[11px] text-amber-dim">
              {t('keyboard.subtitle', { leverage: fmtLeverage(leverageOf(kb.tier, kb.plus)), level: globalLevel(kb), describe: TIER_LOOK[kb.tier].describe })}
            </div>
          </>
        }
        back={
          <div className="flex h-full flex-col gap-2">
            <div className="text-center font-forge text-2xl font-bold">
              {t('serial.title', { season: kb.season, serial: kb.serial.toLocaleString('en-US') })}
            </div>
            <div className="flex justify-center">
              <Info id="inventory.serial" />
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-amber-dim">
                  {t('keyboard.history')} <Info id="inventory.history" />
                </span>
                <span>{t('keyboard.positions', { count: kb.positions })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-dim">{t('keyboard.bestRank')}</span>
                <span>{kb.bestRank ? t('keyboard.bestRankValue', { rank: kb.bestRank }) : t('keyboard.noneYet')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-dim">{t('keyboard.seasonsWon')}</span>
                <span>{t('keyboard.noneYet')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-amber-dim">
                  {t('keyboard.governanceWeight')} {kb.legend ? <Info id="legend.weight" /> : <Info id="inventory.weight" />}
                </span>
                <span>{fmtKeys(kb.keysSpent, 4)}</span>
              </div>
              <NftLine nft={kb.nft} />
            </div>
          </div>
        }
      />
    )
  } else if (master) {
    detail = (
      <SerialCard
        accent={TIER_LOOK[master.tier].caseEdge}
        front={
          <>
            <div className="mx-auto w-44">
              <MasterArt tier={master.tier} />
            </div>
            <div className="mt-3 text-center font-forge text-base font-bold">
              {t('master.title', { tier: tierName(master.tier), plus: master.plus })}
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-dim">
              {t('master.caps', { level: globalLevel(master) })} <Info id="forge.master" />
            </div>
          </>
        }
        back={
          <div className="flex h-full flex-col gap-2">
            <div className="text-center font-forge text-2xl font-bold">
              {t('serial.title', { season: master.season, serial: master.serial.toLocaleString('en-US') })}
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-amber-dim">
                  {t('master.keysSpent')} <Info id="inventory.weight" />
                </span>
                <span>{fmtKeys(master.keysSpent, 4)}</span>
              </div>
              <NftLine nft={master.nft} />
            </div>
          </div>
        }
      />
    )
  } else if (cosmetic && cosmeticDef) {
    detail = (
      <SerialCard
        accent={RARITY_COLOR[cosmeticDef.rarity]}
        front={
          <>
            <div className="mt-4 flex justify-center">
              <CosmeticGlyph kind={cosmeticDef.kind} rarity={cosmeticDef.rarity} size={120} />
            </div>
            <div className="mt-3 text-center font-forge text-lg font-bold">{cosmeticDef.name}</div>
            <div className="text-center text-[11px]" style={{ color: RARITY_COLOR[cosmeticDef.rarity] }}>
              {t('cosmetic.subtitle', { rarity: RARITY_LABEL[cosmeticDef.rarity], kind: KIND_LABEL[cosmeticDef.kind] })}
            </div>
            <div className="mt-1 text-center text-[11px] text-amber-dim">{cosmeticDef.blurb}</div>
          </>
        }
        back={
          <div className="flex h-full flex-col gap-2">
            <div className="text-center font-forge text-2xl font-bold">
              {t('serial.title', { season: cosmetic.season, serial: cosmetic.serial.toLocaleString('en-US') })}
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-amber-dim">
                  {t('cosmetic.source')} <Info id="inventory.cosmetics" />
                </span>
                <span>{t(cosmetic.source === 'gift' ? 'cosmetic.source.gift' : cosmetic.source === 'streak' ? 'cosmetic.source.streak' : cosmetic.source === 'merge-fall' ? 'cosmetic.source.mergeFall' : cosmetic.source === 'arena' ? 'cosmetic.source.arena' : 'cosmetic.source.pack')}</span>
              </div>
              <NftLine nft={cosmetic.nft} />
            </div>
          </div>
        }
      />
    )
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1300px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('header.eyebrow')}</p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
          </div>
          <p className="flex max-w-[52ch] items-center gap-2 text-[11px] text-amber-dim">
            {t('header.note')} <Info id="inventory.nft" />
          </p>
        </header>

        {!wallet ? (
          <p className="rounded-lg border border-line bg-panel p-4 text-sm text-amber-dim">{t('noWallet')}</p>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
              {tabs.map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onPointerDown={() => setTab(id)}
                  className={`rounded-sm border px-3 py-1.5 text-[11px] tracking-[0.15em] ${tab === id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim hover:border-amber-dim'}`}
                >
                  {t('tabs.label', { label: t(label), count })}
                </button>
              ))}
              <span className="ml-auto self-center">
                <Info id={tab === 'cosmetics' ? 'inventory.cosmetics' : 'inventory.slots'} />
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
              <section className="rounded-lg border border-line bg-panel p-3">
                {tab === 'keyboards' && (
                  <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 xl:grid-cols-4">
                    {keyboards.map((k) => (
                      <ShelfCard
                        key={k.id}
                        active={kb?.id === k.id}
                        onPick={() => setSelected({ kind: 'keyboard', id: k.id })}
                        art={<KeyboardIcon tier={k.tier} size={72} />}
                        title={t('shelf.itemTitle', { tier: tierName(k.tier), plus: k.plus })}
                        sub={`${fmtLeverage(leverageOf(k.tier, k.plus))}${k.id === equippedId ? t('shelf.equippedSuffix') : ''}`}
                        badge={k.trialEndsAt != null ? t('badge.trial') : k.nft ? t('badge.coreNft') : t('badge.inGame')}
                      />
                    ))}
                  </div>
                )}
                {tab === 'master' && (
                  <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 xl:grid-cols-4">
                    {masters.map((m) => (
                      <ShelfCard
                        key={m.id}
                        active={master?.id === m.id}
                        onPick={() => setSelected({ kind: 'master', id: m.id })}
                        art={
                          <span className="block w-12">
                            <MasterArt tier={m.tier} />
                          </span>
                        }
                        title={t('shelf.itemTitle', { tier: tierName(m.tier), plus: m.plus })}
                        sub={t('shelf.level', { level: globalLevel(m) })}
                        badge={m.nft ? t('badge.coreNft') : t('badge.inGame')}
                      />
                    ))}
                  </div>
                )}
                {tab === 'scrolls' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        ['copy', t('scroll.copy.name'), t('scroll.copy.blurb'), scrolls.copy, scrolls.copyNft],
                        ['boost', t('scroll.boost.name'), t('scroll.boost.blurb'), scrolls.boost, scrolls.boostNft],
                      ] as const
                    ).map(([id, name, blurb, plain, nft]) => (
                      <div key={id} className="rounded-md border border-line bg-panel-2 p-3 text-xs">
                        <div className="flex items-center gap-1.5 font-forge text-base font-bold">
                          {name} {id === 'copy' ? <Info id="forge.copy" /> : <Info id="forge.boost" />}
                        </div>
                        <p className="text-[11px] text-amber-dim">{blurb}</p>
                        <p className="mt-2 tabular-nums">
                          {t('scroll.counts', { plain, nft })}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={plain < 1}
                            onPointerDown={(e) => {
                              const target = e.currentTarget
                              if (!useGame.getState().convertScroll(id, mintH2O)) {
                                pushToast({ tone: 'risk', title: t('toast.convertNeeds', { cost: fmtAmount(mintH2O, 1) }) })
                                return
                              }
                              play('stamp')
                              play('chime', { gain: 0.5 })
                              sparkAt(target)
                              pushToast({ tone: 'good', title: t('toast.scrollMinted', { name }), body: t('toast.mintPaid', { cost: fmtAmount(mintH2O, 1) }) })
                            }}
                            className="flex items-center gap-1.5 rounded-sm border border-line px-2 py-1 text-amber hover:border-amber-dim disabled:opacity-40"
                          >
                            {t('scroll.convert', { cost: fmtAmount(mintH2O, 1) })}
                          </button>
                          <Info id="inventory.nft" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {tab === 'cosmetics' &&
                  (cosmetics.length === 0 ? (
                    <p className="text-xs text-amber-dim">{t('cosmetics.empty')}</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 xl:grid-cols-4">
                      {cosmetics.map((c) => {
                        const def = COSMETIC_BY_ID[c.defId]
                        return (
                          <ShelfCard
                            key={c.id}
                            active={cosmetic?.id === c.id}
                            onPick={() => setSelected({ kind: 'cosmetic', id: c.id })}
                            art={<CosmeticGlyph kind={def.kind} rarity={def.rarity} size={56} />}
                            title={def.name}
                            sub={t('shelf.cosmeticSub', { rarity: RARITY_LABEL[def.rarity], serial: c.serial.toLocaleString('en-US') })}
                            badge={c.nft ? t('badge.coreNft') : t('badge.inGame')}
                          />
                        )
                      })}
                    </div>
                  ))}
              </section>

              <aside className="flex flex-col gap-3">
                {detail}
                {kb && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {kb.trialEndsAt == null && kb.id !== equippedId && (
                      <button type="button" onPointerDown={() => useGame.getState().equip(kb.id)} className="rounded-sm border border-line px-3 py-1.5 text-amber hover:border-amber-dim">
                        {t('action.equip')}
                      </button>
                    )}
                    {kb.trialEndsAt == null && (
                      <button type="button" onPointerDown={() => forgeIt('keyboard', kb.id)} className="rounded-sm border border-amber bg-amber/10 px-3 py-1.5 font-bold text-amber">
                        {t('action.forgeIt')}
                      </button>
                    )}
                    {kb.trialEndsAt != null && <p className="text-amber-dim">{t('keyboard.trialNote')}</p>}
                  </div>
                )}
                {master && (
                  <button type="button" onPointerDown={() => forgeIt('master', master.id)} className="self-start rounded-sm border border-amber bg-amber/10 px-3 py-1.5 text-xs font-bold text-amber">
                    {t('action.forgeIt')}
                  </button>
                )}
                {cosmetic && !cosmetic.nft && (
                  <span className="flex items-center gap-2 self-start">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      const target = e.currentTarget
                      if (!useGame.getState().convertCosmetic(cosmetic.id, mintH2O, clock.now())) {
                        pushToast({ tone: 'risk', title: t('toast.convertNeeds', { cost: fmtAmount(mintH2O, 1) }) })
                        return
                      }
                      play('stamp')
                      play('chime', { gain: 0.6 })
                      sparkAt(target)
                      pushToast({ tone: 'good', title: t('toast.cosmeticMinted'), body: t('toast.mintPaid', { cost: fmtAmount(mintH2O, 1) }) })
                    }}
                    className="flex items-center gap-2 self-start rounded-sm border border-amber bg-amber/10 px-3 py-1.5 text-xs font-bold text-amber"
                  >
                    {t('cosmetic.convert', { cost: fmtAmount(mintH2O, 1) })}
                  </button>
                  <Info id="inventory.nft" />
                  </span>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
