import type { ApiFailure } from '../../api/client'
import { useTranslation } from '../../i18n'
import { AccountGate } from '../wallet/AccountGate'

// The one honest line a progress card shows while the game server has nothing to show it: still asking, no player
// signed in, the surface closed on the server, no answer, or an answer that is not the contract. Never a number.
// `quiet`: a card under another card's door on the same screen; the door is said once (X84).
export function ServerLine({ answer, className = 'text-amber-dim', quiet = false }: { answer: { reason: ApiFailure | null } | undefined; className?: string; quiet?: boolean }) {
  const { t } = useTranslation('growth')
  const key = answer === undefined ? 'loading' : (answer.reason ?? 'empty')
  if (key === 'signed-out') return quiet ? <p className={`text-[11px] ${className}`}>—</p> : <AccountGate line={t(`server.${key}`)} framed={false} className={`text-[11px] ${className}`} />
  return <p className={`text-[11px] ${className}`}>{t(`server.${key}`)}</p>
}
