import { AccountGate, isAccountFailure } from '../../components/wallet/AccountGate'
import { useTranslation } from '../../i18n'
import type { Answer } from '../../store/sunucu/ekonomi'

// The one honest line a W5 economy surface shows when the game server has not given it data (D3: no stand-in body,
// no button that cannot work). undefined = still asking.
// 409 ACCOUNT_REQUIRED means one of two things on the server: on the gates that pay out (forge, packs, items) the
// account is not connected with Apple or Google (DERSLER KARAR 36, `sk-ilerleme/hesap.ts`); on the wallet sheet the
// game account does not exist yet (`cuzdan.service.ts`): that surface passes `accountMissing`.
export function ServerLine({ failure, className = '', accountMissing = false }: { failure: Answer<unknown>['failure'] | undefined; className?: string; accountMissing?: boolean }) {
  const { t } = useTranslation('account')
  let text: string
  let offline = false
  if (failure === undefined) text = t('server.asking')
  else if (failure === null) return null
  // No session (or a 401) while the server answers is not OFFLINE: the one thing that fixes it is the Apple/Google
  // account, so it says the account sentence (DERSLER KARAR 93; `server.signedOut` keeps the key with the same words),
  // and the sentence is the door to it (X84).
  else if (failure.code === 'ACCOUNT_REQUIRED' && accountMissing) text = t('server.accountMissing')
  else if (isAccountFailure(failure)) return <AccountGate line={t('server.accountRequired')} className={className} />
  else if (failure.reason === 'closed') text = t('server.closed')
  else if (failure.reason === 'offline') {
    text = t('server.offline')
    offline = true
  } else if (failure.reason === 'malformed') text = t('server.malformed')
  else text = t('server.refused', { code: failure.code ?? String(failure.reason) })
  return (
    <p role="status" data-server-state={failure?.reason ?? 'asking'} className={`rounded-lg border border-line bg-panel p-3 text-sm ${offline ? 'text-ember' : 'text-amber-dim'} ${className}`}>
      {text}
    </p>
  )
}
