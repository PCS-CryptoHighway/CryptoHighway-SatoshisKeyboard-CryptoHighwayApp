import type { TFunction } from 'i18next'
import { toString as qrToString } from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { pushToast } from '../components/fx/toastStore'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { clock } from '../core/clock'
import { createRng } from '@ch/sk-core/core/rng'
import { fmtAmount, fmtDuration } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { useTranslation } from '../i18n'
import { giftCode, inviteCode, inviteStage } from '@ch/sk-core/rules/growth'
import { SIM_CROWD } from '@ch/sk-core/rules/crowd'
import { makeHandle } from '@ch/sk-core/rules/handles'
import { networkFeeInH2O } from '@ch/sk-core/rules/nft'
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
  const { t } = useTranslation('growth')
  return <div aria-label={t('invite.qr')} role="img" className="shrink-0 overflow-hidden rounded-sm border border-line" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />
}

const STAGES = ['sent', 'joined', 'playing'] as const
const SOL_WATCH = ['SOLUSDT'] as const

function giftStatus(g: GiftEntry, now: number, t: TFunction): { label: string; tone: string } {
  if (g.status === 'claimed') return { label: t('gift.claimedBy', { friend: g.friend ?? t('gift.yourFriend') }), tone: 'text-data' }
  if (g.status === 'returned') return { label: t('gift.returned'), tone: 'text-amber-dim' }
  if (g.status === 'clawed-back') return { label: t('gift.clawedBack'), tone: 'text-amber-dim' }
  return { label: t('gift.waiting', { left: fmtDuration(g.expiresAt - now) }), tone: 'text-amber' }
}

export function Invite() {
  const { t } = useTranslation('growth')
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
  // KARAR 21: a friend is a real player who joins through your link (game server). No made-up friend stands in.
  const friendFor = useMemo(() => (SIM_CROWD ? (n: number) => makeHandle(createRng(`${seed}:friend:${n}`)) : null), [seed])

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      pushToast({ tone: 'good', title: t('toast.copied', { what }) })
    } catch {
      pushToast({ tone: 'info', title: t('toast.byHand', { text }) })
    }
  }

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('invite.eyebrow')}</p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('invite.title')}</h1>
        </header>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-line bg-panel p-4 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('invite.section')} <Info id="invite.page" />
            </p>
            <div className="mt-3 flex gap-3">
              <Qr text={`https://${link}`} />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('invite.yourLink')}</p>
                <p className="truncate text-sm font-bold text-amber">{link}</p>
                <button type="button" disabled={!wallet} onPointerDown={() => void copy(`https://${link}`, t('invite.linkWhat'))} className="mt-2 rounded-sm border border-amber-dim px-2 py-1 text-amber hover:border-amber disabled:opacity-40">
                  {t('invite.copyLink')}
                </button>
                <p className="mt-2 text-amber/90">
                  {t('invite.rule', { gold: DEMO.invite.inviterGold })}
                </p>
              </div>
            </div>
            {friendFor ? (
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
                {t('invite.tryDemo')}
              </button>
            ) : (
              <p className="mt-3 text-amber-dim">{t('invite.realOnly')}</p>
            )}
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
                          {inv.rewarded ? t('invite.rewarded', { you: DEMO.invite.inviterGold, them: DEMO.invite.inviteeGold }) : t('invite.rewardWaits')} <Info id="invite.page" />
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] tracking-[0.15em]">
                        {STAGES.map((s, i) => (
                          <span key={s} className={`rounded-sm border px-1.5 py-0.5 text-center ${i <= at ? 'border-amber text-amber' : 'border-line text-amber-faint'}`}>
                            {t(`invite.stage.${s}`)}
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
              {t('gift.section')} <Info id="gift.page" />
            </p>
            <p className="mt-2 text-amber/90">{t('gift.lead')}</p>
            <label htmlFor="gift-amount" className="mt-3 block text-[10px] tracking-[0.2em] text-amber-dim">
              {t('gift.amount')}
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
              {t('gift.fee', { fee: fmtAmount(fee, 2), have: fmtAmount(h2o, 2) })} <Info id="craft.fee" />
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
              {t('gift.create')}
            </button>

            {latest && latest.status === 'waiting' && (
              <div className="mt-3 flex gap-3 rounded-md border border-data-dim p-2.5">
                <Qr text={`GIFT H2O · IN-GAME · ${latest.code}`} size={112} />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('gift.codeTitle')}</p>
                  <p className="break-all font-bold text-data">{latest.code}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-ember">
                    {t('gift.codeWarning')} <Info id="gift.code" />
                  </p>
                  <button type="button" onPointerDown={() => void copy(latest.code, t('gift.codeWhat'))} className="mt-2 rounded-sm border border-line px-2 py-1 text-amber hover:border-amber-dim">
                    {t('gift.copyCode')}
                  </button>
                </div>
              </div>
            )}

            {gifts.length > 0 && (
              <ul className="mt-3 space-y-2">
                {gifts.map((g, i) => {
                  const status = giftStatus(g, now, t)
                  return (
                    <li key={g.id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <b className="text-amber">{fmtAmount(g.h2o, 2)} H2O</b>
                        <span className={status.tone}>{status.label}</span>
                      </div>
                      {g.status === 'waiting' && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {friendFor && (
                            <button
                              type="button"
                              onPointerDown={() => {
                                useGame.getState().claimGift(g.id, friendFor(100 + gifts.length - i), clock.now())
                                play('chime', { gain: 0.5 })
                              }}
                              className="rounded-sm border border-data px-2 py-1 text-data"
                            >
                              {t('gift.friendClaims')}
                            </button>
                          )}
                          <button type="button" onPointerDown={() => useGame.getState().clawBackGift(g.id, clock.now())} className="rounded-sm border border-line px-2 py-1 text-amber-dim hover:text-amber">
                            {t('gift.takeBack')}
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="mt-3 text-[10px] text-amber-faint">
              {t('gift.footer', { hours: Math.round(DEMO.gift.expiryMs / 3_600_000) })}
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
