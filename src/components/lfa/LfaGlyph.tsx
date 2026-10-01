import type { Rarity } from '@ch/sk-core/rules/cosmetics'
import type { LfaBaseId } from '@ch/sk-core/rules/lfa'
import { RARITY_COLOR } from '../cosmetics/CosmeticGlyph'

// One mark per LFA item kind, tinted by rarity.
export function LfaGlyph({ baseId, rarity, size = 44 }: { baseId: LfaBaseId; rarity: Rarity; size?: number }) {
  const c = RARITY_COLOR[rarity]
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="shrink-0">
      {rarity === 'relic' && <circle cx="24" cy="24" r="22" fill={c} opacity="0.16" />}
      {baseId === 'lens' && (
        <g fill="none" stroke={c} strokeWidth="2.5">
          <circle cx="24" cy="24" r="14" />
          <circle cx="24" cy="24" r="6" />
          <path d="M24 4v6M24 38v6M4 24h6M38 24h6" />
        </g>
      )}
      {baseId === 'diode' && (
        <g stroke={c} strokeWidth="2.5">
          <path d="M8 24h12M30 24h10M30 13v22" fill="none" />
          <path d="M20 14v20l10-10z" fill={c} />
          <path d="M36 10l6-4M38 16l6-2" fill="none" />
        </g>
      )}
      {baseId === 'sigil' && (
        <g stroke={c} strokeWidth="2.5">
          <rect x="9" y="9" width="30" height="30" rx="5" fill="none" />
          <path d="M24 15l3 6 6.5 1-4.7 4.4 1.1 6.4L24 29.8l-5.9 3 1.1-6.4-4.7-4.4 6.5-1z" fill={c} strokeWidth="1" />
        </g>
      )}
      {baseId === 'heatsink' && (
        <g fill="none" stroke={c} strokeWidth="2.5">
          <rect x="8" y="31" width="32" height="8" rx="2" />
          <path d="M13 31V13M19 31V8M25 31V13M31 31V8M37 31V14" />
        </g>
      )}
      {baseId === 'scope' && (
        <g fill="none" stroke={c} strokeWidth="2.5">
          <circle cx="24" cy="24" r="15" />
          <path d="M24 5v12M24 31v12M5 24h12M31 24h12" />
          <circle cx="24" cy="24" r="2" fill={c} />
        </g>
      )}
    </svg>
  )
}
