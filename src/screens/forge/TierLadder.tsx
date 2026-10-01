import { Info } from '../../components/info/Info'
import { KeyboardArt } from '../../components/keyboard/KeyboardArt'
import { TIER_LOOK } from '../../components/keyboard/tierPalette'
import { useTranslation } from '../../i18n'
import { TIERS, fmtLeverage, type Tier } from '@ch/sk-core/rules/keyboard'
import { useGame } from '../../store/store'

// Where each band sits against real exchanges (i18n keys in the `forge` namespace).
const REAL_WORLD: Partial<Record<Tier, string>> = {
  standard: 'ladder.real.standard',
  'ancient-legendary': 'ladder.real.ancientLegendary',
  primal: 'ladder.real.primal',
  pal: 'ladder.real.pal',
}

// All seven tiers side by side: one silhouette, the material and light change.
export function TierLadder() {
  const { t } = useTranslation('forge')
  const keyboard = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId && k.trialEndsAt == null) ?? s.keyboards.find((k) => k.trialEndsAt == null))
  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('ladder.title')}</span>
        <Info id="terminal.leverage" />
      </h2>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {TIERS.map((tier) => (
          <li key={tier.id} className={`flex flex-col rounded-md border p-2 ${keyboard?.tier === tier.id ? 'border-amber bg-amber/10' : 'border-line'}`}>
            <KeyboardArt tier={tier.id} alive={false} />
            <div className="mt-1.5 text-[11px] font-bold">{tier.name}</div>
            <div className="text-[10px] tabular-nums text-amber-dim">
              {tier.id === 'pal' ? t('ladder.pal') : t('ladder.range', { from: fmtLeverage(tier.from), to: fmtLeverage(tier.to), levels: tier.levels.toLocaleString('en-US') })}
            </div>
            <div className="mt-1 text-[10px] leading-snug text-amber-faint">{TIER_LOOK[tier.id].describe}</div>
            {REAL_WORLD[tier.id] && <div className="mt-1 text-[10px] text-data-dim">{t(REAL_WORLD[tier.id] ?? '')}</div>}
            {keyboard?.tier === tier.id && <div className="mt-auto pt-1 text-[10px] font-bold text-amber">{t('ladder.yours')}</div>}
          </li>
        ))}
      </ol>
    </section>
  )
}
