import { createContext, useContext, useId, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from '../../i18n'
import { useTrace } from './traceStore'

// The layer a code's bubble is drawn on, and the info sheet the code stands in (if any). The page itself is the
// 'root' scene; the info sheet opens its own scene so a bubble inside it keeps the sheet open (iOS skIzAltSahnesi).
export const ROOT_SCENE = 'root'
export const INFO_SCENE = 'info'
export const TraceScene = createContext<string>(ROOT_SCENE)
export const TracePage = createContext<string | null>(null)

// A trace code: the 8-character code beside a real-world number or rule (KAYNAK IZI, DERSLER KARAR 13).
// Label role (10 px, 0.22 em, capitals, dim), the same look open or closed: the bubble's arrow says which one is open.
// The visible text stays small; the touch area reaches 44 px. Beside a value it spills out of the line (padding out,
// margin back in, as in the M0 draft); in a flow of codes (`inFlow`) each code takes its own 44 px row instead, so a
// code's touch area never lies over its neighbour's (measured: with the spill, a tap on the first row opened the code
// below it).
export function TraceCode({ code, className = '', inFlow = false }: { code: string; className?: string; inFlow?: boolean }) {
  const scene = useContext(TraceScene)
  const page = useContext(TracePage)
  const anchor = useId()
  const tap = useTrace((s) => s.tap)
  const step = useTrace((s) => (s.open?.anchor === anchor ? s.open.step : 0))
  const { t } = useTranslation('iz')

  const press = () => tap({ code, anchor, scene, page })

  return (
    <button
      type="button"
      data-trace-anchor={anchor}
      data-trace-code={code}
      aria-expanded={step > 0}
      aria-label={t('a11y.kod', { p1: code.split('').join(' ') })}
      title={step === 1 ? t('a11y.ikinci') : t('a11y.birinci')}
      onPointerDown={(e: PointerEvent) => {
        e.stopPropagation()
        press()
      }}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          e.stopPropagation()
          press()
        }
      }}
      className={`${inFlow ? 'min-h-[44px]' : '-my-[14px] py-[14px]'} inline-flex min-w-[44px] shrink-0 items-center justify-center whitespace-nowrap font-mono text-[10px] uppercase leading-none tracking-[0.22em] text-amber-dim ${className}`}
    >
      {/* The visible code: the bubble points at this, the whole button takes the tap. */}
      <span data-trace-text>{code}</span>
    </button>
  )
}

// The SOURCE TRACE flow: codes side by side, wrapping to the next line; a code is never cut.
export function TraceFlow({ codes }: { codes: readonly string[] }) {
  return (
    <div className="flex flex-wrap gap-x-3">
      {codes.map((code) => (
        <TraceCode key={code} code={code} inFlow />
      ))}
    </div>
  )
}
