import { Dialog } from 'radix-ui'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { infoEntry, type InfoEntry, type InfoId } from '../../content/info'
import { INFO_LIVE } from '../../content/info/live'
import { clock } from '../../core/clock'
import { useTranslation } from '../../i18n'
import { getQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { serverProgress } from '../../store/sunucu/ilerleme'
import { INFO_SCENE, TraceFlow, TracePage, TraceScene } from '../kaynak-izi/TraceCode'
import { TraceLayer } from '../kaynak-izi/TraceLayer'
import { traceCodes } from '../kaynak-izi/table'
import { useTrace } from '../kaynak-izi/traceStore'
import { useInfoSheet } from './infoStore'
import { capsLang } from '../../i18n/caps'

// The info sheet: the same sections, in the same order, as iOS SKBilgiSayfasi —
// WHAT IT IS · HOW IT WORKS · IN THIS GAME · TRADE-OFFS · LIVE VALUES · SOURCE TRACE · DONE.
// No builder note reaches it (plan §0.3): no product line, no decision reference, no on-chain badge. The catalog
// does not even carry them (src/content/info/types.ts), and tests/kaynak-izi.test.ts holds the drawn sheet to it.

const label = 'text-[10px] uppercase tracking-[0.22em] text-amber-dim' // caps: every use sets lang={capsLang(text)}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className={`mb-1.5 ${label}`} lang={capsLang(title)}>
        {title}
      </h3>
      <div className="text-amber/90">{children}</div>
    </section>
  )
}

function Lines({ lines, className }: { lines: string[]; className: string }) {
  return (
    <ul className="space-y-1">
      {lines.map((line) => (
        <li key={line} className="flex gap-1.5">
          <span aria-hidden className="text-data">
            ›
          </span>
          <span className={className}>{line}</span>
        </li>
      ))}
    </ul>
  )
}

// The sheet's body, as drawn. Pure: what it shows comes from its arguments (the guard renders it for every sheet).
export function InfoSheetBody({ id, entry, values, liveTitle = null, onDone }: { id: InfoId; entry: InfoEntry; values: Array<[string, string]>; liveTitle?: string | null; onDone: () => void }) {
  const { t } = useTranslation('info')
  // KAYNAK IZI (DERSLER KARAR 13): the trace codes of the real-world numbers and game rules this sheet explains,
  // generated from the server register (table.ts). A sheet with no code draws no section.
  const codes = traceCodes(id)
  return (
    <>
      <Dialog.Title className="text-base font-bold tracking-wide text-amber">{entry.title}</Dialog.Title>
      <Dialog.Description className="mb-4 mt-1 text-amber">{entry.what}</Dialog.Description>

      {entry.how.length > 0 && (
        <Section title={t('sheet.how')}>
          <Lines lines={entry.how} className="text-amber/90" />
        </Section>
      )}

      {entry.inGame.trim() !== '' && (
        <Section title={t('sheet.game')}>
          <p>{entry.inGame}</p>
        </Section>
      )}

      {entry.tradeoffs && entry.tradeoffs.length > 0 && (
        <Section title={t('sheet.tradeoffs')}>
          <Lines lines={entry.tradeoffs} className="text-amber-dim" />
        </Section>
      )}

      {values.length > 0 && (
        <Section title={liveTitle ?? t('sheet.live')}>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {values.map(([name, value]) => (
              <Fragment key={name}>
                <dt className="text-amber-dim">{name}</dt>
                <dd className="tabular-nums text-data">{value}</dd>
              </Fragment>
            ))}
          </dl>
        </Section>
      )}

      {codes.length > 0 && (
        <Section title={t('iz:baslik')}>
          <div className="pt-1">
            <TraceFlow codes={codes} />
          </div>
        </Section>
      )}

      <button type="button" onClick={onDone} lang={capsLang(t('sheet.done'))} className="pressable mt-2 min-h-[44px] w-full rounded-md bg-amber px-5 py-2 font-bold uppercase tracking-[0.15em] text-ink">
        {t('sheet.done')}
      </button>
    </>
  )
}

export function InfoSheetHost() {
  const openId = useInfoSheet((s) => s.openId)
  const live = useInfoSheet((s) => s.live)
  const liveTitle = useInfoSheet((s) => s.liveTitle)
  const closeSheet = useInfoSheet((s) => s.close)
  const [values, setValues] = useState<Array<[string, string]>>([])
  const content = useRef<HTMLDivElement>(null)
  // Re-renders the open sheet when the language changes.
  const { t } = useTranslation('info')

  // A bubble opened inside the sheet belongs to it: closing the sheet closes the bubble.
  const close = () => {
    if (useTrace.getState().open?.scene === INFO_SCENE) useTrace.getState().close()
    closeSheet()
  }

  useEffect(() => {
    const registered = openId ? INFO_LIVE[openId] : undefined
    if (!live && !registered) {
      setValues([])
      return
    }
    // Live values never break a sheet.
    const read = () => {
      try {
        setValues(live ? live() : registered!({ game: useGame.getState(), now: clock.now(), quote: getQuote, server: serverProgress() }))
      } catch {
        setValues([])
      }
    }
    read()
    const timer = window.setInterval(read, 250)
    return () => window.clearInterval(timer)
  }, [live, openId])

  const entry: InfoEntry | null = openId ? infoEntry(openId) : null

  return (
    <Dialog.Root
      open={entry !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/60" />
        <Dialog.Content
          ref={content}
          // Escape closes an open bubble first, the sheet on the next press.
          onEscapeKeyDown={(e) => {
            if (useTrace.getState().open?.scene === INFO_SCENE) {
              e.preventDefault()
              useTrace.getState().close()
            }
          }}
          className="fixed inset-x-0 bottom-0 z-[91] max-h-[82vh] overflow-y-auto border-t border-line bg-panel p-5 font-mono text-sm leading-relaxed text-amber shadow-[0_-20px_60px_rgba(0,0,0,0.6)] sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[440px] sm:border-l sm:border-t-0"
        >
          {entry && openId && (
            <TraceScene.Provider value={INFO_SCENE}>
              <TracePage.Provider value={openId}>
                <div className="mb-1 flex items-start justify-between gap-4">
                  <p className={label} lang={capsLang(t('sheet.what'))}>
                    {t('sheet.what')}
                  </p>
                  <Dialog.Close aria-label={t('common:close')} className="-mt-1 px-1 text-amber-dim hover:text-amber">
                    ✕
                  </Dialog.Close>
                </div>
                <InfoSheetBody id={openId} entry={entry} values={values} liveTitle={liveTitle} onDone={close} />
                <TraceLayer scene={INFO_SCENE} bounds={content} />
              </TracePage.Provider>
            </TraceScene.Provider>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
