import { toString as qrToString } from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '../config/demo-params'
import { clock } from '../core/clock'
import { createRng } from '../core/rng'
import { fmtAmount, fmtDuration } from '../core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { giftCode, inviteCode, inviteStage } from '../sim/growth'
import { makeHandle } from '../sim/handles'
import { networkFeeInH2O } from '../sim/nft'
import { useQuote, useWatchSymbols } from '../store/prices'
import { useGame, type GiftEntry } from '../store/store'
import { palette } from '../theme/palette'

function Qr({ text, size = 132 }: { text: string; size?: number }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let alive = true
    void qrToString(text, { type: 'svg', margin: 1, color: { dark: palette.accent, light: palette.ink } }).then((out: string) => {
      if (alive) setSvg(out)
    })
    return () => {
      alive = false
    }
  }, [text])
  return <div aria-label="QR code" role="img" className="shrink-0 overflow-hidden rounded-sm border border-line" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />
}

const STAGES = ['sent', 'joined', 'playing'] as const
const SOL_WATCH = ['SOLUSDT'] as const

function giftStatus(g: GiftEntry, now: number): { label: string; tone: string } {
  if (g.status === 'claimed') return { label: `Claimed by ${g.friend ?? 'your friend'} in Jupiter Mobile`, tone: 'text-data' }
  if (g.status === 'returned') return { label: 'Not claimed: returned to you', tone: 'text-amber-dim' }
  if (g.status === 'clawed-back') return { label: 'Taken back before anyone claimed it', tone: 'text-amber-dim' }
  return { label: `Waiting to be claimed · returns in ${fmtDuration(g.expiresAt - now)}`, tone: 'text-amber' }
}

