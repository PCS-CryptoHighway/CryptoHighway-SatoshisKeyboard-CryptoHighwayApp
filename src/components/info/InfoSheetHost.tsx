import { Dialog } from 'radix-ui'
import { Fragment, useEffect, useState, type ReactNode } from 'react'
import { infoEntry, type InfoEntry } from '../../content/info'
import { INFO_LIVE } from '../../content/info/live'
import { clock } from '../../core/clock'
import { isEmbedded } from '../../core/embed'
import { useTranslation } from '../../i18n'
import { getQuote } from '../../store/prices'
import { useGame } from '../../store/store'
import { useInfoSheet } from './infoStore'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="mb-1.5 text-[10px] uppercase tracking-[0.22em] text-amber-dim">{title}</h3>
      <div className="text-amber/90">{children}</div>
    </section>
  )
}

export function InfoSheetHost() {
  const openId = useInfoSheet((s) => s.openId)
  const live = useInfoSheet((s) => s.live)
  const close = useInfoSheet((s) => s.close)
  const [values, setValues] = useState<Array<[string, string]>>([])
  // Re-renders the open sheet when the language changes.
  const { t } = useTranslation('info')
  // Inside the CryptoHighway shell the Pro world (satoshiskeyboard.app) and the on-chain badge are not shown.
  const embedded = isEmbedded()

  useEffect(() => {
    const registered = openId ? INFO_LIVE[openId] : undefined
    if (!live && !registered) {
      setValues([])
      return
    }
    // Live values never break a sheet.
    const read = () => {
      try {
        setValues(live ? live() : registered!({ game: useGame.getState(), now: clock.now(), quote: getQuote }))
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
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[91] max-h-[82vh] overflow-y-auto border-t border-line bg-panel p-5 font-mono text-sm leading-relaxed text-amber shadow-[0_-20px_60px_rgba(0,0,0,0.6)] sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[440px] sm:border-l sm:border-t-0">
          {entry && (
            <>
              <div className="mb-3 flex items-start justify-between gap-4">
                <Dialog.Title className="text-base font-bold tracking-wide">{entry.title}</Dialog.Title>
                <Dialog.Close aria-label={t('common:close')} className="px-1 text-amber-dim hover:text-amber">
                  ✕
                </Dialog.Close>
              </div>
              {!embedded && <p className="mb-3 inline-block rounded-sm border border-line px-1.5 py-0.5 text-[10px] tracking-[0.22em] text-amber-dim">{t(`sheet.chain.${entry.chain}`)}</p>}
              <Dialog.Description className="mb-4 text-amber">{entry.what}</Dialog.Description>

              <Section title={t('sheet.how')}>
                <ul className="list-disc space-y-1 pl-4">
                  {entry.how.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </Section>

              <Section title={t('sheet.connects')}>
                {!embedded && entry.connects.product !== undefined && (
                  <p className="mb-1.5">
                    <span className="text-amber-dim">{t('sheet.product')}: </span>
                    {entry.connects.product}
                  </p>
                )}
                <p>
                  <span className="text-amber-dim">{t('sheet.here')}: </span>
                  {entry.connects.here}
                </p>
              </Section>

              {entry.tradeoffs && entry.tradeoffs.length > 0 && (
                <Section title={t('sheet.tradeoffs')}>
                  <ul className="list-disc space-y-1 pl-4">
                    {entry.tradeoffs.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </Section>
              )}

              {values.length > 0 && (
                <Section title={t('sheet.live')}>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                    {values.map(([label, value]) => (
                      <Fragment key={label}>
                        <dt className="text-amber-dim">{label}</dt>
                        <dd className="tabular-nums text-data">{value}</dd>
                      </Fragment>
                    ))}
                  </dl>
                </Section>
              )}

              <p className="mt-5 text-[11px] text-amber-faint">{t('sheet.decision', { ref: entry.decisionRef })}</p>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
