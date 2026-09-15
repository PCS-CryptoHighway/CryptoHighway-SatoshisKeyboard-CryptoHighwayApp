import { useEffect } from 'react'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '../config/demo-params'
import { fmtKeys } from '../core/format'
import { play } from '../fx/audio'
import { previewForge } from '../store/forgeRules'
import { useQuote, useWatchSymbols } from '../store/prices'
import { useGame } from '../store/store'
import { Anvil } from './forge/Anvil'
import { Fairness } from './forge/Fairness'
import { ForgeLog } from './forge/ForgeLog'
import { ItemPicker } from './forge/ItemPicker'
import { Recipe } from './forge/Recipe'
import { TierLadder } from './forge/TierLadder'
import { useForgeSelection } from './forge/forgeSelection'

const SOL = ['SOLUSDT']

export function Forge() {
  useWatchSymbols(SOL)
  const sol = useQuote('SOLUSDT')
  const solUsd = sol?.price ?? DEMO.nft.solUsdFallback
  const wallet = useGame((s) => s.wallet)
  const keyboards = useGame((s) => s.keyboards)
  const masters = useGame((s) => s.masters)
  const scrolls = useGame((s) => s.scrolls)
  const balances = useGame((s) => s.balances)
  const positions = useGame((s) => s.positions)
  const kind = useForgeSelection((s) => s.kind)
  const id = useForgeSelection((s) => s.id)
  const boost = useForgeSelection((s) => s.boost)
  const material = useForgeSelection((s) => s.material)

  useEffect(() => {
    if (!useGame.getState().grantForgeKit()) return
    play('chime', { gain: 0.5 })
    pushToast({ tone: 'good', title: 'Forge kit received', body: '1 Boost Scroll and 3 Copy Scrolls (demo). The Master first, then the keyboard.' })
  }, [wallet])

  useEffect(() => {
    if (id && (masters.some((m) => m.id === id) || keyboards.some((k) => k.id === id))) return
    const master = masters[0]
    if (master) useForgeSelection.getState().select('master', master.id)
  }, [id, masters, keyboards])

  // Use a Boost Scroll by default whenever one is available; switch it off when none are left.
  const hasBoost = scrolls.boost + scrolls.boostNft > 0
  useEffect(() => {
    useForgeSelection.getState().setBoost(hasBoost)
  }, [hasBoost])

  const pre = previewForge({ keyboards, masters, scrolls, balances, positions }, { kind, id: id ?? '', boost, material, solUsd })

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1400px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] tracking-[0.35em] text-amber-dim">THE FORGE</p>
            <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">Restore its power</h1>
            <p className="mt-1 max-w-[62ch] text-xs text-amber-dim">The forge doesn’t improve the keyboard. It gives back the power it lost.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <span>Copy Scroll ×{scrolls.copy + scrolls.copyNft}</span>
            <span>Boost Scroll ×{scrolls.boost + scrolls.boostNft}</span>
            <span className="text-data">{fmtKeys(balances.key, 2)}</span>
            <Info id="forge.recipe" />
          </div>
        </header>

        {!wallet ? (
          <p className="rounded-lg border border-line bg-panel p-4 text-sm text-amber-dim">Connect a wallet to get your Standard keyboard and your Quantum Reforge Master.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)_320px]">
            <ItemPicker />
            <Anvil pre={pre} solUsd={solUsd} />
            <Recipe pre={pre} />
          </div>
        )}

        <div className="mt-4">
          <TierLadder />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Fairness />
          <ForgeLog />
        </div>
      </main>
    </div>
  )
}
