import type { ReactNode } from 'react'
import { Info } from '../../components/info/Info'
import { fmtAmount, fmtKeys, fmtUsd } from '../../core/format'
import { play } from '../../fx/audio'
import { globalLevel } from '../../sim/forge'
import { fmtLeverage, leverageOf, tierName } from '../../sim/keyboard'
import type { ForgePreview } from '../../store/forgeRules'
import { useGame } from '../../store/store'
import { useForgeSelection } from './forgeSelection'

function Line({ label, value, have, ok = true, info }: { label: string; value: ReactNode; have?: string; ok?: boolean; info?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
      <span className="flex items-center gap-1.5 text-amber-dim">
        {label} {info}
      </span>
      <span className={`text-right tabular-nums ${ok ? 'text-amber' : 'text-ember'}`}>
        {value}
        {have && <span className="block text-[10px] text-amber-faint">have {have}</span>}
      </span>
    </div>
  )
}

export function Recipe({ pre }: { pre: ForgePreview }) {
  const balances = useGame((s) => s.balances)
  const scrolls = useGame((s) => s.scrolls)
  const master = useGame((s) => s.masters[0] ?? null)
  const keyboards = useGame((s) => s.keyboards)
  const kind = useForgeSelection((s) => s.kind)
  const boost = useForgeSelection((s) => s.boost)
  const material = useForgeSelection((s) => s.material)
  const setBoost = useForgeSelection((s) => s.setBoost)
  const setMaterial = useForgeSelection((s) => s.setMaterial)

  const { item, step, cost } = pre
  if (!item || !step || step.type === 'max') {
    return (
      <section className="rounded-lg border border-line bg-panel p-3 text-xs text-amber-dim">
        {pre.problem ?? 'Pick an item.'}
      </section>
    )
  }

  const copies = keyboards.filter((k) => kind === 'keyboard' && k.id !== item.id && k.tier === item.tier && k.plus === item.plus && k.trialEndsAt == null)
  const copyCount = scrolls.copy + scrolls.copyNft
  const boostCount = scrolls.boost + scrolls.boostNft

  return (
    <section className="flex flex-col rounded-lg border border-line bg-panel p-3 text-xs">
      <h2 className="mb-1 flex items-center justify-between font-forge text-sm font-bold tracking-[0.12em] text-amber">
        <span>RECIPE</span>
        <Info id="forge.recipe" />
      </h2>
      <p className="mb-2 text-[11px] text-amber-dim">
        {step.type === 'level'
          ? `Level: +${step.from.plus} → +${step.to.plus} · ${fmtLeverage(leverageOf(step.from.tier, step.from.plus))} → ${fmtLeverage(leverageOf(step.to.tier, step.to.plus))}${kind === 'master' ? ' on the Master' : ''}`
          : `Transformation: ${tierName(step.from.tier)} → ${tierName(step.to.tier)} · leverage unchanged, counter resets`}
      </p>

      <Line label="gold" value={fmtAmount(cost.gold)} have={fmtAmount(balances.gold, 1)} ok={balances.gold + 1e-9 >= cost.gold} />
      <Line label="Virtual $" value={fmtUsd(cost.usd)} have={fmtUsd(balances.usd)} ok={balances.usd + 1e-9 >= cost.usd} />
      <Line
        label="KEYS"
        value={cost.key > 0 ? fmtKeys(cost.key, 4) : 'none for Standard levels'}
        have={cost.key > 0 ? fmtKeys(balances.key, 4) : undefined}
        ok={balances.key >= cost.key}
        info={<Info id="forge.keys" />}
      />
      {pre.minting && (
        <Line label="Core NFT mint" value={`${fmtAmount(pre.mintH2O, 1)} H2O`} have={fmtAmount(balances.h2o, 1)} ok={balances.h2o + 1e-9 >= pre.mintH2O} info={<Info id="forge.nft" />} />
      )}

      <div className="mt-2 rounded-md border border-line p-2">
        <div className="mb-1 flex items-center justify-between text-amber-dim">
          Same item or Copy Scroll <Info id="forge.copy" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onPointerDown={() => setMaterial('copy')}
            className={`rounded-sm border px-2 py-1 ${material === 'copy' ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
          >
            Copy Scroll ×{copyCount}
          </button>
          {copies.map((c) => (
            <button
              key={c.id}
              type="button"
              onPointerDown={() => setMaterial(c.id)}
              className={`rounded-sm border px-2 py-1 ${material === c.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
            >
              {tierName(c.tier)} +{c.plus} No. {c.serial}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between rounded-md border border-line p-2">
        <span className="flex items-center gap-1.5 text-amber-dim">
          Boost Scroll ×{boostCount} <Info id="forge.boost" />
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={boost}
          onPointerDown={() => {
            setBoost(!boost)
            play('click', { gain: 0.4 })
          }}
          className={`relative h-5 w-10 rounded-full border transition-colors ${boost ? 'border-amber bg-amber/30' : 'border-line bg-ink'}`}
        >
          <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-amber transition-transform ${boost ? 'translate-x-5' : 'translate-x-0.5'}`} />
        </button>
      </div>

      <div className="mt-3 flex items-end justify-between">
        <span className="flex items-center gap-1.5 text-amber-dim">
          Chance of success <Info id="forge.chance" />
        </span>
        <span className={`font-forge text-2xl font-bold ${pre.chance >= 10_000 ? 'text-data' : 'text-amber'}`}>{(pre.chance / 100).toFixed(pre.chance % 100 ? 1 : 0)}%</span>
      </div>
      <p className="mt-1 text-[10px] text-amber-faint">On failure the item never burns. Materials and costs are spent.</p>

      {kind === 'keyboard' && master && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-dim">
          Master {tierName(master.tier)} +{master.plus} caps items at level {globalLevel(master)} <Info id="forge.master" />
        </p>
      )}
      {pre.problem && <p className="mt-2 rounded-sm border border-ember/60 bg-ember/10 px-2 py-1.5 text-[11px] text-ember">{pre.problem}</p>}
    </section>
  )
}
