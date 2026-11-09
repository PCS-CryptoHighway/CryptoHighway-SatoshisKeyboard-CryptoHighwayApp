import { toString as qrToString } from 'qrcode'
import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ensureGuestSession, linkProvider, useAuth, type LinkFailure, type LinkKind } from '../../api/auth'
import { WALLET_TILES } from '../../api/config'
import { getSession } from '../../api/session'
import { clock } from '../../core/clock'
import { play } from '../../fx/audio'
import { t, useTranslation } from '../../i18n'
import { WALLET_ROLE, brand } from '../../i18n/brands'
import { useGame, type WalletKind } from '../../store/store'
import { Info } from '../info/Info'
import { palette } from '../../theme/palette'
import { capsLang } from '../../i18n/caps'

type Step = 'choose' | 'confirm' | 'approving' | 'qr' | 'switched'

const SIGN_IN: Partial<Record<WalletKind, string>> = {
  passkey: 'Passkey',
  'social-google': 'Google',
  'social-x': 'X',
  'social-apple': 'Apple',
}

// W3-kimlik: the options that connect an account for real (api/auth.ts). Passkey → Sign in with Apple, Social →
// Google (plan §0.3 Uyanis); X is not a server provider, and the in-game tiles (browser extension wallet, mobile
// wallet QR) connect nothing on the web — both stay behind WALLET_TILES (api/config.ts), born closed.
const ACCOUNT_OPTIONS: readonly LinkKind[] = ['passkey', 'social-google']
const ACCOUNT_TITLE: Record<LinkKind, string> = { passkey: 'wallet:sheet.apple', 'social-apple': 'wallet:sheet.apple', 'social-google': 'wallet:sheet.google' }
const isLinkKind = (k: WalletKind): k is LinkKind => k === 'passkey' || k === 'social-google' || k === 'social-apple'
// The provider's plain name for sentences ("Yes, use Apple"): the same words the wallet page uses.
const providerWord = (k: LinkKind) => t(k === 'social-google' ? 'account:wallet.provider.google' : 'account:wallet.provider.apple')

// Web Blok 160 (D1): the sheet links an account, so its own words say so; the wallet words (title, description, the
// "New to crypto" group) are the in-game tiles' and come back only with them. In account mode the title is the ⓘ's
// title ("Connect your account", iOS uyanis.cuzdan.baslik) and the group header names the ⓘ it opens.
export function sheetCopy(tiles: boolean): { title: string; description: string; group: string } {
  return tiles
    ? { title: 'wallet:sheet.title', description: 'wallet:sheet.description', group: 'wallet:sheet.newToCrypto' }
    : { title: 'wallet:sheet.title.account', description: 'wallet:sheet.description.account', group: 'info:wallet.passkey.title' }
}

// The confirmation's lines and its yes. The passkey words belong to the in-game Passkey tile (WALLET_TILES only); the
// account options (Passkey → Apple, Google) always read the account line.
export function confirmCopy(kind: WalletKind, tile: boolean): { lines: string[]; yes: string } {
  if (tile && kind === 'passkey') return { lines: ['wallet:confirm.passkey.body', 'wallet:confirm.passkey.note'], yes: 'wallet:confirm.yesPasskey' }
  if (isLinkKind(kind)) return { lines: ['wallet:confirm.account.body'], yes: 'wallet:confirm.yesUse' }
  return { lines: ['wallet:confirm.social.body', 'wallet:confirm.social.note'], yes: 'wallet:confirm.yesUse' }
}
// One honest line per refusal, iOS wording (SKUyanis.strings uyanis.cuzdan.*).
const FAILURE_LINE: Record<LinkFailure, string> = {
  unconfigured: 'wallet:closed.build',
  'signed-out': 'wallet:closed.server',
  closed: 'wallet:closed.server',
  cancelled: 'wallet:error.cancelled',
  popupBlocked: 'wallet:error.popup',
  identityTaken: 'wallet:error.identityTaken',
  proof: 'wallet:error.proof',
  emailTaken: 'wallet:error.emailTaken',
  birthDate: 'wallet:error.birthDate',
  underage: 'wallet:error.underage',
  unreachable: 'wallet:error.unreachable',
}

