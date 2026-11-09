import { Link } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useState } from 'react'
import type { TFunction } from 'i18next'
import { CLAIM_BLOCKS, type Legend as LegendData } from '../api/topluluk'
import { saidByServer, type ApiResult } from '../api/client'
import type { Msg } from '../i18n/msg'
import { pushToast } from '../components/fx/toastStore'
import { ServerLine, refusalMsg } from '../components/community/ServerLine'
import { Info } from '../components/info/Info'
import { KeyboardArt } from '../components/keyboard/KeyboardArt'
import { AppBar } from '../components/layout/AppBar'
import { fmtDuration, fmtKeys } from '@ch/sk-core/core/format'
import { fmtDaysT } from '../i18n/days'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { claimThroneOnServer, refreshServerLegend, useServerLegend } from '../store/sunucu/topluluk'
import { useGame } from '../store/store'
import { i18n, useTranslation } from '../i18n'
import { currentLang } from '../i18n/lang'

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function ShieldArc({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 400 214" className="pointer-events-none absolute inset-x-0 -top-6 mx-auto h-auto w-full" aria-hidden="true">
      {up ? (
        <g>
          <path d="M14 210 A186 186 0 0 1 386 210" fill="none" className="stroke-data" strokeWidth={16} opacity={0.12} />
          <path d="M14 210 A186 186 0 0 1 386 210" fill="none" className="stroke-data" strokeWidth={2.5} />
        </g>
      ) : (
        <g className="animate-pulse">
          <path d="M14 210 A186 186 0 0 1 386 210" fill="none" className="stroke-ember" strokeWidth={2.5} strokeDasharray="22 12" />
          <path d="M142 44 L166 76 L150 104 L176 138" fill="none" className="stroke-ember" strokeWidth={2} />
          <path d="M296 70 L278 98 L300 126" fill="none" className="stroke-ember" strokeWidth={2} />
        </g>
      )}
    </svg>
  )
}

