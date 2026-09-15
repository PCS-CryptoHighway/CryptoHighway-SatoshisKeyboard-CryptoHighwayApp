import type { CosmeticKind, Rarity } from '../../sim/cosmetics'

export const RARITY_COLOR: Record<Rarity, string> = { common: '#b57a00', rare: '#8cc6d9', epic: '#ff5a1f', relic: '#ffd27a' }

// A simple mark per cosmetic kind, tinted by rarity.
export function CosmeticGlyph({ kind, rarity, size = 48 }: { kind: CosmeticKind; rarity: Rarity; size?: number }) {
  const c = RARITY_COLOR[rarity]
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      {rarity === 'relic' && <circle cx="24" cy="24" r="22" fill={c} opacity="0.16" />}
      {kind === 'keycaps' && (
        <g fill="none" stroke={c} strokeWidth="2.5">
          <rect x="9" y="11" width="30" height="26" rx="5" />
          <rect x="15" y="15" width="18" height="14" rx="3" />
        </g>
      )}
      {kind === 'animation' && <path d="M24 6 L28 20 L42 24 L28 28 L24 42 L20 28 L6 24 L20 20 Z" fill={c} />}
      {kind === 'badge' && <path d="M24 5 L40 14 L40 34 L24 43 L8 34 L8 14 Z" fill="none" stroke={c} strokeWidth="2.5" />}
      {kind === 'frame' && (
        <g fill="none" stroke={c} strokeWidth="2.5">
          <rect x="7" y="7" width="34" height="34" rx="2" />
          <rect x="13" y="13" width="22" height="22" rx="1" strokeDasharray="3 3" />
        </g>
      )}
      {kind === 'pfp' && (
        <g fill="none" stroke={c} strokeWidth="2.5">
          <circle cx="24" cy="24" r="17" />
          <circle cx="24" cy="20" r="6" />
          <path d="M13 36 Q24 26 35 36" />
        </g>
      )}
    </svg>
  )
}