// Wallet apps are named by role, never by brand (KARAR 22).
function label(kind: WalletKind, title = true): string {
  const role = WALLET_ROLE[kind]
  return role ? brand(role, title) : (SIGN_IN[kind] ?? kind)
}

function script(kind: WalletKind): string[] {
  const session = t('wallet:script.session')
  const connected = t('wallet:script.connected')
  if (kind === 'passkey') return [t('wallet:script.passkey'), session, connected]
  if (kind.startsWith('social')) return [t('wallet:script.social', { provider: label(kind) }), session, connected]
  return [t('wallet:script.approve', { provider: label(kind, false) }), session, connected]
}

function Option({ onPick, title, note, children }: { onPick: () => void; title: string; note: string; children?: ReactNode }) {
  return (
    <button
      type="button"
      onPointerDown={onPick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onPick()
        }
      }}
      className="pressable flex w-full items-center justify-between gap-3 rounded-lg border border-line bg-panel-2 px-3 py-2.5 text-left hover:border-amber-dim"
    >
      <span>
        <span className="block text-sm font-bold text-amber">{title}</span>
        <span className="block text-[11px] text-amber-dim">{note}</span>
      </span>
      {children}
    </button>
  )
}

// The local game's wallet record keeps every screen working (68 readers); its name becomes the server's name for the
// player as soon as the server has said it (KARAR 88 c: the player's own row is the account handle).
function adoptLocalWallet(kind: WalletKind) {
  useGame.getState().connectWallet(kind, clock.now())
  const handle = getSession()?.handle
  if (handle) useGame.setState((s) => (s.wallet ? { wallet: { ...s.wallet, handle } } : {}))
}