export function Invite() {
  const wallet = useGame((s) => s.wallet)
  const seed = useGame((s) => s.worldSeed)
  const invites = useGame((s) => s.invites)
  const gifts = useGame((s) => s.gifts)
  const h2o = useGame((s) => s.balances.h2o)
  const now = useClockNow(1_000)
  const [amount, setAmount] = useState('10')

  const code = wallet ? inviteCode(wallet.address) : '--------'
  const link = `ch1.online/i/${code}`
  useWatchSymbols(SOL_WATCH)
  const solUsd = useQuote('SOLUSDT')?.price ?? DEMO.nft.solUsdFallback
  const fee = networkFeeInH2O(solUsd, DEMO.nft.h2oUsd, DEMO.nft.marginPct)
  const giftH2O = Math.max(0, Math.round((Number.parseFloat(amount) || 0) * 100) / 100)
  const canGift = wallet != null && giftH2O > 0 && h2o + 1e-9 >= giftH2O + fee
  const latest = gifts[0] ?? null
  const friendFor = useMemo(() => (n: number) => makeHandle(createRng(`${seed}:friend:${n}`)), [seed])

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      pushToast({ tone: 'good', title: `${what} copied` })
    } catch {
      pushToast({ tone: 'info', title: `Copy it by hand: ${text}` })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="text-[10px] tracking-[0.35em] text-amber-dim">INVITE AND GIFT</p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">Bring someone to the keyboard</h1>
        </header>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-line bg-panel p-4 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              INVITE <Info id="invite.page" />
            </p>
            <div className="mt-3 flex gap-3">
              <Qr text={`https://${link}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] tracking-[0.2em] text-amber-dim">YOUR LINK · DEMO</p>
                <p className="truncate text-sm font-bold text-amber">{link}</p>
                <button type="button" disabled={!wallet} onPointerDown={() => void copy(`https://${link}`, 'Invite link')} className="mt-2 rounded-sm border border-amber-dim px-2 py-1 text-amber hover:border-amber disabled:opacity-40">
                  Copy link
                </button>
                <p className="mt-2 text-amber/90">
                  You both earn {DEMO.invite.inviterGold} gold the moment they start playing. Signing up alone earns nothing, so a bot that never plays earns nothing.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!wallet}
              onPointerDown={(e) => {
                useGame.getState().sendInvite(friendFor(invites.length + 1), clock.now())
                play('whoosh', { gain: 0.4 })
                emitAt(e.currentTarget, 'spark', 16, 0.8)
              }}
              className="pressable mt-3 rounded-md bg-amber px-3 py-2 font-bold text-ink disabled:opacity-40"
            >
              Try it with a demo friend
            </button>
            {invites.length > 0 && (
              <ul className="mt-3 space-y-2">
                {invites.map((inv) => {
                  const stage = inviteStage(inv.createdAt, now)
                  const at = STAGES.indexOf(stage)
                  return (
                    <li key={inv.id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2">
                        <b className="text-amber">{inv.handle}</b>
                        <span className={`flex items-center gap-1.5 ${inv.rewarded ? 'text-data' : 'text-amber-dim'}`}>
                          {inv.rewarded ? `+${DEMO.invite.inviterGold} gold for you · +${DEMO.invite.inviteeGold} for them` : 'reward waits for their first game'} <Info id="invite.page" />
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] tracking-[0.15em]">
                        {STAGES.map((s, i) => (
                          <span key={s} className={`rounded-sm border px-1.5 py-0.5 text-center ${i <= at ? 'border-amber text-amber' : 'border-line text-amber-faint'}`}>
                            {s === 'sent' ? 'LINK SENT' : s === 'joined' ? 'SIGNED UP' : 'PLAYING'}
                          </span>
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="rounded-lg border border-line bg-panel p-4 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              GIFT H2O · JUPITER SEND <Info id="gift.page" />
            </p>
            <p className="mt-2 text-amber/90">For a friend with no wallet yet. They claim it in Jupiter Mobile, which creates their wallet, and they play with it.</p>
            <label htmlFor="gift-amount" className="mt-3 block text-[10px] tracking-[0.2em] text-amber-dim">
              AMOUNT
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="gift-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                className="w-28 rounded-sm border border-line bg-ink px-2 py-1.5 tabular-nums text-amber outline-none focus:border-amber"
              />
              <span className="text-amber-dim">H2O</span>
              {[5, 10, 25].map((n) => (
                <button key={n} type="button" onPointerDown={() => setAmount(String(n))} className="rounded-sm border border-line px-2 py-0.5 text-[10px] text-amber-dim hover:text-amber">
                  {n}
                </button>
              ))}
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-1.5 tabular-nums text-amber-dim">
              Network fee {fmtAmount(fee, 2)} H2O · you have {fmtAmount(h2o, 2)} H2O · no other fee <Info id="craft.fee" />
            </p>
            <button
              type="button"
              disabled={!canGift}
              onPointerDown={(e) => {
                const t = clock.now()
                if (useGame.getState().sendGift({ h2o: giftH2O, feeH2O: fee, code: giftCode(`${seed}:${t}`), now: t })) {
                  play('chime', { gain: 0.6 })
                  emitAt(e.currentTarget, 'keycap', 18, 0.9)
                }
              }}
              className="pressable mt-3 rounded-md bg-data px-3 py-2 font-bold text-ink disabled:opacity-40"
            >
              Create gift link
            </button>

            {latest && latest.status === 'waiting' && (
              <div className="mt-3 flex gap-3 rounded-md border border-data-dim p-2.5">
                <Qr text={`JUPITER SEND DEMO ${latest.code}`} size={112} />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] tracking-[0.2em] text-amber-dim">INVITE CODE · DEMO</p>
                  <p className="break-all font-bold text-data">{latest.code}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-ember">
                    The code works like a key: whoever holds it holds the H2O. <Info id="gift.code" />
                  </p>
                  <button type="button" onPointerDown={() => void copy(latest.code, 'Invite code')} className="mt-2 rounded-sm border border-line px-2 py-1 text-amber hover:border-amber-dim">
                    Copy code
                  </button>
                </div>
              </div>
            )}

            {gifts.length > 0 && (
              <ul className="mt-3 space-y-2">
                {gifts.map((g, i) => {
                  const status = giftStatus(g, now)
                  return (
                    <li key={g.id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <b className="text-amber">{fmtAmount(g.h2o, 2)} H2O</b>
                        <span className={status.tone}>{status.label}</span>
                      </div>
                      {g.status === 'waiting' && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onPointerDown={() => {
                              useGame.getState().claimGift(g.id, friendFor(100 + gifts.length - i), clock.now())
                              play('chime', { gain: 0.5 })
                            }}
                            className="rounded-sm border border-data px-2 py-1 text-data"
                          >
                            Friend claims · demo
                          </button>
                          <button type="button" onPointerDown={() => useGame.getState().clawBackGift(g.id, clock.now())} className="rounded-sm border border-line px-2 py-1 text-amber-dim hover:text-amber">
                            Take it back
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="mt-3 text-[10px] text-amber-faint">
              Unclaimed gifts return to you after {Math.round(DEMO.gift.expiryMs / 3_600_000)} hours (demo). Claiming works only in Jupiter Mobile. Invite gold still comes when your friend starts playing.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
