import type { ReactNode } from 'react'
import { Info } from '../../components/info/Info'
import { fmtAmount, fmtKeys, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { useTranslation } from '../../i18n'
import { globalLevel } from '@ch/sk-core/rules/forge'
import { fmtLeverage, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import type { ForgePreview } from '../../store/forgeRules'
import { useGame } from '../../store/store'
import { useForgeSelection } from './forgeSelection'

function Line({ label, value, have, ok = true, info }: { label: string; value: ReactNode; have?: string; ok?: boolean; info?: ReactNode }) {
  const { t } = useTranslation('forge')
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
      <span className="flex items-center gap-1.5 text-amber-dim">
        {label} {info}
      </span>
      <span className={`text-right tabular-nums ${ok ? 'text-amber' : 'text-ember'}`}>
        {value}
        {have && <span className="block text-[10px] text-amber-faint">{t('recipe.have', { amount: have })}</span>}
      </span>
    </div>
  )
}

export function Recipe({ pre }: { pre: ForgePreview }) {
  const { t } = useTranslation('forge')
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
        {pre.problem ?? t('recipe.pick')}
      </section>
    )
  }

  const copies = keyboards.filter((k) => kind === 'keyboard' && k.id !== item.id && k.tier === item.tier && k.plus === item.plus && k.trialEndsAt == null)
  const copyCount = scrolls.copy + scrolls.copyNft
  const boostCount = scrolls.boost + scrolls.boostNft

  return (
    <section className="flex flex-col rounded-lg border border-line bg-panel p-3 text-xs">
      <h2 className="mb-1 flex items-center justify-between font-forge text-sm font-bold tracking-[0.12em] text-amber">
        <span>{t('recipe.title')}</span>
        <Info id="forge.recipe" />
      </h2>
      <p className="mb-2 text-[11px] text-amber-dim">
        {step.type === 'level'
          ? t(kind === 'master' ? 'recipe.levelMaster' : 'recipe.level', {
              from: step.from.plus,
              to: step.to.plus,
              fromLeverage: fmtLeverage(leverageOf(step.from.tier, step.from.plus)),
              toLeverage: fmtLeverage(leverageOf(step.to.tier, step.to.plus)),
            })
          : t('recipe.transform', { from: tierName(step.from.tier), to: tierName(step.to.tier) })}
      </p>

      <Line label={t('recipe.gold')} value={fmtAmount(cost.gold)} have={fmtAmount(balances.gold, 1)} ok={balances.gold + 1e-9 >= cost.gold} />
      <Line label={t('recipe.usd')} value={fmtUsd(cost.usd)} have={fmtUsd(balances.usd)} ok={balances.usd + 1e-9 >= cost.usd} />
      <Line
        label={t('recipe.keys')}
        value={cost.key > 0 ? fmtKeys(cost.key, 4) : t('recipe.keysNone')}
        have={cost.key > 0 ? fmtKeys(balances.key, 4) : undefined}
        ok={balances.key >= cost.key}
        info={<Info id="forge.keys" />}
      />
      {pre.minting && (
        <Line label={t('recipe.mint')} value={t('recipe.mintValue', { amount: fmtAmount(pre.mintH2O, 1) })} have={fmtAmount(balances.h2o, 1)} ok={balances.h2o + 1e-9 >= pre.mintH2O} info={<Info id="forge.nft" />} />
      )}

      <div className="mt-2 rounded-md border border-line p-2">
        <div className="mb-1 flex items-center justify-between text-amber-dim">
          {t('recipe.material')} <Info id="forge.copy" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onPointerDown={() => setMaterial('copy')}
            className={`rounded-sm border px-2 py-1 ${material === 'copy' ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
          >
            {t('scroll.copy', { n: copyCount })}
          </button>
          {copies.map((c) => (
            <button
              key={c.id}
              type="button"
              onPointerDown={() => setMaterial(c.id)}
              className={`rounded-sm border px-2 py-1 ${material === c.id ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
            >
              {t('recipe.copyItem', { tier: tierName(c.tier), plus: c.plus, serial: c.serial })}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between rounded-md border border-line p-2">
        <span className="flex items-center gap-1.5 text-amber-dim">
          {t('scroll.boost', { n: boostCount })} <Info id="forge.boost" />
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
          {t('recipe.chance')} <Info id="forge.chance" />
        </span>
        <span className={`font-forge text-2xl font-bold ${pre.chance >= 10_000 ? 'text-data' : 'text-amber'}`}>{(pre.chance / 100).toFixed(pre.chance % 100 ? 1 : 0)}%</span>
      </div>
      <p className="mt-1 text-[10px] text-amber-faint">{t('recipe.failNote')}</p>

      {kind === 'keyboard' && master && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-dim">
          {t('recipe.masterCap', { tier: tierName(master.tier), plus: master.plus, level: globalLevel(master) })} <Info id="forge.master" />
        </p>
      )}
      {pre.problem && <p className="mt-2 rounded-sm border border-ember/60 bg-ember/10 px-2 py-1.5 text-[11px] text-ember">{pre.problem}</p>}
    </section>
  )
}
