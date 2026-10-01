import { useId } from 'react'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import { TIER_LOOK } from './tierPalette'
import { palette } from '../../theme/palette'

// Quantum Reforge Master: one oversized keycap. Same tier materials as the keyboard.
export function MasterArt({ tier, className = '' }: { tier: Tier; className?: string }) {
  const look = TIER_LOOK[tier]
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  return (
    <svg viewBox="0 0 220 200" className={`block h-auto w-full ${className}`} role="img" aria-label={`Quantum Reforge Master, ${tier} tier`}>
      <defs>
        <linearGradient id={`side-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={look.caseTop} />
          <stop offset="1" stopColor={look.caseBottom} />
        </linearGradient>
        <filter id={`glow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      {look.glowBase > 0 && <ellipse cx="110" cy="112" rx="92" ry="70" fill={look.glow} opacity={look.glowBase} filter={`url(#glow-${uid})`} />}
      <path d="M30 170 L52 40 Q55 28 68 28 L152 28 Q165 28 168 40 L190 170 Q192 182 180 182 L40 182 Q28 182 30 170 Z" fill={`url(#side-${uid})`} stroke={look.caseEdge} strokeWidth="3" />
      <path d="M62 48 Q64 40 72 40 L148 40 Q156 40 158 48 L166 132 Q167 142 157 142 L63 142 Q53 142 54 132 Z" fill={look.cap} stroke={look.capEdge} strokeWidth="2" />
      <ellipse cx="110" cy="92" rx="30" ry="12" fill="none" stroke={look.legend} strokeWidth="2.5" opacity="0.9" transform="rotate(-18 110 92)" />
      <text x="110" y="104" textAnchor="middle" fontFamily="'Cinzel', serif" fontWeight="700" fontSize="44" fill={look.legend}>
        Q
      </text>
      {(tier === 'legendary' || tier === 'ancient-legendary') && (
        <g stroke={look.glow} strokeWidth={tier === 'ancient-legendary' ? 2.4 : 1.6} strokeLinecap="round">
          <line x1="58" y1="160" x2="120" y2="160" />
          <line x1="128" y1="160" x2="162" y2="160" />
          <line x1="66" y1="170" x2="150" y2="170" opacity="0.7" />
        </g>
      )}
      {tier === 'primal' && <path d="M44 176 L70 150 L84 158 L104 128 L118 140 L140 104" fill="none" stroke={look.glow} strokeWidth="3" className="animate-heartbeat" />}
      {tier === 'pal' && <path d="M30 170 L52 40 Q55 28 68 28 L152 28 Q165 28 168 40 L190 170 Q192 182 180 182 L40 182 Q28 182 30 170 Z" fill="none" stroke={palette.accent} strokeWidth="2" className="animate-ember-flicker" />}
    </svg>
  )
}
