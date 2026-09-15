import { motion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Info } from '../components/info/Info'
import { AppBar, Flame } from '../components/layout/AppBar'
import { fmtDays, fmtInt } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { COUNCIL_SEATS, council, dayIndex, palOwners, playerSeat, seatChanges } from '../sim/community'
import { DAY_MS } from '../sim/competition'
import { useGame } from '../store/store'

const fmtDay = (day: number) => new Date(day * DAY_MS).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Topics under the council's scope, at design stage (demo).
const CONSULTATIONS = [
  { scope: 'Modes and modules', title: 'Merge Fall speed curve', stage: 'Members are testing the design build' },
  { scope: 'AI agent behavior', title: 'Should the AI read the cost line aloud before a 250x battery?', stage: 'Feedback open' },
  { scope: 'Season themes and events', title: 'Three theme drafts for Season 4', stage: 'The chosen three go to the player vote' },
] as const

export function Council() {
  const seed = useGame((s) => s.worldSeed)
  const streak = useGame((s) => s.streak.days)
  const hasPal = useGame((s) => s.keyboards.some((k) => k.tier === 'pal' && k.trialEndsAt == null))
  const now = useClockNow(5_000)
  const today = dayIndex(now)
  const owners = useMemo(() => palOwners(seed, today), [seed, today])
  const { seats, waitlist } = useMemo(() => council(owners), [owners])
  const changes = useMemo(() => seatChanges(seed, today, 14), [seed, today])
  const me = playerSeat(owners, hasPal, streak)
  const [picked, setPicked] = useState(0)
  const seat = seats[picked] ?? seats[0]
  const maxStreak = Math.max(1, ...seats.map((s) => s.streak))
  const lastSeat = seats[COUNCIL_SEATS - 1]

  const C = 210
  const R = 168

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
            DESIGN COUNCIL · 21 SEATS <Info id="council.page" />
          </p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">The round table</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">
            Twenty-one Primal Ancient Legendary owners with the longest unbroken Daily Streak. Break the streak and the seat passes on the same day.
          </p>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <section className="rounded-lg border border-line bg-panel p-3">
            <svg viewBox="0 0 420 420" className="mx-auto h-auto w-full max-w-[440px]" role="img" aria-label="Twenty-one seats around the council table">
              <circle cx={C} cy={C} r={112} className="fill-panel-2 stroke-amber-dim" strokeWidth={2} />
              <circle cx={C} cy={C} r={96} fill="none" className="stroke-line" strokeWidth={1} />
              <text x={C} y={C - 4} textAnchor="middle" className="fill-amber font-forge text-[46px] font-bold">
                21
              </text>
              <text x={C} y={C + 22} textAnchor="middle" className="fill-amber-dim text-[11px] tracking-[0.4em]">
                SEATS
              </text>
              {seats.map((s, i) => {
                const a = -Math.PI / 2 + (i / COUNCIL_SEATS) * Math.PI * 2
                const x = C + Math.cos(a) * R
                const y = C + Math.sin(a) * R
                const glow = 0.3 + 0.7 * (Math.log(1 + s.streak) / Math.log(1 + maxStreak))
                const on = i === picked
                return (
                  <g key={s.handle} onPointerDown={() => setPicked(i)} className="cursor-pointer">
                    <line x1={C + Math.cos(a) * 114} y1={C + Math.sin(a) * 114} x2={x} y2={y} className="stroke-line" strokeWidth={1} />
                    <circle cx={x} cy={y} r={on ? 19 : 16} className="fill-amber" opacity={glow * 0.35} />
                    <circle cx={x} cy={y} r={on ? 15 : 12} className={on ? 'fill-amber stroke-amber' : 'fill-ink stroke-amber'} strokeWidth={on ? 2 : 1.5} opacity={on ? 1 : glow} />
                    <text x={x} y={y + 4} textAnchor="middle" className={`${on ? 'fill-ink' : 'fill-amber'} text-[10px] font-bold`}>
                      {s.seat}
                    </text>
                  </g>
                )
              })}
            </svg>
            {seat && (
              <motion.div key={seat.handle} initial={{ y: 4 }} animate={{ y: 0 }} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-xs">
                <span>
                  <span className="text-amber-dim">Seat {seat.seat} · </span>
                  <b className="text-amber">{seat.handle}</b>
                </span>
                <span className="flex items-center gap-1 tabular-nums">
                  <Flame /> {fmtDays(seat.streak)} · since {fmtDay(seat.lastBreakDay)}
                </span>
              </motion.div>
            )}
          </section>

          <section className="space-y-4">
            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                YOUR SEAT <Info id="council.seats" />
              </p>
              {me.eligible ? (
                <p className="mt-1 text-sm">
                  {me.seated ? (
                    <b className="text-data">You hold seat {me.rank}.</b>
                  ) : (
                    <>
                      <b className="text-amber">Next in line at {me.rank}.</b> <span className="text-amber-dim">Seat 21 needs {fmtDays(me.gap)} more.</span>
                    </>
                  )}
                </p>
              ) : (
                <p className="mt-1 text-amber/90">
                  {me.reason} Your streak: <b className="text-amber">{fmtDays(streak)}</b>. Seat 21 holds {fmtDays(lastSeat?.streak ?? 0)}.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                SEAT CHANGES · LAST 14 DAYS <Info id="council.seats" />
              </p>
              {changes.length === 0 ? (
                <p className="mt-1 text-amber-dim">No streak broke at the table in the last 14 days.</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {changes.slice(0, 6).map((c) => (
                    <li key={`${c.day}-${c.lost}`} className="tabular-nums">
                      <span className="text-amber-dim">{fmtDay(c.day)} · </span>
                      <span className="text-ember">{c.lost}</span> broke a {fmtInt(c.brokenStreak)}-day streak <span className="text-amber-dim">→ seat to</span> <span className="text-data">{c.to}</span> ({fmtDays(c.toStreak)})
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
                NEXT IN LINE <Info id="council.seats" />
              </p>
              <ol className="mt-1 space-y-0.5 tabular-nums">
                {waitlist.map((w, i) => (
                  <li key={w.handle} className="flex justify-between">
                    <span>
                      <span className="text-amber-dim">{COUNCIL_SEATS + i + 1}. </span>
                      {w.handle}
                    </span>
                    <span className="text-amber-dim">{fmtDays(w.streak)}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </div>

        <section className="mt-5 grid gap-3 text-xs md:grid-cols-2">
          <div className="rounded-lg border border-line bg-panel p-3">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              WHAT THE COUNCIL DOES <Info id="council.power" />
            </p>
            <dl className="mt-2 grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5">
              <dt className="text-amber-dim">Power</dt>
              <dd>Advice. The final call stays with the company.</dd>
              <dt className="text-amber-dim">Binding</dt>
              <dd>Only approving disqualification notes the company proposes.</dd>
              <dt className="text-amber-dim">In scope</dt>
              <dd>New modes and modules, visuals and sound, the AI agent’s behavior, season themes and events.</dd>
              <dt className="text-amber-dim">Out of scope</dt>
              <dd>The economy, new items and tiers, the Craft market set, the new-player experience.</dd>
              <dt className="text-amber-dim">Testing</dt>
              <dd>Design builds only. Released content opens for members and everyone at the same moment.</dd>
            </dl>
          </div>
          <div className="rounded-lg border border-line bg-panel p-3">
            <p className="text-[10px] tracking-[0.22em] text-amber-dim">ON THE TABLE NOW · DEMO</p>
            <ul className="mt-2 space-y-2">
              {CONSULTATIONS.map((c) => (
                <li key={c.title}>
                  <p className="text-[10px] tracking-[0.15em] text-amber-faint">{c.scope.toUpperCase()}</p>
                  <p className="font-bold text-amber">{c.title}</p>
                  <p className="text-amber-dim">{c.stage}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  )
}