export function WalletSheet({ open, onOpenChange, onConnected }: { open: boolean; onOpenChange: (open: boolean) => void; onConnected?: () => void }) {
  const [step, setStep] = useState<Step>('choose')
  const [kind, setKind] = useState<WalletKind>('passkey')
  // The in-game Passkey tile (WALLET_TILES): the same kind as the Apple option, a different path (approve, not connect).
  const [tilePasskey, setTilePasskey] = useState(false)
  const [lines, setLines] = useState<string[]>([])
  const [qrSvg, setQrSvg] = useState('')
  // W3-kimlik: the last refusal (one line), and the birth date the server asked for (S-web-1: a web guest links
  // through the 17+ gate; asked only after the server said BIRTH_DATE_REQUIRED).
  const [failure, setFailure] = useState<LinkFailure | null>(null)
  const [birthDate, setBirthDate] = useState('')
  const [needBirthDate, setNeedBirthDate] = useState(false)
  const timers = useRef<number[]>([])
  const alive = useRef(true)
  const worldSeed = useGame((s) => s.worldSeed)
  const status = useAuth((s) => s.status)
  const { t } = useTranslation()

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setStep('choose')
    setLines([])
    setFailure(null)
    setTilePasskey(false)
    return clearTimers
  }, [open])

  // The in-game approval (WALLET_TILES only): scripted lines, then the local wallet record.
  const approve = (k: WalletKind) => {
    clearTimers()
    setKind(k)
    setStep('approving')
    const steps = script(k)
    steps.forEach((line, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setLines(steps.slice(0, i + 1))
          play('click', { gain: 0.35 })
        }, 200 + i * 420),
      )
    })
    timers.current.push(
      window.setTimeout(() => {
        useGame.getState().connectWallet(k, clock.now())
        play('chime', { gain: 0.5 })
        onOpenChange(false)
        onConnected?.()
      }, 200 + steps.length * 420),
    )
  }

  // W3-kimlik: the real connection — the guest row first (the strike press may not have made it), then Apple or
  // Google through Firebase and the server. Every line on screen is a step that happened.
  const connect = async (k: LinkKind) => {
    clearTimers()
    setKind(k)
    setFailure(null)
    setStep('approving')
    const said: string[] = [t('wallet:script.social', { provider: providerWord(k) })]
    setLines([...said])
    play('click', { gain: 0.35 })
    const guest = await ensureGuestSession()
    if (!alive.current) return
    if (!guest.ok) {
      setFailure(guest.reason === 'unconfigured' ? 'unconfigured' : guest.reason === 'offline' ? 'unreachable' : 'closed')
      setStep('choose')
      return
    }
    said.push(t('wallet:script.server'))
    setLines([...said])
    play('click', { gain: 0.35 })
    const r = await linkProvider(k, needBirthDate && birthDate ? birthDate : undefined)
    if (!alive.current) return
    if (!r.ok) {
      setFailure(r.reason)
      if (r.reason === 'birthDate' || r.reason === 'underage') {
        setNeedBirthDate(true)
        setStep('confirm')
      } else setStep('choose')
      return
    }
    said.push(t('wallet:script.connected'))
    setLines([...said])
    adoptLocalWallet(k)
    play('chime', { gain: 0.5 })
    if (r.switched) {
      setStep('switched')
      return
    }
    timers.current.push(
      window.setTimeout(() => {
        onOpenChange(false)
        onConnected?.()
      }, 420),
    )
  }

  const finishSwitched = () => {
    onOpenChange(false)
    onConnected?.()
  }

  const pickWithConfirm = (k: WalletKind, tile = false) => {
    play('click', { gain: 0.5 })
    setKind(k)
    setTilePasskey(tile)
    setFailure(null)
    setStep('confirm')
  }
  const pickTilePasskey = () => pickWithConfirm('passkey', true)

  useEffect(() => {
    if (step !== 'qr') return
    let cancelled = false
    void qrToString(`satoshis-keyboard-in-game:${worldSeed.slice(0, 12)}`, {
      type: 'svg',
      margin: 1,
      color: { dark: palette.accent, light: palette.clear },
    }).then((svg) => {
      if (!cancelled) setQrSvg(svg)
    })
    const t = window.setTimeout(() => approve('jupiter-mobile'), 2_600)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [step, worldSeed])

  const isSocial = kind.startsWith('social')
  const account = isLinkKind(kind) && !tilePasskey
  const copy = sheetCopy(WALLET_TILES)
  const said = confirmCopy(kind, tilePasskey)
  const closedLine = status === 'unconfigured' ? t('wallet:closed.build') : failure ? t(FAILURE_LINE[failure]) : null

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[58] bg-black/70" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[59] max-h-[90vh] overflow-y-auto rounded-t-lg border-t border-line bg-panel p-5 font-mono text-amber shadow-2xl sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[460px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border">
          <div className="mb-1 flex items-center justify-between gap-3">
            <Dialog.Title className="text-base font-bold tracking-wide">{t(copy.title)}</Dialog.Title>
            <Dialog.Close aria-label={t('common:close')} className="px-1 text-amber-dim hover:text-amber">
              ✕
            </Dialog.Close>
          </div>
          <Dialog.Description className="mb-4 flex items-center gap-2 text-[11px] text-amber-dim">
            {t(copy.description)}
            <Info id="wallet.connect" />
          </Dialog.Description>

          {step === 'choose' && (
            <div className="space-y-4">
              {closedLine && (
                <p role="status" className="rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-amber-dim">
                  {closedLine}
                </p>
              )}
              {status !== 'unconfigured' && (
                <section className="space-y-2">
                  <h3 lang={capsLang(t(copy.group))} className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-amber-dim">
                    {t(copy.group)} <Info id="wallet.passkey" />
                  </h3>
                  {ACCOUNT_OPTIONS.map((k) => (
                    <Option key={k} title={t(ACCOUNT_TITLE[k])} note={t('wallet:sheet.account.note')} onPick={() => pickWithConfirm(k)}>
                      <span className="text-xs text-data">{t('wallet:sheet.oneTap')}</span>
                    </Option>
                  ))}
                  {WALLET_TILES && (
                    <>
                      <Option title={t('wallet:sheet.passkey')} note={t('wallet:sheet.passkey.note')} onPick={pickTilePasskey} />
                      <div className="grid grid-cols-3 gap-2">
                        {(['social-google', 'social-x', 'social-apple'] as const).map((k) => (
                          <Option key={k} title={label(k)} note={t('wallet:sheet.social.note')} onPick={() => pickWithConfirm(k)} />
                        ))}
                      </div>
                    </>
                  )}
                </section>
              )}
              {status === 'unconfigured' && (
                <button type="button" onPointerDown={() => onOpenChange(false)} className="rounded-md border border-line px-3 py-2 text-amber-dim hover:text-amber">
                  {t('common:notNow')}
                </button>
              )}
              {WALLET_TILES && (
                <section className="space-y-2">
                  <h3 lang={capsLang(t('wallet:sheet.haveWallet'))} className="text-[10px] uppercase tracking-[0.22em] text-amber-dim">
                    {t('wallet:sheet.haveWallet')}
                  </h3>
                  {/* One option per role: the three extension kinds share one name, so one button. */}
                  <Option title={label('phantom')} note={t('wallet:sheet.browser.note')} onPick={() => approve('phantom')} />
                  <Option title={label('jupiter-mobile')} note={t('wallet:sheet.qr.note')} onPick={() => setStep('qr')} />
                </section>
              )}
            </div>
          )}

          {step === 'confirm' && (
            <div className="space-y-3 text-sm">
              <p className="text-lg font-bold">{t('wallet:confirm.title')}</p>
              {account ? (
                <>
                  <p>{t(said.lines[0]!, { provider: providerWord(kind) })}</p>
                  {failure && (
                    <p role="status" className="text-amber-dim">
                      {t(FAILURE_LINE[failure])}
                    </p>
                  )}
                  {needBirthDate && (
                    <label className="block space-y-1">
                      <span lang={capsLang(t('wallet:confirm.birthDate'))} className="block text-[10px] uppercase tracking-[0.22em] text-amber-dim">
                        {t('wallet:confirm.birthDate')}
                      </span>
                      <input
                        type="date"
                        value={birthDate}
                        max={new Date(clock.now()).toISOString().slice(0, 10)}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full rounded-lg border border-line bg-panel-2 px-3 py-2 font-mono text-amber"
                      />
                      <span className="block text-[11px] text-amber-dim">{t('wallet:confirm.birthDate.note')}</span>
                    </label>
                  )}
                </>
              ) : (
                <>
                  {said.lines.map((key, i) => (
                    <p key={key} className={i > 0 ? 'text-amber-dim' : undefined}>
                      {t(key, { provider: label(kind) })}
                    </p>
                  ))}
                </>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={account && needBirthDate && !birthDate}
                  onPointerDown={() => (account ? void connect(kind) : approve(kind))}
                  className="pressable flex-1 rounded-md bg-amber px-3 py-2 font-bold text-ink disabled:opacity-50"
                >
                  {t(said.yes, { provider: account ? providerWord(kind) : label(kind) })}
                </button>
                <button type="button" onPointerDown={() => setStep('choose')} className="rounded-md border border-line px-3 py-2 text-amber-dim hover:text-amber">
                  {t('wallet:confirm.back')}
                </button>
              </div>
              {!account && isSocial && <p className="text-[11px] text-amber-faint">{t('wallet:confirm.socialAccounts')}</p>}
            </div>
          )}

          {step === 'qr' && (
            <div className="flex flex-col items-center gap-3 py-2 text-center">
              <div className="h-44 w-44 rounded-md border border-line p-2" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <p className="text-sm">{t('wallet:qr.scan')}</p>
              <p className="text-[11px] text-amber-dim">{t('wallet:qr.note')}</p>
            </div>
          )}

          {step === 'approving' && (
            <div className="min-h-[6.5rem] space-y-1.5 py-2 text-sm">
              {lines.map((line) => (
                <p key={line} className={line === t('wallet:script.connected') ? 'text-data' : ''}>
                  {line}
                </p>
              ))}
              <p className="flex items-center gap-2 pt-2 text-[11px] text-amber-dim">
                {t('wallet:approving.note')} <Info id="wallet.session" />
              </p>
            </div>
          )}

          {step === 'switched' && (
            <div className="space-y-3 py-2 text-sm">
              {lines.map((line) => (
                <p key={line} className={line === t('wallet:script.connected') ? 'text-data' : ''}>
                  {line}
                </p>
              ))}
              <p role="status" className="text-amber-dim">
                {t('wallet:linked.switched')}
              </p>
              <button type="button" onPointerDown={finishSwitched} className="pressable rounded-md bg-amber px-3 py-2 font-bold text-ink">
                {t('wallet:linked.continue')}
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
