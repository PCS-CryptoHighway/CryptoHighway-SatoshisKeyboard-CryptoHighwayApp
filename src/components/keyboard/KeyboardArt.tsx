import { memo, useEffect, useId, useImperativeHandle, useMemo, useRef, type CSSProperties, type Ref } from 'react'
import { emit } from '../../fx/particles'
import type { Tier } from '@ch/sk-core/rules/keyboard'
import '../../styles/keyboard.css'
import { LEGEND_LOOK, TIER_LOOK, tierLookLine } from './tierPalette'
import { palette } from '../../theme/palette'

export type { Tier }

export type KeyboardApi = {
  flash: (code: string) => void
  keyElement: (code: string) => Element | null
  codeFromTarget: (target: EventTarget | null) => string | null
  // -1 (deep loss) to 1 (strong profit). Written straight to CSS variables, no render.
  setHeat: (heat: number) => void
  pulse: () => void
  element: () => SVGSVGElement | null
}

type KeyDef = { code: string; label: string; w: number }

const letters = (chars: string): KeyDef[] => chars.split('').map((c) => ({ code: `Key${c}`, label: c, w: 1 }))

const ROWS: KeyDef[][] = [
  [
    { code: 'Escape', label: 'esc', w: 1 },
    ...'1234567890'.split('').map((c) => ({ code: `Digit${c}`, label: c, w: 1 })),
    { code: 'Minus', label: '-', w: 1 },
    { code: 'Equal', label: '=', w: 1 },
    { code: 'Backspace', label: 'del', w: 2 },
  ],
  [
    { code: 'Tab', label: 'tab', w: 1.5 },
    ...letters('QWERTYUIOP'),
    { code: 'BracketLeft', label: '[', w: 1 },
    { code: 'BracketRight', label: ']', w: 1 },
    { code: 'Backslash', label: '\\', w: 1.5 },
  ],
  [
    { code: 'CapsLock', label: 'caps', w: 1.75 },
    ...letters('ASDFGHJKL'),
    { code: 'Semicolon', label: ';', w: 1 },
    { code: 'Quote', label: "'", w: 1 },
    { code: 'Enter', label: 'enter', w: 2.25 },
  ],
  [
    { code: 'ShiftLeft', label: 'shift', w: 2.25 },
    ...letters('ZXCVBNM'),
    { code: 'Comma', label: ',', w: 1 },
    { code: 'Period', label: '.', w: 1 },
    { code: 'Slash', label: '/', w: 1 },
    { code: 'ShiftRight', label: 'shift', w: 2.75 },
  ],
  [
    { code: 'ControlLeft', label: 'ctrl', w: 1.25 },
    { code: 'AltLeft', label: 'opt', w: 1.25 },
    { code: 'MetaLeft', label: 'cmd', w: 1.25 },
    { code: 'Space', label: '', w: 6.25 },
    { code: 'MetaRight', label: 'cmd', w: 1.25 },
    { code: 'AltRight', label: 'opt', w: 1.25 },
    { code: 'ArrowLeft', label: '←', w: 1.25 },
    { code: 'ArrowRight', label: '→', w: 1.25 },
  ],
]

const U = 56
const GAP = 6
const PAD = 22
const COLS = 15
const CHIN = 44
const WIDTH = COLS * U + PAD * 2
const KEYS_BOTTOM = PAD + ROWS.length * U
const HEIGHT = KEYS_BOTTOM + PAD + CHIN

// Genesis block fields: the engraved lines of Legendary and Ancient Legendary keyboards.
const ENGRAVED = [
  'nVersion=1  hashPrevBlock=00000000  nTime=1231006505  nBits=0x1d00ffff  nNonce=2083236893',
  'hashMerkleRoot=4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b  reward=50',
]

const CRACKS = [
  'M118 348 L150 300 L138 262 L184 210 L174 168 L212 128',
  'M702 22 L690 72 L732 112 L716 162 L760 214 L748 250',
  'M428 364 L452 322 L438 292 L480 262 L472 232',
]

type PlacedKey = KeyDef & { x: number; y: number; width: number; height: number; cx: number; cy: number }

const PLACED: PlacedKey[] = ROWS.flatMap((row, r) => {
  let units = 0
  return row.map((k) => {
    const x = PAD + units * U + GAP / 2
    const y = PAD + r * U + GAP / 2
    units += k.w
    const width = k.w * U - GAP
    const height = U - GAP
    return { ...k, x, y, width, height, cx: x + width / 2, cy: y + height / 2 }
  })
})

