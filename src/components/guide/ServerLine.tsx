import type { ApiFailure } from '../../api/client'
import { useTranslation } from '../../i18n'

// The one honest line a progress card shows while the game server has nothing to show it: still asking, no player
// signed in, the surface closed on the server, no answer, or an answer that is not the contract. Never a number.
export function ServerLine({ answer, className = 'text-amber-dim' }: { answer: { reason: ApiFailure | null } | undefined; className?: string }) {
  const { t } = useTranslation('growth')
  const key = answer === undefined ? 'loading' : (answer.reason ?? 'empty')
  return <p className={`text-[11px] ${className}`}>{t(`server.${key}`)}</p>
}
