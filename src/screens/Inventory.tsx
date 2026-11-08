import { Link, useNavigate } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Info } from '../components/info/Info'
import { KeyboardArt } from '../components/keyboard/KeyboardArt'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { MasterArt } from '../components/keyboard/MasterArt'
import { TIER_LOOK, tierLookLine } from '../components/keyboard/tierPalette'
import { AppBar } from '../components/layout/AppBar'
import { play } from '../fx/audio'
import { globalLevel } from '@ch/sk-core/rules/forge'
import { fmtLeverage, keyboardName, tierName } from '@ch/sk-core/rules/keyboard'
import type { SkKeyboard } from '../api/ekonomi'
import { useCosmeticShelf, useForgeItems } from '../store/sunucu/ekonomi'
import { CosmeticGlyph, RARITY_COLOR } from '../components/cosmetics/CosmeticGlyph'
import { useTranslation } from '../i18n'
import { useForgeSelection } from './forge/forgeSelection'
import { keyboardNote } from './forge/ItemPicker'
import { ServerLine } from './forge/ServerLine'
import { currentLang } from '../i18n/lang'
import { cosmeticKindLabel } from './cosmeticText'
import { rarityLabel } from './lfa/lfaText'
import { fmtInt } from '@ch/sk-core/core/format'

// W5: the shelf is the game server's (GET /sk/forge/items: keyboards, Masters, scrolls). Nothing on it is an NFT and
// nothing converts into one (M2 D8). Cosmetics come from the player's own items list (CH GET /users/:uid/items,
// SK_COSMETIC rows with the S2-k `sk` view: name, rarity, kind, serial); a variant the catalogue does not know is
// shown by name only.

// The cosmetics tab: asked only while it is open.
function CosmeticShelfTab() {
  const { t } = useTranslation('inventory')
  const shelf = useCosmeticShelf()
  if (!shelf?.data) return <ServerLine failure={shelf === undefined ? undefined : shelf.failure} />
  const items = shelf.data.items
  if (items.length === 0) {
    return (
      <p className="text-xs text-amber-dim">
        {t('cosmetics.empty')}{' '}
        <Link to="/packs" className="text-amber underline-offset-2 hover:underline">
          {t('cosmetics.toPacks')}
        </Link>
      </p>
    )
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((c) => (
          <div key={c.userItemId} data-cosmetic={c.cosmeticId ?? 'unknown'} className="flex flex-col items-center rounded-md border border-line bg-panel-2 px-2 py-3 text-center">
            <span className="flex h-14 items-center justify-center">{c.kind && c.rarity ? <CosmeticGlyph kind={c.kind} rarity={c.rarity} size={48} /> : <span aria-hidden="true" className="font-forge text-3xl text-amber-dim before:content-['✦']" />}</span>
            <span className="mt-2 block w-full truncate text-xs font-bold" style={c.rarity ? { color: RARITY_COLOR[c.rarity] } : undefined}>
              {c.name}
            </span>
            <span className="block w-full text-[10px] leading-tight text-amber-dim">
              {c.rarity && c.kind ? t('cosmetic.subtitle', { rarity: rarityLabel(c.rarity), kind: cosmeticKindLabel(c.kind) }) : t('cosmetics.unknownKind')}
            </span>
            <span className="mt-1 text-[10px] tabular-nums text-amber-faint">{t('cosmetics.serial', { serial: fmtInt(c.serial, currentLang()) })}</span>
          </div>
        ))}
      </div>
      {shelf.data.more && <p className="mt-2 text-[10px] text-amber-faint">{t('cosmetics.more')}</p>}
    </>
  )
}

type Tab = 'keyboards' | 'master' | 'scrolls' | 'cosmetics'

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
      <span aria-hidden="true" className="mt-2 block h-1.5 w-[115%] rounded-sm bg-gradient-to-b from-amber-rule to-panel" />
    </button>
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

function Row({ label, value, info }: { label: string; value: ReactNode; info?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-amber-dim">
        {label} {info}
      </span>
      <span className="text-right">{value}</span>
    </div>
  )
}