function Requirement({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-sm border text-[10px] ${ok ? 'border-data text-data' : 'border-ember text-ember'}`}>{ok ? '✓' : '✕'}</span>
      <span className="min-w-0">{children}</span>
    </li>
  )
}

// The server's words for how a keeper took it (efsane.service.ts tahtiAl), in the screen's language. Anything else
// the server writes is shown as it came.
const HOW_FIRST = 'First to pay 21,000,000 key with a Primal Ancient Legendary'
const HOW_FROM = /^Claimed from Keeper No\. (\d+) on a day without a shield$/
function howText(t: TFunction, how: string): string {
  if (how === HOW_FIRST) return t('record.howFirst')
  const from = HOW_FROM.exec(how)
  return from ? t('record.howFrom', { no: from[1] }) : how
}

// Why the throne cannot change hands for this player now: the Server's own reason in the page language (GET /sk/legend
// claim.reasonText, efsane.service sebepMetni, DERSLER KARAR 84). It also says when KEYS or keyboards are not in the
// game yet. The web keeps no copy of these lines.
export const reasonLine = (legend: LegendData, lang: string): string | null => {
  const r = legend.claim.reasonText
  return r ? (lang.startsWith('tr') ? r.tr : r.en) : null
}

const ACCOUNT_REFUSAL: readonly string[] = ['ACCOUNT_REQUIRED']

// A refused handoff names the reason in the Server's own words: the refusal carries them (efsane.service devirReddi
// { reason, requirements, protectedUntil, en, tr }, KARAR 85) and they are said as they came, for their own reason.
// Without them the legend is asked again and its reason now is said; a code it no longer holds, or another refusal,
// keeps the screen's generic line.
export async function refusalText(result: Extract<ApiResult<unknown>, { ok: false }>): Promise<Msg> {
  if (result.code && (CLAIM_BLOCKS as readonly string[]).includes(result.code)) {
    const own = result.details?.reason === result.code ? saidByServer(result, currentLang()) : null
    if (own) return own
    const fresh = await refreshServerLegend()
    const said = fresh?.ok && fresh.data.claim.block === result.code ? reasonLine(fresh.data, currentLang()) : null
    if (said) return said
  }
  return refusalMsg(result, ACCOUNT_REFUSAL, 'legend:claim.block')
}

export function Legend() {
  const { t } = useTranslation('legend')
  const answer = useServerLegend()
  const legend = answer?.ok ? answer.data : null
  const now = useClockNow(1_000)
  const reduce = useReducedMotion()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  // KARAR 21: the keeper and every record row are the game server's; before its answer there is no keeper to show.
  const current = legend?.keeper ?? null
  const yours = current?.you ?? false
  const shielded = current?.protected ?? false
  const cutoffIn = legend ? Math.max(0, Date.parse(legend.nextCutoffAt) - now) : null
  const req = legend?.claim.requirements
  // The handoff exists only with KEYS and keyboards in the game: without them no button is drawn (D3), only the reason.
  const handoffOpen = legend != null && legend.sources.keys && legend.sources.keyboards
  const blocked = legend ? reasonLine(legend, currentLang()) : null
  const unnamed = t('unnamed')

  const claim = async () => {
    setBusy(true)
    const result = await claimThroneOnServer()
    setBusy(false)
    setConfirmOpen(false)
    if (result.ok) {
      play('stamp', { gain: 0.7 })
      pushToast({ tone: 'good', title: { key: 'legend:claimed', params: { no: result.data.no } } })
    } else {
      play('hiss', { gain: 0.5 })
      pushToast({ tone: 'risk', title: await refusalText(result) })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-2">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
            {t('eyebrow')} <Info id="legend.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-balance text-amber sm:text-5xl">{t('title')}</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">{t('lead')}</p>
        </header>

        <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[1.15fr_1fr]">
          <div className="relative pt-10">
            {!reduce && (
              <motion.div
                aria-hidden="true"
                className="absolute inset-x-[10%] top-6 bottom-10 rounded-full bg-[radial-gradient(closest-side,rgba(255,194,51,0.28),transparent)]"
                animate={{ opacity: [0.55, 1, 0.55], scale: [0.97, 1.03, 0.97] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
            <ShieldArc up={shielded} />
            <div className="relative mx-auto w-full max-w-[480px]">
              <KeyboardArt tier="pal" legend awake />
            </div>
            <svg viewBox="0 0 400 40" className="mx-auto -mt-1 h-auto w-full max-w-[520px]" aria-hidden="true">
              <path d="M40 4 H360 L386 36 H14 Z" className="fill-panel-2 stroke-amber-dim" strokeWidth={1.5} />
              <text x="200" y="26" textAnchor="middle" className="fill-amber-dim text-[11px] tracking-[0.4em]">
                {t('oneOfOne')}
              </text>
            </svg>
          </div>

          <div>
            <p className="text-[10px] tracking-[0.3em] text-amber-dim">{yours ? t('youHold') : t('theKeeper')}</p>
            {!legend ? (
              <ServerLine answer={answer} className="mt-1 text-sm" />
            ) : current ? (
              <>
                <p className="font-forge text-5xl font-bold text-amber">{t('keeperNo', { no: current.no })}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                  <span className="rounded-sm border border-amber px-1.5 py-0.5 font-bold text-amber">
                    {t('keeperBadge', { handle: current.handle ?? unnamed, no: current.no })}
                  </span>
                  <span className="text-amber-dim">{t('held', { days: fmtDaysT(current.daysHeld) })}</span>
                  <Info id="legend.keeper" />
                </p>
              </>
            ) : (
              <>
                <p className="font-forge text-5xl font-bold text-amber">{t('noKeeper')}</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-amber/90">
                  {t('noKeeperBody')} <Info id="legend.keeper" />
                </p>
              </>
            )}

            {current && <div className={`mt-4 rounded-md border-2 p-3 ${shielded ? 'border-data' : 'border-ember'}`}>
              <p className={`flex items-center gap-1.5 text-lg font-bold tracking-[0.12em] ${shielded ? 'text-data' : 'animate-pulse text-ember'}`}>
                {shielded ? t('shield.protected') : t('shield.vulnerable')} <Info id="legend.shield" />
              </p>
              <p className="mt-1 text-xs text-amber/90">
                {shielded
                  ? t('shield.up')
                  : yours
                    ? t('shield.downYours')
                    : t('shield.down')}
              </p>
              {cutoffIn != null && (
                <p className="mt-2 text-xs tabular-nums text-amber-dim">
                  {t('nextCutoff')} <b className="text-amber">{fmtDuration(cutoffIn)}</b> <Info id="craft.cutoff" className="align-middle" />
                </p>
              )}
            </div>}

            {legend && req && !yours && (
              <div className="mt-4 rounded-lg border border-line bg-panel p-3 text-xs">
                <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                  {t('claim.title')} <Info id="legend.handoff" />
                </p>
                <ul className="mt-2 space-y-1.5">
                  <Requirement ok={req.pal}>
                    {req.pal ? t('claim.palReady') : t('claim.pal')}{' '}
                    {!req.pal && legend.sources.keyboards && (
                      <Link to="/forge" className="text-amber underline decoration-amber-dim underline-offset-2">
                        {t('claim.forgeLink')}
                      </Link>
                    )}
                  </Requirement>
                  <Requirement ok={req.keys}>
                    {t('claim.price', { have: legend.claim.haveKeyUnits == null ? '—' : fmtKeys(legend.claim.haveKeyUnits, currentLang()) })}
                  </Requirement>
                  <Requirement ok={req.wallet}>{t('claim.wallet')}</Requirement>
                  {current && <Requirement ok={req.shieldDown}>{t('claim.noShield')}</Requirement>}
                </ul>
                {blocked && <p className="mt-2 text-amber/90">{blocked}</p>}
                {handoffOpen && (
                  <button
                    type="button"
                    disabled={!legend.claim.canClaim || busy}
                    onPointerDown={() => {
                      play('heartbeat', { gain: 0.6 })
                      setConfirmOpen(true)
                    }}
                    className="pressable mt-3 w-full rounded-md bg-ember px-4 py-2.5 font-bold tracking-[0.1em] text-ink disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {t('claim.button')}
                  </button>
                )}
              </div>
            )}
            {yours && (
              <p className="mt-4 text-xs text-amber/90">
                {t('yours.before')}{' '}
                <Link to="/terminal" onClick={() => useGame.getState().setTerminalMode('ranked')} className="text-amber underline decoration-amber-dim underline-offset-2">
                  {t('yours.link')}
                </Link>{' '}
                {t('yours.after')}
              </p>
            )}
          </div>
        </section>

        <section className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {[
            { id: 'handoff', info: <Info id="legend.handoff" /> },
            { id: 'shield', info: <Info id="legend.shield" /> },
            { id: 'keeper', info: <Info id="legend.keeper" /> },
            { id: 'vault', info: <Info id="legend.vault" /> },
          ].map((c) => (
            <div key={c.id} className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 font-bold text-amber">
                {t(`rule.${c.id}.title`)} {c.info}
              </p>
              <p className="mt-1 text-amber/80">{t(`rule.${c.id}.body`)}</p>
            </div>
          ))}
        </section>

        <section className="mt-8">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.3em] text-amber-dim">
            {t('record.title')} <Info id="legend.record" />
          </p>
          <ol className="mt-2 divide-y divide-line/60 rounded-lg border border-line bg-panel text-xs">
            {!legend && (
              <li className="px-3 py-2">
                <ServerLine answer={answer} quiet />
              </li>
            )}
            {legend?.record.length === 0 && <li className="px-3 py-2 text-amber-dim">{t('record.empty')}</li>}
            {legend?.record.map((k) => (
              <li key={k.no} className={`grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 px-3 py-2 ${k.you ? 'bg-amber/10' : ''}`}>
                <span className="font-forge text-base font-bold text-amber">{t('record.no', { no: k.no })}</span>
                <span className="min-w-0">
                  <span className="block truncate font-bold text-amber">
                    {k.handle ?? unnamed}
                    {k.until == null ? t('record.holdsNow') : ''}
                  </span>
                  <span className="block truncate text-[10px] text-amber-dim">
                    {k.palSerial == null ? howText(t, k.how) : t('record.burned', { how: howText(t, k.how), serial: k.palSerial })}
                  </span>
                </span>
                <span className="text-right tabular-nums text-amber-dim">
                  {fmtDate(Date.parse(k.since))}
                  <br />
                  {fmtDaysT(k.daysHeld)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <Dialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/80" />
          <Dialog.Content className="fixed inset-x-0 bottom-0 z-[61] rounded-t-lg border-t-2 border-ember bg-ink p-5 font-mono text-amber sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[480px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border-2">
            <Dialog.Title className="font-forge text-2xl font-bold">{t('confirm.title')}</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-amber-dim">{current ? t('confirm.from', { no: current.no, handle: current.handle ?? unnamed }) : t('confirm.first')}</Dialog.Description>
            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-amber/90">
              <li>{t('confirm.burns', { name: t('confirm.yourPal') })}</li>
              <li>{t('confirm.pay')}</li>
              <li>{t('confirm.risk')}</li>
            </ul>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={busy} onPointerDown={() => void claim()} className="pressable flex-1 rounded-md bg-ember px-3 py-2.5 font-bold text-ink disabled:opacity-40">
                {t('confirm.button')}
              </button>
              <Dialog.Close className="rounded-md border border-line px-3 py-2 text-sm text-amber">{t('common:notNow')}</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
