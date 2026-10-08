import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Bilingual, SourceTrailRecord } from '../../api/sk'
import { infoEntry } from '../../content/info'
import { useTranslation } from '../../i18n'
import { useServer } from '../../store/server'
import { useInfoSheet } from '../info/infoStore'
import { tracePages } from './table'
import { measureLive, registerState, useTrace, type OpenTrace, type TraceLive } from './traceStore'
import { capsLang } from '../../i18n/caps'

// A scene's bubble layer (iOS SKIzBalonKatmani). The bubble floats above the content of its scene, never inside the
// code's own box (a card would cut it off). While a bubble is open a clear layer under it takes the taps: a tap on the
// open code is that code's own tap (1 → 2 → closed), any other tap closes the bubble and does nothing else.

const EDGE = 12
const GAP = 6
const BUBBLE_MAX = 380

type Box = { left: number; top: number; right: number; bottom: number }

// A recorded time is UTC and says so, as on iOS ("<time> UTC · <result>"); a sheet link wears the ⓘ glyph.
const utcLine = (time: string, rest: string) => `${time} UTC · ${rest}`
const sheetLink = (title: string) => `ⓘ ${title}`

const anchorOf = (anchor: string) => document.querySelector<HTMLElement>(`[data-trace-anchor="${CSS.escape(anchor)}"]`)
const sameBox = (a: Box | null, b: Box | null) => !!a && !!b && a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom
const boxOf = (r: DOMRect): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })

export function TraceLayer({ scene, bounds }: { scene: string; bounds?: RefObject<HTMLElement | null> }) {
  const open = useTrace((s) => (s.open && s.open.scene === scene ? s.open : null))
  return open ? <BubbleLayer open={open} bounds={bounds} /> : null
}

