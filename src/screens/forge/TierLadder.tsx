import { Info } from '../../components/info/Info'
import { KeyboardArt } from '../../components/keyboard/KeyboardArt'
import { TIER_LOOK } from '../../components/keyboard/tierPalette'
import { TIERS, fmtLeverage, type Tier } from '../../sim/keyboard'
import { useGame } from '../../store/store'

// Where each band sits against real exchanges.
const REAL_WORLD: Partial<Record<Tier, string>> = {
  standard: 'Entry level',
  'ancient-legendary': '50x is Hyperliquid’s cap',
  primal: '125x is the Binance, OKX and Bitget cap',
  pal: 'Jupiter Perps’ cap',
}

// All seven tiers side by side: one silhouette, the material and light change.
export function TierLadder() {
  const keyboard = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId && k.trialEndsAt == null) ?? s.keyboards.find((k) => k.trialEndsAt == null))
  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-amber-dim">
        <span>THE LADDER · 2,490 LEVELS FROM 1x TO 250x</span>
        <Info id="terminal.leverage" />
      </h2>
      <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {TIERS.map((t) => (
          <li key={t.id} className={`flex flex-col rounded-md border p-2 ${keyboard?.tier === t.id ? 'border-amber bg-amber/10' : 'border-line'}`}>
            <KeyboardArt tier={t.id} alive={false} />
            <div className="mt-1.5 text-[11px] font-bold">{t.name}</div>
            <div className="text-[10px] tabular-nums text-amber-dim">
              {t.id === 'pal' ? '250.0x · no + levels' : `${fmtLeverage(t.from)}–${fmtLeverage(t.to)} · ${t.levels.toLocaleString('en-US')} levels`}
            </div>
            <div className="mt-1 text-[10px] leading-snug text-amber-faint">{TIER_LOOK[t.id].describe}</div>
            {REAL_WORLD[t.id] && <div className="mt-1 text-[10px] text-data-dim">{REAL_WORLD[t.id]}</div>}
            {keyboard?.tier === t.id && <div className="mt-auto pt-1 text-[10px] font-bold text-amber">your keyboard</div>}
          </li>
        ))}
      </ol>
    </section>
  )
}
