import { useId } from 'react'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import { TIER_LOOK } from './tierPalette'
import { palette } from '../../theme/palette'

const ROWS = [
  [0, 1, 2, 3, 4, 5, 6],
  [0.5, 1.5, 2.5, 3.5, 4.5, 5.5],
  [1, 2, 3, 4, 5],
]

// The keyboard at icon size. Each tier stays readable at 32 px through light and marks, not shape.
export function KeyboardIcon({ tier, size = 32, className = '' }: { tier: Tier; size?: number; className?: string }) {
  const look = TIER_LOOK[tier]
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const lit = look.glowBase > 0
  return (
    <svg viewBox="0 0 40 26" width={size} height={(size * 26) / 40} className={className} role="img" aria-label={`${tier} keyboard`}>
      <defs>
        <filter id={`g-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>
      <rect x="1" y="2" width="38" height="22" rx="4" fill={look.caseBottom} stroke={look.caseEdge} strokeWidth="1.2" />
      {lit && <rect x="4" y="5" width="32" height="13" rx="2" fill={look.glow} opacity={Math.min(0.9, look.glowBase + 0.1)} filter={`url(#g-${uid})`} />}
      {ROWS.map((row, r) =>
        row.map((c) => (
          <rect key={`${r}-${c}`} x={4.2 + c * 4.6} y={5 + r * 4.4} width="3.6" height="3.4" rx="0.8" fill={look.cap} stroke={look.capEdge} strokeWidth="0.5" />
        )),
      )}
      {(tier === 'legendary' || tier === 'ancient-legendary') && (
        <g stroke={look.glow} strokeWidth={tier === 'ancient-legendary' ? 1.1 : 0.7} opacity={tier === 'ancient-legendary' ? 1 : 0.85} strokeLinecap="round">
          <line x1="5" y1="20.6" x2="22" y2="20.6" />
          <line x1="24" y1="20.6" x2="35" y2="20.6" />
        </g>
      )}
      {tier === 'primal' && <path d="M6 23 L11 18 L14 20 L19 13 L22 16 L27 9" fill="none" stroke={look.glow} strokeWidth="1.1" className="animate-heartbeat" />}
      {tier === 'pal' && <rect x="1" y="2" width="38" height="22" rx="4" fill="none" stroke={palette.accent} strokeWidth="0.8" opacity="0.9" className="animate-ember-flicker" />}
    </svg>
  )
}
