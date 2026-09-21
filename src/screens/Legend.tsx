import { Link } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import { Dialog } from 'radix-ui'
import { useMemo, useState } from 'react'
import { Info } from '../components/info/Info'
import { KeyboardArt } from '../components/keyboard/KeyboardArt'
import { AppBar } from '../components/layout/AppBar'
import { clock } from '../core/clock'
import { fmtDays, fmtDuration, fmtInt, fmtKeys } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { nextCutoffAt, utcMidnight } from '../sim/competition'
import { displayName } from '../sim/keyboard'
import { LEGEND_PRICE_KEY, contenders, daysHeld, worldKeepers, type KeeperRecord } from '../sim/legend'
import { useGame } from '../store/store'

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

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

export function Legend() {
  const seed = useGame((s) => s.worldSeed)
  const legend = useGame((s) => s.legend)
  const keyboards = useGame((s) => s.keyboards)
  const keyBalance = useGame((s) => s.balances.key)
  const wallet = useGame((s) => s.wallet)
  const anchorMs = useGame((s) => s.wallet?.connectedAt ?? s.trialStartedAt)
  const windowStart = useGame((s) => s.competition.windowStart)
  const now = useClockNow(1_000)
  const reduce = useReducedMotion()
  const [confirmOpen, setConfirmOpen] = useState(false)

  const anchor = utcMidnight(anchorMs ?? now)
  const today = utcMidnight(now)
  const world = useMemo(() => worldKeepers(seed, anchor), [seed, anchor])
  const watching = useMemo(() => contenders(seed, today), [seed, today])

  const chain = legend.chain
  const oldest = chain[chain.length - 1]
  const keepers: KeeperRecord[] = [...chain, ...(oldest ? world.map((r, i) => (i === 0 ? { ...r, until: oldest.since } : r)) : world)]
  const current = keepers[0]!
  const yours = current.you
  const shielded = yours ? legend.playerProtectedUntil != null && legend.playerProtectedUntil > now : legend.botProtected
  const pal = keyboards.find((k) => k.tier === 'pal' && k.trialEndsAt == null && !k.legend) ?? null
  const enoughKeys = keyBalance >= LEGEND_PRICE_KEY
  const canClaim = !yours && !shielded && pal != null && enoughKeys && wallet != null
  const cutoffIn = Math.max(0, nextCutoffAt(windowStart) - now)

  const claim = () => {
    if (!pal) return
    const result = useGame.getState().claimThrone({ keyboardId: pal.id, fromHandle: current.handle, fromNo: current.no, now: clock.now() })
    setConfirmOpen(false)
    if (result !== 'ok') play('hiss', { gain: 0.5 })
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-2">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
            THE LEGEND · ONE KEYBOARD <Info id="legend.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-balance text-amber sm:text-5xl">Satoshi’s Keyboard</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">There is exactly one. A Primal Ancient Legendary and 21,000,000 key take it, and it stays only with a keeper who keeps winning.</p>
        </header>

        <section className="grid items-center gap-6 lg:grid-cols-[1.15fr_1fr]">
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
                NO. 1 OF 1
              </text>
            </svg>
          </div>

          <div>
            <p className="text-[10px] tracking-[0.3em] text-amber-dim">{yours ? 'YOU HOLD IT' : 'THE KEEPER'}</p>
            <p className="font-forge text-5xl font-bold text-amber">Keeper No. {current.no}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
              <span className="rounded-sm border border-amber px-1.5 py-0.5 font-bold text-amber">
                {current.handle} · KEEPER No. {current.no}
              </span>
              <span className="text-amber-dim">held {fmtDays(daysHeld(current, now))}</span>
              <Info id="legend.keeper" />
            </p>

            <div className={`mt-4 rounded-md border-2 p-3 ${shielded ? 'border-data' : 'border-ember'}`}>
              <p className={`flex items-center gap-1.5 text-lg font-bold tracking-[0.12em] ${shielded ? 'text-data' : 'animate-pulse text-ember'}`}>
                {shielded ? 'PROTECTED TODAY' : 'VULNERABLE TODAY'} <Info id="legend.shield" />
              </p>
              <p className="mt-1 text-xs text-amber/90">
                {shielded
                  ? 'A 1 KEYS shield came out of a Craft reward at the last cutoff. Nobody can take it until the next cutoff.'
                  : yours
                    ? 'No shield: any Primal Ancient Legendary owner who pays today takes it from you. Earn a reward in any Craft KEYS lane at the cutoff to raise the shield.'
                    : 'No Craft reward at the last cutoff, so no shield. Any Primal Ancient Legendary owner who pays today takes it.'}
              </p>
              <p className="mt-2 text-xs tabular-nums text-amber-dim">
                next cutoff in <b className="text-amber">{fmtDuration(cutoffIn)}</b> <Info id="craft.cutoff" className="align-middle" /> · {fmtInt(watching.length)} Primal Ancient Legendary owners watching: {watching.slice(0, 3).join(', ')}
                {watching.length > 3 ? '…' : ''}
              </p>
            </div>

            {!yours && (
              <div className="mt-4 rounded-md border border-line bg-panel p-3 text-xs">
                <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                  TO CLAIM IT <Info id="legend.handoff" />
                </p>
                <ul className="mt-2 space-y-1.5">
                  <Requirement ok={pal != null}>
                    A Primal Ancient Legendary keyboard{pal ? ` · ${displayName(pal)} No. ${pal.serial}` : ''}.{' '}
                    {!pal && (
                      <Link to="/forge" className="text-amber underline decoration-amber-dim underline-offset-2">
                        The forge ends at 250x
                      </Link>
                    )}
                  </Requirement>
                  <Requirement ok={enoughKeys}>21,000,000 key (0.21 KEYS) · you have {fmtKeys(keyBalance, 2)}</Requirement>
                  <Requirement ok={!shielded}>The keeper has no shield today</Requirement>
                </ul>
                <button
                  type="button"
                  disabled={!canClaim}
                  onPointerDown={() => {
                    play('heartbeat', { gain: 0.6 })
                    setConfirmOpen(true)
                  }}
                  className="pressable mt-3 w-full rounded-md bg-ember px-4 py-2.5 font-bold tracking-[0.1em] text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  CLAIM THE THRONE
                </button>
              </div>
            )}
            {yours && (
              <p className="mt-4 text-xs text-amber/90">
                The keyboard is yours at 250x. Keep it by winning:{' '}
                <Link to="/terminal" onClick={() => useGame.getState().setTerminalMode('ranked')} className="text-amber underline decoration-amber-dim underline-offset-2">
                  trade in Craft
                </Link>{' '}
                and finish in a paid rank before the cutoff.
              </p>
            )}
          </div>
        </section>

        <section className="mt-8 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          {[
            { title: 'The handoff', body: 'A Primal Ancient Legendary plus 21,000,000 key. It burns into the keyboard; the old keeper loses everything.', info: <Info id="legend.handoff" /> },
            { title: 'The daily shield', body: '1 KEYS a day, only from a Craft reward. No reward, no shield.', info: <Info id="legend.shield" /> },
            { title: 'What the keeper gets', body: 'A unique look, the Keeper title everywhere, a permanent record, vote weight. 250x, nothing more.', info: <Info id="legend.keeper" /> },
            { title: 'The vault rule', body: 'Updatable in the free version; audited and locked once there is revenue.', info: <Info id="legend.vault" /> },
          ].map((c) => (
            <div key={c.title} className="rounded-md border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 font-bold text-amber">
                {c.title} {c.info}
              </p>
              <p className="mt-1 text-amber/80">{c.body}</p>
            </div>
          ))}
        </section>

        <section className="mt-8">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.3em] text-amber-dim">
            EVERY KEEPER · A PERMANENT RECORD <Info id="legend.record" />
          </p>
          <ol className="mt-2 divide-y divide-line/60 rounded-md border border-line bg-panel text-xs">
            {keepers.map((k) => (
              <li key={`${k.no}-${k.handle}`} className={`grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-3 px-3 py-2 ${k.you ? 'bg-amber/10' : ''}`}>
                <span className="font-forge text-base font-bold text-amber">No. {k.no}</span>
                <span className="min-w-0">
                  <span className="block truncate font-bold text-amber">
                    {k.handle}
                    {k.until == null ? ' · holds it now' : ''}
                  </span>
                  <span className="block truncate text-[10px] text-amber-dim">
                    {k.how} · burned Primal Ancient Legendary No. {k.palSerial}
                  </span>
                </span>
                <span className="text-right tabular-nums text-amber-dim">
                  {fmtDate(k.since)}
                  <br />
                  {fmtDays(daysHeld(k, now))}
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
            <Dialog.Title className="font-forge text-2xl font-bold">Claim Satoshi’s Keyboard?</Dialog.Title>
            <Dialog.Description className="mt-1 text-xs text-amber-dim">From Keeper No. {current.no}, {current.handle}.</Dialog.Description>
            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-amber/90">
              <li>{pal ? `${displayName(pal)} No. ${pal.serial}` : 'Your Primal Ancient Legendary'} burns into Satoshi’s Keyboard. It will not come back as a Primal Ancient Legendary.</li>
              <li>You pay 21,000,000 key (0.21 KEYS). It goes to the company’s for-sale stock.</li>
              <li>Whoever pays on a day your shield is down takes it, and you lose both.</li>
            </ul>
            <div className="mt-4 flex gap-2">
              <button type="button" onPointerDown={claim} className="pressable flex-1 rounded-md bg-ember px-3 py-2.5 font-bold text-ink">
                Burn my Primal Ancient Legendary and claim
              </button>
              <Dialog.Close className="rounded-md border border-line px-3 py-2 text-sm text-amber">Not now</Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
