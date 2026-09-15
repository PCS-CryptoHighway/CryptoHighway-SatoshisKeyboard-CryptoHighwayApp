import { memo, useId, useImperativeHandle, useMemo, useRef, type CSSProperties, type Ref } from 'react'
import type { Tier } from '../../sim/keyboard'
import '../../styles/keyboard.css'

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
const WIDTH = COLS * U + PAD * 2
const HEIGHT = ROWS.length * U + PAD * 2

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
  awake?: boolean
  origin?: string | null
  className?: string
  ref?: Ref<KeyboardApi>
}

function KeyboardArtImpl({ tier = 'standard', awake = false, origin = null, className = '', ref }: Props) {
  const rootRef = useRef<SVGSVGElement>(null)
  const timers = useRef(new Map<string, number>())
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')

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

  return (
    <svg
      ref={rootRef}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={`kb tier-${tier} ${awake ? 'awake' : ''} ${className}`}
      role="img"
      aria-label={`Satoshi's Keyboard, ${tier} tier`}
    >
      <defs>
        <filter id={`glow-${uid}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <linearGradient id={`case-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--kb-case-top)' }} />
          <stop offset="1" style={{ stopColor: 'var(--kb-case-bottom)' }} />
        </linearGradient>
      </defs>

      <rect className="case" x="2" y="2" width={WIDTH - 4} height={HEIGHT - 4} rx="22" fill={`url(#case-${uid})`} />

      <g className="glowlayer" filter={`url(#glow-${uid})`}>
        <rect x={PAD} y={PAD} width={COLS * U} height={ROWS.length * U} rx="12" fill="#ffb000" />
      </g>
      <g className="emberlayer" filter={`url(#glow-${uid})`}>
        <rect x={PAD + 40} y={PAD + 30} width={COLS * U - 80} height={ROWS.length * U - 60} rx="12" fill="#ff5a1f" />
      </g>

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

      <rect className="flashlayer" x="2" y="2" width={WIDTH - 4} height={HEIGHT - 4} rx="22" fill="#ffd27a" />
    </svg>
  )
}

export const KeyboardArt = memo(KeyboardArtImpl)
