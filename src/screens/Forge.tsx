import { useEffect } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { fmtKeys } from '@ch/sk-core/core/format'
import { useTranslation } from '../i18n'
import { useForgeItems, useForgeLog, useForgePreview, useServerWallet } from '../store/sunucu/ekonomi'
import { Anvil } from './forge/Anvil'
import { Fairness } from './forge/Fairness'
import { ForgeLog } from './forge/ForgeLog'
import { ItemPicker } from './forge/ItemPicker'
import { Recipe } from './forge/Recipe'
import { ServerLine } from './forge/ServerLine'
import { TierLadder } from './forge/TierLadder'
import { useForgeSelection } from './forge/forgeSelection'
import { currentLang } from '../i18n/lang'

// W5: the Quantum Reforge runs on the game server (GET /sk/forge/items, /preview, POST /strike, /log, /seeds). The
// screen picks, previews and strikes; the server rolls, charges and records. Nothing here is computed for the player
// that the server has not said, and no Core NFT mint is drawn (M2 D8).
export function Forge() {
  const { t } = useTranslation('forge')
  const items = useForgeItems()
  const wallet = useServerWallet()
  const log = useForgeLog()
  const data = items?.data ?? null
  const kind = useForgeSelection((s) => s.kind)
  const id = useForgeSelection((s) => s.id)
  const boost = useForgeSelection((s) => s.boost)
  const material = useForgeSelection((s) => s.material)

  // The selection follows the server's list: the first Master when nothing (or something gone) is selected.
  useEffect(() => {
    if (!data) return
    if (id && (data.masters.some((m) => m.id === id) || data.keyboards.some((k) => k.id === id))) return
    const master = data.masters[0]
    if (master) useForgeSelection.getState().select('master', master.id)
  }, [id, data])

  // A Boost Scroll by default whenever the server says one is there; off when none are left.
  const hasBoost = (data?.scrolls.boost ?? 0) > 0
  useEffect(() => {
    useForgeSelection.getState().setBoost(hasBoost)
  }, [hasBoost])

  const item = data ? ((kind === 'master' ? data.masters : data.keyboards).find((k) => k.id === id) ?? null) : null
  // A Master has no identical copies (S2-k): its material is always a Copy Scroll.
  const chosen = kind === 'master' ? 'copy' : material
  const preview = useForgePreview(item?.id ?? null, boost && hasBoost, chosen)
  // The chosen copy left the server's list (spent on a strike, moved, gone): back to a Copy Scroll.
  const copies = preview?.data?.copies
  useEffect(() => {
    if (chosen !== 'copy' && copies && !copies.some((c) => c.id === chosen)) useForgeSelection.getState().setMaterial('copy')
  }, [chosen, copies])
  const keyUnits = wallet?.data?.balances.keyUnits ?? null

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1400px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('header.eyebrow')}</p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('header.title')}</h1>
            <p className="mt-1 max-w-[62ch] text-xs text-amber-dim">{t('header.lead')}</p>
          </div>
          {data && (
            <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
              <span>{t('scroll.copy', { n: data.scrolls.copy })}</span>
              <span>{t('scroll.boost', { n: data.scrolls.boost })}</span>
              {keyUnits != null && <span className="text-data">{fmtKeys(keyUnits, currentLang())}</span>}
              <Info id="forge.recipe" />
            </div>
          )}
        </header>

        {!data ? (
          <ServerLine failure={items === undefined ? undefined : items.failure} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[250px_minmax(0,1fr)_320px]">
            <ItemPicker items={data} />
            <Anvil item={item} kind={kind} preview={preview} log={log?.data ?? null} />
            <Recipe item={item} kind={kind} preview={preview} items={data} wallet={wallet?.data ?? null} />
          </div>
        )}

        <div className="mt-4">
          <TierLadder items={data} />
        </div>

        {data && (
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <Fairness items={data} log={log?.data ?? null} />
            <ForgeLog log={log} />
          </div>
        )}
      </main>
    </div>
  )
}