export function Inventory() {
  const { t } = useTranslation('inventory')
  const tf = useTranslation('forge').t
  const navigate = useNavigate()
  const items = useForgeItems()
  const data = items?.data ?? null
  const [tab, setTab] = useState<Tab>('keyboards')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const keyboards = data?.keyboards ?? []
  const masters = data?.masters ?? []

  // The first item is selected when the tab changes, and once the server has first listed the shelf.
  const listed = data != null
  useEffect(() => {
    if (tab === 'keyboards') setSelectedId(keyboards[0]?.id ?? null)
    else if (tab === 'master') setSelectedId(masters[0]?.id ?? null)
    else setSelectedId(null)
  }, [tab, listed])

  const forgeIt = (kind: 'keyboard' | 'master', id: string) => {
    useForgeSelection.getState().select(kind, id)
    void navigate({ to: '/forge' })
  }

  const tabs: Array<[Tab, string, number | null]> = [
    ['keyboards', 'tabs.keyboards', keyboards.length],
    ['master', 'tabs.master', masters.length],
    ['scrolls', 'tabs.scrolls', data ? data.scrolls.copy + data.scrolls.boost : 0],
    ['cosmetics', 'tabs.cosmetics', null],
  ]

  const kb: SkKeyboard | undefined = tab === 'keyboards' ? keyboards.find((k) => k.id === selectedId) : undefined
  const master: SkKeyboard | undefined = tab === 'master' ? masters.find((m) => m.id === selectedId) : undefined
  const kbNote = kb ? keyboardNote(kb, tf) : null

  let detail: ReactNode = <p className="text-xs text-amber-dim">{t('detail.empty')}</p>
  if (kb) {
    detail = (
      <SerialCard
        accent={TIER_LOOK[kb.tier].caseEdge}
        front={
          <>
            <KeyboardArt tier={kb.tier} legend={kb.legend} alive={false} />
            <div className="mt-3 text-center font-forge text-base font-bold">{keyboardName(kb.tier, kb.plus)}</div>
            <div className="text-center text-[11px] text-amber-dim">
              {t('keyboard.subtitle', { leverage: fmtLeverage(kb.leverage, currentLang()), level: globalLevel(kb), describe: tierLookLine(kb.tier) })}
            </div>
          </>
        }
        back={
          <div className="flex h-full flex-col gap-2">
            <div className="text-center font-forge text-2xl font-bold">{t('serial.title', { season: kb.season, serial: fmtInt(kb.serial, currentLang()) })}</div>
            <div className="flex justify-center">
              <Info id="inventory.serial" />
            </div>
            <div className="mt-2 space-y-1.5">
              <Row label={t('keyboard.state')} value={kbNote ?? (kb.equipped ? t('keyboard.equipped') : t('keyboard.onShelf'))} />
              {kb.trialEndsAt && <Row label={t('keyboard.trialEnds')} value={`${new Date(kb.trialEndsAt).toISOString().slice(0, 16).replace('T', ' ')} UTC`} />}
              <Row label={t('nft.form')} value={t('nft.inGameItem')} />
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
            <div className="mt-3 text-center font-forge text-base font-bold">{t('master.title', { tier: tierName(master.tier), plus: master.plus })}</div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-dim">
              {t('master.caps', { level: globalLevel(master) })} <Info id="forge.master" />
            </div>
          </>
        }
        back={
          <div className="flex h-full flex-col gap-2">
            <div className="text-center font-forge text-2xl font-bold">{t('serial.title', { season: master.season, serial: fmtInt(master.serial, currentLang()) })}</div>
            <div className="mt-2 space-y-1.5">
              <Row label={t('nft.form')} value={t('nft.inGameItem')} />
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
            {t('header.noteServer')} <Info id="inventory.slots" />
          </p>
        </header>

        {!data ? (
          <ServerLine failure={items === undefined ? undefined : items.failure} />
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
                  {count == null ? t(label) : t('tabs.label', { label: t(label), count })}
                </button>
              ))}
              <span className="ml-auto self-center">
                <Info id={tab === 'cosmetics' ? 'inventory.cosmetics' : 'inventory.slots'} />
              </span>
            </div>

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
              <section className="rounded-lg border border-line bg-panel p-3">
                {tab === 'keyboards' &&
                  (keyboards.length === 0 ? (
                    <p className="text-xs text-amber-dim">{tf('ors:secici.klavyeyok')}</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 xl:grid-cols-4">
                      {keyboards.map((k) => (
                        <ShelfCard
                          key={k.id}
                          active={kb?.id === k.id}
                          onPick={() => setSelectedId(k.id)}
                          art={<KeyboardIcon tier={k.tier} size={72} />}
                          title={t('shelf.itemTitle', { tier: tierName(k.tier), plus: k.plus })}
                          sub={`${fmtLeverage(k.leverage, currentLang())}${k.equipped ? t('shelf.equippedSuffix') : ''}`}
                          badge={k.trialEndsAt != null ? t('badge.trial') : t('badge.inGame')}
                        />
                      ))}
                    </div>
                  ))}
                {tab === 'master' &&
                  (masters.length === 0 ? (
                    <p className="text-xs text-amber-dim">{tf('picker.master.none')}</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 xl:grid-cols-4">
                      {masters.map((m) => (
                        <ShelfCard
                          key={m.id}
                          active={master?.id === m.id}
                          onPick={() => setSelectedId(m.id)}
                          art={
                            <span className="block w-12">
                              <MasterArt tier={m.tier} />
                            </span>
                          }
                          title={t('shelf.itemTitle', { tier: tierName(m.tier), plus: m.plus })}
                          sub={t('shelf.level', { level: globalLevel(m) })}
                          badge={t('badge.inGame')}
                        />
                      ))}
                    </div>
                  ))}
                {tab === 'scrolls' && (
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                    {(
                      [
                        ['copy', t('scroll.copy.name'), t('scroll.copy.blurb'), data.scrolls.copy],
                        ['boost', t('scroll.boost.name'), t('scroll.boost.blurb'), data.scrolls.boost],
                      ] as const
                    ).map(([id, name, blurb, n]) => (
                      <div key={id} className="rounded-md border border-line bg-panel-2 p-3 text-xs">
                        <div className="flex items-center gap-1.5 font-forge text-base font-bold">
                          {name} {id === 'copy' ? <Info id="forge.copy" /> : <Info id="forge.boost" />}
                        </div>
                        <p className="text-[11px] text-amber-dim">{blurb}</p>
                        <p className="mt-2 tabular-nums">{t('scroll.countServer', { n })}</p>
                      </div>
                    ))}
                  </div>
                )}
                {tab === 'cosmetics' && <CosmeticShelfTab />}
              </section>

              <aside className="flex flex-col gap-3">
                {detail}
                {kb && kbNote == null && (
                  <button type="button" onPointerDown={() => forgeIt('keyboard', kb.id)} className="self-start rounded-sm border border-amber bg-amber/10 px-3 py-1.5 text-xs font-bold text-amber">
                    {t('action.forgeIt')}
                  </button>
                )}
                {kb && kb.trialEndsAt != null && <p className="text-xs text-amber-dim">{t('keyboard.trialNote')}</p>}
                {master && (
                  <button type="button" onPointerDown={() => forgeIt('master', master.id)} className="self-start rounded-sm border border-amber bg-amber/10 px-3 py-1.5 text-xs font-bold text-amber">
                    {t('action.forgeIt')}
                  </button>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
