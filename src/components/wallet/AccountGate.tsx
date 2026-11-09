import { useState, type ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { WalletSheet } from './WalletSheet'

// X84 (X76-W B3): the one door for "connect your account". Every surface that says so draws this, so the sentence is
// also the way through: the whole line opens the same sheet the top bar's key opens. The words are the surface's own
// approved line; the key is `appbar:connect`.

// Whether a server failure is the account's to fix (DERSLER KARAR 93): no session, or a guest the gate turned away.
export const isAccountFailure = (failure: { reason: unknown; code?: string } | null | undefined): boolean => !!failure && (failure.code === 'ACCOUNT_REQUIRED' || failure.reason === 'signed-out')

// A button the sheet opens from, for a surface whose own call to action is the connect sentence.
export function AccountButton({ className, children }: { className: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" data-account-gate onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      <WalletSheet open={open} onOpenChange={setOpen} />
    </>
  )
}

export function AccountGate({ line, info, title, framed = true, className = '' }: { line: ReactNode; info?: ReactNode; title?: string; framed?: boolean; className?: string }) {
  const { t } = useTranslation('appbar')
  const [open, setOpen] = useState(false)
  return (
    <div role="status" data-server-state="signed-out" title={title} className={`flex items-center gap-2 text-sm text-amber-dim ${framed ? 'rounded-lg border border-line bg-panel p-3' : ''} ${className}`}>
      <button type="button" data-account-gate onClick={() => setOpen(true)} className="pressable flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 text-left pointer-coarse:min-h-11">
        <span className="min-w-0 flex-1 basis-40">{line}</span>
        <span className="shrink-0 whitespace-nowrap rounded-sm bg-amber px-2.5 py-1 text-[11px] font-bold text-ink">{t('appbar:connect')}</span>
      </button>
      {info}
      <WalletSheet open={open} onOpenChange={setOpen} />
    </div>
  )
}
