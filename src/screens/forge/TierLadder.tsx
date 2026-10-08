import { Info } from '../../components/info/Info'
import { KeyboardArt } from '../../components/keyboard/KeyboardArt'
import { TIER_LOOK } from '../../components/keyboard/tierPalette'
import { useTranslation } from '../../i18n'
import { TIERS, fmtLeverage, type Tier } from '@ch/sk-core/rules/keyboard'
import type { ForgeItems } from '../../api/ekonomi'
import { currentLang } from '../../i18n/lang'
import { fmtInt } from '@ch/sk-core/core/format'

// Where each band sits against real exchanges (i18n keys in the `forge` namespace).
const REAL_WORLD: Partial<Record<Tier, string>> = {
  standard: 'ladder.real.standard',
  'ancient-legendary': 'ladder.real.ancientLegendary',
  primal: 'ladder.real.primal',
  pal: 'ladder.real.pal',
}

// All seven tiers side by side: one silhouette, the material and light change. "Your keyboard" is the server's
// equipped keyboard (not a trial), and nothing is marked while the server has not listed your items.
export function TierLadder({ items }: { items: ForgeItems | null }) {
  const { t } = useTranslation('forge')
  const owned = items?.keyboards.filter((k) => k.trialEndsAt == null && !k.lost) ?? []
  const keyboard = owned.find((k) => k.equipped) ?? owned[0]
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
              {tier.id === 'pal' ? t('ladder.pal') : t('ladder.range', { from: fmtLeverage(tier.from, currentLang()), to: fmtLeverage(tier.to, currentLang()), levels: fmtInt(tier.levels, currentLang()) })}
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
