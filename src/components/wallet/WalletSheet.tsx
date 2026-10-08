import { toString as qrToString } from 'qrcode'
import { Dialog } from 'radix-ui'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clock } from '../../core/clock'
import { play } from '../../fx/audio'
import { t, useTranslation } from '../../i18n'
import { WALLET_ROLE, brand } from '../../i18n/brands'
import { useGame, type WalletKind } from '../../store/store'
import { Info } from '../info/Info'
import { palette } from '../../theme/palette'
import { capsLang } from '../../i18n/caps'

type Step = 'choose' | 'confirm' | 'approving' | 'qr'

const SIGN_IN: Partial<Record<WalletKind, string>> = {
  passkey: 'Passkey',
  'social-google': 'Google',
  'social-x': 'X',
  'social-apple': 'Apple',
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
      className="pressable flex w-full items-center justify-between gap-3 rounded-md border border-line bg-panel-2 px-3 py-2.5 text-left hover:border-amber-dim"
    >
      <span>
        <span className="block text-sm font-bold text-amber">{title}</span>
        <span className="block text-[11px] text-amber-dim">{note}</span>
      </span>
      {children}
    </button>
  )
}

export function WalletSheet({ open, onOpenChange, onConnected }: { open: boolean; onOpenChange: (open: boolean) => void; onConnected?: () => void }) {
  const [step, setStep] = useState<Step>('choose')
  const [kind, setKind] = useState<WalletKind>('passkey')
  const [lines, setLines] = useState<string[]>([])
  const [qrSvg, setQrSvg] = useState('')
  const timers = useRef<number[]>([])
  const worldSeed = useGame((s) => s.worldSeed)
  const { t } = useTranslation()

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  useEffect(() => {
    if (!open) return
    setStep('choose')
    setLines([])
    return clearTimers
  }, [open])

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

  const pickWithConfirm = (k: WalletKind) => {
    play('click', { gain: 0.5 })
    setKind(k)
    setStep('confirm')
  }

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

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[58] bg-black/70" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-[59] max-h-[90vh] overflow-y-auto rounded-t-lg border-t border-line bg-panel p-5 font-mono text-amber shadow-2xl sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[460px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border">
          <div className="mb-1 flex items-center justify-between gap-3">
            <Dialog.Title className="text-base font-bold tracking-wide">{t('wallet:sheet.title')}</Dialog.Title>
            <Dialog.Close aria-label={t('common:close')} className="px-1 text-amber-dim hover:text-amber">
              ✕
            </Dialog.Close>
          </div>
          <Dialog.Description className="mb-4 flex items-center gap-2 text-[11px] text-amber-dim">
            {t('wallet:sheet.description')}
            <Info id="wallet.connect" />
          </Dialog.Description>

          {step === 'choose' && (
            <div className="space-y-4">
              <section className="space-y-2">
                <h3 lang={capsLang(t('wallet:sheet.newToCrypto'))} className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-amber-dim">
                  {t('wallet:sheet.newToCrypto')} <Info id="wallet.passkey" />
                </h3>
                <Option title={t('wallet:sheet.passkey')} note={t('wallet:sheet.passkey.note')} onPick={() => pickWithConfirm('passkey')}>
                  <span className="text-xs text-data">{t('wallet:sheet.oneTap')}</span>
                </Option>
                <div className="grid grid-cols-3 gap-2">
                  {(['social-google', 'social-x', 'social-apple'] as const).map((k) => (
                    <Option key={k} title={label(k)} note={t('wallet:sheet.social.note')} onPick={() => pickWithConfirm(k)} />
                  ))}
                </div>
              </section>
              <section className="space-y-2">
                <h3 lang={capsLang(t('wallet:sheet.haveWallet'))} className="text-[10px] uppercase tracking-[0.22em] text-amber-dim">
                  {t('wallet:sheet.haveWallet')}
                </h3>
                {/* One option per role: the three extension kinds share one name, so one button. */}
                <Option title={label('phantom')} note={t('wallet:sheet.browser.note')} onPick={() => approve('phantom')} />
                <Option title={label('jupiter-mobile')} note={t('wallet:sheet.qr.note')} onPick={() => setStep('qr')} />
              </section>
            </div>
          )}

          {step === 'confirm' && (
            <div className="space-y-3 text-sm">
              <p className="text-lg font-bold">{t('wallet:confirm.title')}</p>
              {kind === 'passkey' ? (
                <>
                  <p>{t('wallet:confirm.passkey.body')}</p>
                  <p className="text-amber-dim">{t('wallet:confirm.passkey.note')}</p>
                </>
              ) : (
                <>
                  <p>{t('wallet:confirm.social.body', { provider: label(kind) })}</p>
                  <p className="text-amber-dim">{t('wallet:confirm.social.note')}</p>
                </>
              )}
              <div className="flex gap-2 pt-2">
                <button type="button" onPointerDown={() => approve(kind)} className="pressable flex-1 rounded-md bg-amber px-3 py-2 font-bold text-ink">
                  {kind === 'passkey' ? t('wallet:confirm.yesPasskey') : t('wallet:confirm.yesUse', { provider: label(kind) })}
                </button>
                <button type="button" onPointerDown={() => setStep('choose')} className="rounded-md border border-line px-3 py-2 text-amber-dim hover:text-amber">
                  {t('wallet:confirm.back')}
                </button>
              </div>
              {isSocial && <p className="text-[11px] text-amber-faint">{t('wallet:confirm.socialAccounts')}</p>}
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