function BubbleLayer({ open, bounds }: { open: OpenTrace; bounds?: RefObject<HTMLElement | null> }) {
  const tap = useTrace((s) => s.tap)
  const close = useTrace((s) => s.close)
  // `anchor`: the visible code, which the bubble points at; `hit`: the code's whole button (its touch area).
  const [anchor, setAnchor] = useState<Box | null>(null)
  const [hit, setHit] = useState<Box | null>(null)
  const [area, setArea] = useState<Box | null>(null)
  const [height, setHeight] = useState(0)
  const bubble = useRef<HTMLDivElement>(null)

  // The code moves when its page scrolls; the bubble follows it, and closes when the code leaves the page.
  useLayoutEffect(() => {
    let frame = 0
    let last: Box | null = null
    let lastHit: Box | null = null
    let lastArea: Box | null = null
    const follow = () => {
      const el = anchorOf(open.anchor)
      if (!el) {
        close()
        return
      }
      const button = boxOf(el.getBoundingClientRect())
      const text = el.querySelector('[data-trace-text]')
      const box = text ? boxOf(text.getBoundingClientRect()) : button
      const b = bounds?.current?.getBoundingClientRect()
      const scope: Box = b ? boxOf(b) : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
      if (!sameBox(box, last)) setAnchor((last = box))
      if (!sameBox(button, lastHit)) setHit((lastHit = button))
      if (!sameBox(scope, lastArea)) setArea((lastArea = scope))
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [open.anchor, bounds, close])

  useLayoutEffect(() => {
    const h = bubble.current?.offsetHeight ?? 0
    if (Math.abs(h - height) > 0.5) setHeight(h)
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])

  if (!anchor || !hit || !area) return null

  const width = Math.max(0, Math.min(BUBBLE_MAX, area.right - area.left - EDGE * 2))
  const center = (anchor.left + anchor.right) / 2
  const left = Math.max(area.left + EDGE, Math.min(center - width / 2, area.right - EDGE - width))
  // Below the code; above it when it does not fit; squeezed into the area when neither does.
  const below = anchor.bottom + GAP
  let top = below
  let above = false
  if (below + height > area.bottom - EDGE) {
    const up = anchor.top - GAP - height
    if (up >= area.top + EDGE) {
      top = up
      above = true
    } else {
      top = Math.max(area.top + EDGE, Math.min(below, area.bottom - height - EDGE))
    }
  }
  const arrowX = Math.max(10, Math.min(center - left, width - 10))

  return (
    <>
      <div
        aria-hidden
        className="fixed inset-0 z-[95]"
        onPointerDown={(e) => {
          e.preventDefault()
          e.stopPropagation()
          const onCode = e.clientX >= hit.left && e.clientX <= hit.right && e.clientY >= hit.top && e.clientY <= hit.bottom
          if (onCode) tap(open)
          else close()
        }}
      />
      <div
        ref={bubble}
        role="dialog"
        aria-label={open.code}
        data-trace-bubble={open.code}
        className="fixed z-[96] rounded-lg border border-line bg-panel p-3 font-mono text-xs leading-relaxed text-amber shadow-[0_12px_40px_rgba(0,0,0,0.55)]"
        style={{ left, top, width }}
      >
        <span
          aria-hidden
          className={`absolute h-2.5 w-2.5 rotate-45 border-line bg-panel ${above ? '-bottom-[6px] border-b border-r' : '-top-[6px] border-l border-t'}`}
          style={{ left: arrowX - 5 }}
        />
        <BubbleBody open={open} />
      </div>
    </>
  )
}

function useBilingual() {
  const { i18n } = useTranslation()
  return (text: Bilingual) => (i18n.language?.toLowerCase().startsWith('tr') ? text.tr : text.en)
}

export function BubbleBody({ open }: { open: OpenTrace }) {
  const trail = useServer((s) => s.trail)
  const ask = useTrace((s) => s.ask)
  const live = useTrace((s) => s.live[open.code])
  const record = trail?.[open.code] ?? null

  useEffect(() => {
    if (open.step === 2 && record?.canli) measureLive(record.kod)
  }, [open.step, record])

  return <BubbleView open={open} state={registerState(trail, ask)} record={record} live={live} />
}

// What the bubble shows, from its arguments alone (the guard renders it for every state).
export function BubbleView({ open, state, record, live }: { open: OpenTrace; state: 'ready' | 'connecting' | 'offline'; record: SourceTrailRecord | null; live?: TraceLive }) {
  const { t } = useTranslation('iz')
  const pick = useBilingual()

  return (
    <div className="space-y-2">
      {state === 'connecting' && <p lang={capsLang(t('baglaniyor'))} className="text-[10px] uppercase tracking-[0.22em] text-amber-dim">{t('baglaniyor')}</p>}
      {state === 'offline' && <p lang={capsLang(t('offlineIpucu'))} className="text-[10px] uppercase tracking-[0.22em] text-gold">{t('offlineIpucu')}</p>}
      {state === 'ready' &&
        (record ? (
          <>
            <p className="text-amber">{pick(record.balon.kisa)}</p>
            {open.step === 2 && <Details record={record} live={live} />}
          </>
        ) : (
          <p lang={capsLang(t('kayittaYok'))} className="text-[10px] uppercase tracking-[0.22em] text-ember">{t('kayittaYok')}</p>
        ))}
      {open.step === 1 ? (
        // The promise is written only when it can be kept: the register is here and holds the code.
        state === 'ready' && record && <p lang={capsLang(t('ipucu'))} className="text-[10px] uppercase tracking-[0.22em] text-amber-dim">{t('ipucu')}</p>
      ) : (
        <>
          <SheetLinks code={open.code} page={open.page} />
          <Row label={t('etiket.kod')}>
            <span lang="en" className="select-all whitespace-nowrap text-[10px] uppercase tracking-[0.22em] text-amber-dim">{open.code}</span>
          </Row>
        </>
      )}
    </div>
  )
}

const STATUS: Record<string, { key: string; tone: string }> = {
  DOGRULANDI: { key: 'durum.dogrulandi', tone: 'text-data border-data' },
  READER_KARARI: { key: 'durum.kural', tone: 'text-amber border-amber' },
  UYUSMUYOR: { key: 'durum.uyusmuyor', tone: 'text-ember border-ember' },
  DOGRULANAMADI: { key: 'durum.dogrulanamadi', tone: 'text-gold border-gold' },
}

function Details({ record, live }: { record: SourceTrailRecord; live?: TraceLive }) {
  const { t } = useTranslation('iz')
  const pick = useBilingual()
  const status = STATUS[record.durum]
  const mismatch = record.durum === 'UYUSMUYOR' ? [record.balon.oyunda, record.balon.gercekte].filter((x): x is Bilingual => x != null) : []

  return (
    <>
      <Row label={t('etiket.durum')}>
        <span
          lang={status ? capsLang(t(status.key)) : 'en'}
          className={`rounded-sm border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.22em] ${status?.tone ?? 'border-gold text-gold'}`}
        >
          {status ? t(status.key) : record.durum}
        </span>
      </Row>
      {/* A mismatch shows both numbers, the game's and the world's: neither is hidden. */}
      {mismatch.length > 0 && <p className="text-ember">{mismatch.map(pick).join(' · ')}</p>}
      {record.balon.kaynak && <Row label={t('etiket.kaynak')}>{pick(record.balon.kaynak)}</Row>}
      {record.belge && (
        <>
          <Row label={t('etiket.belge')}>
            <DocLink url={record.belge.url} />
          </Row>
          {record.belge.erisim_tarihi && <Row label={t('etiket.erisim')}>{record.belge.erisim_tarihi}</Row>}
        </>
      )}
      {record.olcum && (
        <Row label={t('etiket.olcum')}>
          {utcLine(record.olcum.saat_utc, pick(record.olcum.sonuc))}
        </Row>
      )}
      {record.canli && (
        <Row label={t('etiket.canli')}>
          <LiveValue record={record} live={live} />
        </Row>
      )}
      {record.gercek_karsilik && (
        <Row label={t('etiket.gercekte')}>
          <span className="block">{pick(record.gercek_karsilik.metin)}</span>
          {record.gercek_karsilik.url && <DocLink url={record.gercek_karsilik.url} />}
          {record.gercek_karsilik.erisim_tarihi && <span className="block text-amber-dim">{record.gercek_karsilik.erisim_tarihi}</span>}
        </Row>
      )}
    </>
  )
}

function LiveValue({ record, live }: { record: SourceTrailRecord; live?: TraceLive }) {
  const { t } = useTranslation('iz')
  const pick = useBilingual()
  if (!live || live.state === 'measuring') return <span className="text-amber-dim">{t('baglaniyor')}</span>
  if (live.state === 'offline') {
    return (
      <>
        <span className="block text-gold">{t('offline')}</span>
        {record.olcum && (
          <span className="block text-amber-dim">
            {t('sonOlcum', { p1: record.olcum.saat_utc })} · {pick(record.olcum.sonuc)}
          </span>
        )}
      </>
    )
  }
  return (
    <>
      <span className="block text-data">{pick(live.result.sonuc)}</span>
      <span className="block text-amber-dim">
        {utcLine(live.result.saat_utc, live.result.kayitla_ayni ? t('kayitlaAyni') : t('kayittanFarkli'))}
      </span>
    </>
  )
}

// From the value to its explanation: the info sheets that carry this code (not the one already open). Sheets are
// in the bundle, so they open OFFLINE too.
function SheetLinks({ code, page }: { code: string; page: string | null }) {
  const { t } = useTranslation()
  const openSheet = useInfoSheet((s) => s.open)
  const close = useTrace((s) => s.close)
  const pages = tracePages(code).filter((p) => p !== page)
  if (pages.length === 0) return null
  return (
    <div>
      <p lang={capsLang(t('info:sheet.how'))} className="text-[10px] uppercase tracking-[0.22em] text-amber-dim">{t('info:sheet.how')}</p>
      <div className="flex flex-wrap gap-x-4">
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            title={t('iz:a11y.bilgi')}
            className="min-h-[44px] text-left text-amber hover:underline"
            onClick={() => {
              close()
              openSheet(p)
            }}
          >
            {sheetLink(infoEntry(p).title)}
          </button>
        ))}
      </div>
    </div>
  )
}

// A document address as host + path. Only https opens, in a new tab (the web's in-app browser).
function DocLink({ url }: { url: string }) {
  const { t } = useTranslation('iz')
  let parsed: URL | null = null
  try {
    parsed = new URL(url)
  } catch {
    parsed = null
  }
  if (!parsed || parsed.protocol !== 'https:') return <span className="break-all text-amber-dim">{url}</span>
  return (
    <a href={parsed.href} target="_blank" rel="noopener noreferrer" title={t('a11y.belge')} className="break-all text-amber underline-offset-2 hover:underline">
      {parsed.host + parsed.pathname}
    </a>
  )
}

// Label on the left (one line), value on the right (wraps: the bubble explains, it is not a table cell).
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2">
      <span lang={capsLang(label)} className="shrink-0 whitespace-nowrap text-[10px] uppercase tracking-[0.22em] text-amber-dim">{label}</span>
      <span className="ml-auto min-w-0 text-right text-amber/90">{children}</span>
    </div>
  )
}
