import { toString as qrToString } from 'qrcode'
import { useEffect, useState } from 'react'
import { INVITE_STAGES, type GiftRow } from '../api/topluluk'
import { pushToast } from '../components/fx/toastStore'
import { ServerLine, refusalMsg } from '../components/community/ServerLine'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { AccountGate } from '../components/wallet/AccountGate'
import { fmtDuration, fmtInt } from '@ch/sk-core/core/format'
import { useClockNow } from '../core/useTicker'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { useTranslation } from '../i18n'
import { acceptInviteOnServer, claimGiftOnServer, useServerGifts, useServerInvite } from '../store/sunucu/topluluk'
import { palette } from '../theme/palette'
import { currentLang } from '../i18n/lang'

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

// The server's refusals the screen words itself (davet.service.ts davetKabul, hediye.service.ts hediyeAl).
const INVITE_REFUSALS = ['INVITE_CODE_INVALID', 'INVITE_NOT_FOUND', 'INVITE_SELF', 'ALREADY_INVITED', 'ACCOUNT_REQUIRED'] as const
const GIFT_REFUSALS = ['GIFT_CODE_INVALID', 'GIFT_NOT_FOUND', 'GIFT_CLAIMED', 'GIFT_RETURNED', 'NOT_FRIEND', 'ACCOUNT_REQUIRED'] as const
const STAGE_KEY = { SENT: 'sent', JOINED: 'joined', PLAYING: 'playing' } as const

function CodeForm({ id, label, button, onSubmit }: { id: string; label: string; button: string; onSubmit: (code: string) => Promise<boolean> }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!code.trim() || busy) return
        setBusy(true)
        void onSubmit(code).then((ok) => {
          setBusy(false)
          if (ok) setCode('')
        })
      }}
    >
      <label htmlFor={id} className="block text-[10px] tracking-[0.2em] text-amber-dim">
        {label}
      </label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          value={code}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))}
          className="min-w-0 flex-1 rounded-sm border border-line bg-ink px-2 py-1.5 text-amber outline-none focus:border-amber"
        />
        <button type="submit" disabled={!code.trim() || busy} className="pressable rounded-md border border-amber-dim px-3 py-1.5 text-amber disabled:opacity-40">
          {button}
        </button>
      </div>
    </form>
  )
}

