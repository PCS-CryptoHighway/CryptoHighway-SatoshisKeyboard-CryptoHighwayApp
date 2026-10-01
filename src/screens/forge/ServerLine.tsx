import { useTranslation } from '../../i18n'
import type { Answer } from '../../store/sunucu/ekonomi'

// The one honest line a W5 economy surface shows when the game server has not given it data (D3: no stand-in body,
// no button that cannot work). undefined = still asking.
export function ServerLine({ failure, className = '' }: { failure: Answer<unknown>['failure'] | undefined; className?: string }) {
  const { t } = useTranslation('account')
  let text: string
  let offline = false
  if (failure === undefined) text = t('server.asking')
  else if (failure === null) return null
  else if (failure.code === 'ACCOUNT_REQUIRED') text = t('server.accountRequired')
  else if (failure.reason === 'signed-out') text = t('server.signedOut')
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