const BY_CODE = new Map(PLACED.map((k) => [k.code, k]))

type Props = {
  tier?: Tier
  // The one Satoshi's Keyboard.
  legend?: boolean
  awake?: boolean
  origin?: string | null
  className?: string
  // Primal Ancient Legendary leaks embers into the particle layer while alive.
  alive?: boolean
  ref?: Ref<KeyboardApi>
}

function KeyboardArtImpl({ tier = 'standard', legend = false, awake = false, origin = null, className = '', alive = true, ref }: Props) {
  const rootRef = useRef<SVGSVGElement>(null)
  const timers = useRef(new Map<string, number>())
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const look = legend ? LEGEND_LOOK : TIER_LOOK[tier]

  const delays = useMemo(() => {
    const from = BY_CODE.get(origin ?? 'Space') ?? BY_CODE.get('Space')!
    return new Map(PLACED.map((k) => [k.code, Math.round((Math.hypot(k.cx - from.cx, k.cy - from.cy) / U) * 55)]))
  }, [origin])

  useImperativeHandle(ref, () => {
    const find = (code: string) =>
      rootRef.current?.querySelector(`[data-code="${code}"]`) ?? rootRef.current?.querySelector('[data-code="Space"]') ?? null
    return {
      flash(code) {
        const el = find(code)
        if (!el) return
        el.classList.add('flash')
        const key = el.getAttribute('data-code') ?? code
        const prev = timers.current.get(key)
        if (prev) window.clearTimeout(prev)
        timers.current.set(
          key,
          window.setTimeout(() => el.classList.remove('flash'), 110),
        )
      },
      keyElement: find,
      codeFromTarget(target) {
        const el = (target as Element | null)?.closest?.('[data-code]')
        return el?.getAttribute('data-code') ?? null
      },
      setHeat(heat) {
        const svg = rootRef.current
        if (!svg) return
        const h = Math.max(-1, Math.min(1, heat))
        svg.style.setProperty('--heat-pos', Math.max(0, h).toFixed(3))
        svg.style.setProperty('--heat-neg', Math.max(0, -h).toFixed(3))
      },
      pulse() {
        const svg = rootRef.current
        if (!svg) return
        svg.classList.remove('pulse')
        void svg.getBoundingClientRect()
        svg.classList.add('pulse')
      },
      element: () => rootRef.current,
    }
  }, [])

  useEffect(() => {
    if ((tier !== 'pal' && !legend) || !alive) return
    const id = window.setInterval(() => {
      const svg = rootRef.current
      if (!svg || document.hidden) return
      const r = svg.getBoundingClientRect()
      if (r.width < 120 || r.bottom < 0 || r.top > window.innerHeight) return
      const k = PLACED[Math.floor(Math.random() * PLACED.length)]
      const scale = r.width / WIDTH
      emit(legend ? 'spark' : 'ember', r.left + (k.x + k.width) * scale, r.top + (k.y + Math.random() * k.height) * scale, 1, legend ? 0.4 : 0.6)
    }, legend ? 700 : 380)
    return () => window.clearInterval(id)
  }, [tier, alive, legend])

  const vars = {
    '--kb-case-top': look.caseTop,
    '--kb-case-bottom': look.caseBottom,
    '--kb-case-edge': look.caseEdge,
    '--kb-cap': look.cap,
    '--kb-cap-edge': look.capEdge,
    '--kb-dish': look.dish,
    '--kb-legend': look.legend,
    '--kb-glow': look.glow,
    '--glow-tier': String(look.glowBase),
  } as CSSProperties

  const engraved = legend || tier === 'legendary' || tier === 'ancient-legendary'
  const cracked = !legend && (tier === 'primal' || tier === 'pal')

  return (
    <svg
      ref={rootRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={`kb tier-${tier} ${legend ? 'legend' : ''} ${awake ? 'awake' : ''} ${className}`}
      style={vars}
      role="img"
      // A US-layout keyboard: key legends and the label are English, so "shift" reads SHIFT on a Turkish page too.
      lang="en"
      aria-label={legend ? `Satoshi's Keyboard. ${tierLookLine('legend', 'en')}` : `Satoshi's Keyboard, ${tier} tier. ${tierLookLine(tier, 'en')}`}
    >
      <defs>
        <filter id={`glow-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <filter id={`soft-${uid}`} x="-5%" y="-50%" width="110%" height="200%">
          <feGaussianBlur stdDeviation="2.4" />
        </filter>
        <linearGradient id={`case-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--kb-case-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--kb-case-bottom)' }} />
        </linearGradient>
        {legend && (
          <linearGradient id={`sweep-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={palette.keyboard.sweep} stopOpacity="0" />
            <stop offset="0.5" stopColor={palette.keyboard.sweep} stopOpacity="0.38" />
            <stop offset="1" stopColor={palette.keyboard.sweep} stopOpacity="0" />
          </linearGradient>
        )}
        {tier === 'ancient' && (
          <pattern id={`wear-${uid}`} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
            <line x1="0" y1="0" x2="0" y2="18" stroke={palette.white} strokeWidth="0.6" opacity="0.05" />
          </pattern>
        )}
      </defs>

      <rect className="case" x="2" y="2" width={WIDTH - 4} height={HEIGHT - 4} rx="22" fill={`url(#case-${uid})`} />
      {tier === 'ancient' && <rect x="2" y="2" width={WIDTH - 4} height={HEIGHT - 4} rx="22" fill={`url(#wear-${uid})`} />}

      <g className="glowlayer" filter={`url(#glow-${uid})`}>
        <rect x={PAD} y={PAD} width={COLS * U} height={ROWS.length * U} rx="12" style={{ fill: 'var(--kb-glow)' }} />
      </g>
      <g className="emberlayer" filter={`url(#glow-${uid})`}>
        <rect x={PAD + 40} y={PAD + 30} width={COLS * U - 80} height={ROWS.length * U - 60} rx="12" fill={palette.keyboard.ember} />
      </g>
      {tier === 'pal' && !legend && <rect className="seams" x={PAD - 2} y={PAD - 2} width={COLS * U + 4} height={ROWS.length * U + 4} rx="10" fill={palette.keyboard.seam} />}

      {PLACED.map((k) => (
        <g key={k.code} className="key" data-code={k.code} style={{ '--d': `${delays.get(k.code) ?? 0}ms` } as CSSProperties}>
          <rect className="keycap" x={k.x} y={k.y} width={k.width} height={k.height} rx="7" />
          <rect className="dish" x={k.x + 6} y={k.y + 5} width={k.width - 12} height={k.height - 14} rx="5" />
          {k.label && (
            <text className="legend" x={k.x + k.width / 2} y={k.y + k.height / 2 + 1} textAnchor="middle" dominantBaseline="middle">
              {k.label}
            </text>
          )}
        </g>
      ))}

      {engraved ? (
        <g>
          <g className="engrave-glow" filter={`url(#soft-${uid})`}>
            {ENGRAVED.map((line, i) => (
              <text key={i} className="engrave" x={WIDTH / 2} y={KEYS_BOTTOM + PAD + 14 + i * 16} textAnchor="middle">
                {line}
              </text>
            ))}
          </g>
          {ENGRAVED.map((line, i) => (
            <text key={i} className="engrave" x={WIDTH / 2} y={KEYS_BOTTOM + PAD + 14 + i * 16} textAnchor="middle">
              {line}
            </text>
          ))}
        </g>
      ) : (
        <text className="chin-text" x={WIDTH / 2} y={KEYS_BOTTOM + PAD + 22} textAnchor="middle">
          SATOSHI&apos;S KEYBOARD
        </text>
      )}

      {cracked && (
        <g className="cracks" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <g filter={`url(#soft-${uid})`} style={{ stroke: 'var(--kb-glow)' }} strokeWidth="7">
            {CRACKS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <g stroke={palette.keyboard.crackCore} strokeWidth="2">
            {CRACKS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        </g>
      )}

      {legend && (
        <rect className="legend-sweep" x={-180} y="2" width="160" height={HEIGHT - 4} fill={`url(#sweep-${uid})`} style={{ '--sweep-to': `${WIDTH + 360}px` } as CSSProperties} />
      )}

      <rect className="flashlayer" x="2" y="2" width={WIDTH - 4} height={HEIGHT - 4} rx="22" fill={palette.keyboard.flash} />
    </svg>
  )
}

export const KeyboardArt = memo(KeyboardArtImpl)