export function Invite() {
  const { t } = useTranslation('growth')
  // KARAR 21: the code, the link, the people who joined through it and every gift are the game server's. No local
  // link, no generated code, no stand-in friend: without the server's answer each card says why it is empty.
  const inviteAnswer = useServerInvite()
  const giftsAnswer = useServerGifts()
  const invite = inviteAnswer?.ok ? inviteAnswer.data : null
  const gifts = giftsAnswer?.ok ? giftsAnswer.data : null
  const now = useClockNow(1_000)
  const unnamed = t('legend:unnamed')

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      pushToast({ tone: 'good', title: t('toast.copied', { what }) })
    } catch {
      pushToast({ tone: 'info', title: t('toast.byHand', { text }) })
    }
  }

  const accept = async (code: string) => {
    const r = await acceptInviteOnServer(code)
    if (r.ok) {
      play('chime', { gain: 0.6 })
      pushToast({ tone: 'good', title: { key: 'growth:invite.accepted', params: { name: r.data.inviter.username ?? unnamed } } })
      return true
    }
    play('hiss', { gain: 0.5 })
    pushToast({ tone: 'risk', title: refusalMsg(r, INVITE_REFUSALS, 'growth:invite.refused') })
    return false
  }

  const claim = async (code: string, el?: HTMLElement) => {
    const r = await claimGiftOnServer(code)
    if (r.ok) {
      play('chime', { gain: 0.6 })
      if (el) emitAt(el, 'keycap', 18, 0.9)
      pushToast({ tone: 'good', title: { key: 'growth:gift.claimedItem', params: { qty: fmtInt(r.data.qty, currentLang()), item: r.data.itemCode } } })
      return true
    }
    play('hiss', { gain: 0.5 })
    pushToast({ tone: 'risk', title: refusalMsg(r, GIFT_REFUSALS, 'growth:gift.refused') })
    return false
  }

  const giftLine = (g: GiftRow) => t('gift.item', { qty: fmtInt(g.qty, currentLang()), item: g.itemCode, level: g.level })
  const giftState = (g: GiftRow) =>
    g.status === 'CLAIMED' ? t('gift.statusClaimed') : g.status === 'RETURNED' ? t('gift.statusReturned') : t('gift.waitingServer', { left: fmtDuration(Date.parse(g.expiresAt) - now) })

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4">
          <p className="text-[10px] tracking-[0.35em] text-amber-dim">{t('invite.eyebrow')}</p>
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('invite.title')}</h1>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-line bg-panel p-4 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('invite.section')} <Info id="invite.page" />
            </p>
            {!invite && <ServerLine answer={inviteAnswer} className="mt-3" />}
            {invite?.linkRequired && <AccountGate line={<span className="text-amber/90">{t('invite.linkRequired')}</span>} framed={false} className="mt-3 text-xs" />}
            {invite?.code && invite.link && (
              <div className="mt-3 flex gap-3">
                <Qr text={invite.link} />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('invite.yourCode')}</p>
                  <p className="truncate text-lg font-bold tracking-[0.12em] text-amber">{invite.code}</p>
                  <p className="mt-1 text-[10px] tracking-[0.2em] text-amber-dim">{t('invite.appLink')}</p>
                  <p className="truncate text-amber/90">{invite.link}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" onPointerDown={() => void copy(invite.code!, t('invite.codeWhat'))} className="rounded-sm border border-amber-dim px-2 py-1 text-amber hover:border-amber">
                      {t('invite.copyCode')}
                    </button>
                    <button type="button" onPointerDown={() => void copy(invite.link!, t('invite.linkWhat'))} className="rounded-sm border border-line px-2 py-1 text-amber-dim hover:text-amber">
                      {t('invite.copyLink')}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {invite && <p className="mt-3 text-amber/90">{t('invite.rule', { gold: invite.reward.inviterGold })}</p>}

            {invite && (
              <p className="mt-2 tabular-nums text-amber-dim">
                {t('invite.totals', { sent: fmtInt(invite.totals.SENT, currentLang()), joined: fmtInt(invite.totals.JOINED, currentLang()), playing: fmtInt(invite.totals.PLAYING, currentLang()), gold: fmtInt(invite.totals.goldEarned, currentLang()) })}
              </p>
            )}
            {invite?.invites.length === 0 && <p className="mt-3 text-amber-dim">{t('invite.realOnly')}</p>}
            {invite && invite.invites.length > 0 && (
              <ul className="mt-3 space-y-2">
                {invite.invites.map((inv) => {
                  const at = INVITE_STAGES.indexOf(inv.stage)
                  return (
                    <li key={inv.id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2">
                        <b className="text-amber">{inv.username ?? unnamed}</b>
                        <span className={`flex items-center gap-1.5 ${inv.rewardedAt ? 'text-data' : 'text-amber-dim'}`}>
                          {inv.rewardedAt ? t('invite.rewarded', { you: invite.reward.inviterGold, them: invite.reward.inviteeGold }) : t('invite.rewardWaits')} <Info id="invite.page" />
                        </span>
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] tracking-[0.15em]">
                        {INVITE_STAGES.map((s, i) => (
                          <span key={s} className={`rounded-sm border px-1.5 py-0.5 text-center ${i <= at ? 'border-amber text-amber' : 'border-line text-amber-faint'}`}>
                            {t(`invite.stage.${STAGE_KEY[s]}`)}
                          </span>
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            {invite?.invitedBy ? (
              <p className="mt-3 rounded-md border border-line p-2 text-amber/90">
                {t('invite.invitedBy', { name: invite.invitedBy.username ?? unnamed, stage: t(`invite.stage.${STAGE_KEY[invite.invitedBy.stage]}`) })}{' '}
                {invite.invitedBy.rewardedAt ? t('invite.invitedRewarded', { gold: invite.invitedBy.goldEarned }) : t('invite.rewardWaits')}
              </p>
            ) : (
              invite && <CodeForm id="invite-code" label={t('invite.haveCode')} button={t('invite.acceptCode')} onSubmit={accept} />
            )}
          </section>

          <section className="rounded-lg border border-line bg-panel p-4 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.22em] text-amber-dim">
              {t('gift.sectionItems')} <Info id="gift.page" />
            </p>
            {!gifts && <ServerLine answer={giftsAnswer} className="mt-2" quiet />}
            {gifts && (
              <>
                <p className="mt-2 text-amber/90">{t('gift.rules', { days: Math.round(gifts.rules.returnAfterMs / 86_400_000) })}</p>
                <CodeForm id="gift-code" label={t('gift.haveCode')} button={t('gift.claim')} onSubmit={(code) => claim(code)} />

                <p className="mt-4 text-[10px] tracking-[0.2em] text-amber-dim">{t('gift.received')}</p>
                {gifts.received.length === 0 && <p className="mt-1 text-amber-dim">{t('gift.noneReceived')}</p>}
                <ul className="mt-1 space-y-2">
                  {gifts.received.map((g) => (
                    <li key={g.id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <b className="text-amber">{giftLine(g)}</b>
                        <span className={g.status === 'WAITING' ? 'text-amber' : 'text-amber-dim'}>{giftState(g)}</span>
                      </div>
                      <p className="mt-0.5 text-amber-dim">{t('gift.from', { name: g.from.username ?? unnamed })}</p>
                      {g.status === 'WAITING' && (
                        <button type="button" onPointerDown={(e) => void claim(g.code, e.currentTarget)} className="mt-2 rounded-sm border border-data px-2 py-1 text-data">
                          {t('gift.claim')}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>

                <p className="mt-4 text-[10px] tracking-[0.2em] text-amber-dim">{t('gift.sent')}</p>
                {gifts.sent.length === 0 && <p className="mt-1 text-amber-dim">{t('gift.noneSent')}</p>}
                <ul className="mt-1 space-y-2">
                  {gifts.sent.map((g) => (
                    <li key={g.id} className="rounded-md border border-line p-2">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <b className="text-amber">{giftLine(g)}</b>
                        <span className={g.status === 'CLAIMED' ? 'text-data' : 'text-amber-dim'}>{giftState(g)}</span>
                      </div>
                      <p className="mt-0.5 text-amber-dim">{t('gift.to', { name: g.to.username ?? unnamed })}</p>
                      {g.status === 'WAITING' && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="break-all font-bold text-data">{g.code}</span>
                          <button type="button" onPointerDown={() => void copy(g.code, t('gift.codeWhat'))} className="rounded-sm border border-line px-2 py-1 text-amber hover:border-amber-dim">
                            {t('gift.copyCode')}
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>

                {/* H2O stays in the drawer until the server opens it (SK_GIFTS_ENABLED daily cap, M3 §5.9). */}
                {!gifts.rules.h2oGiftable && (
                  <div className="mt-4 rounded-md border border-line p-2.5">
                    <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('gift.h2oTitle')}</p>
                    <p className="mt-1 text-amber-dim">{t('gift.h2oClosed')}</p>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}
