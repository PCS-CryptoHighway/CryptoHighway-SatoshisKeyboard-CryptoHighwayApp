import type { ApiResult } from '../../api/client'
import type { Msg } from '@ch/sk-core/content/msg'
import { useTranslation } from '../../i18n'
import { AccountGate } from '../wallet/AccountGate'

// The honest line a community card draws when the game server has given it nothing to show: not answered yet, no
// signed-in player, the surface closed on the server, no answer, a refusal, or an answer that is not the contract.
// Never a number, never a row: the card says why it is empty.
export function serverLineKey(answer: ApiResult<unknown> | undefined): string | null {
  if (answer === undefined) return 'server.waiting'
  if (answer.ok) return null
  return `server.${answer.reason}`
}

const codeOf = (answer: ApiResult<unknown>) => (answer.ok ? '' : String(answer.code ?? answer.status ?? ''))

// `quiet`: a card under another card's door on the same screen; the door is said once (X84).
export function ServerLine({ answer, className = '', quiet = false }: { answer: ApiResult<unknown> | undefined; className?: string; quiet?: boolean }) {
  const { t } = useTranslation('community')
  const key = serverLineKey(answer)
  if (!key) return null
  if (key === 'server.signed-out') return quiet ? <p className={`text-xs text-amber-dim ${className}`}>—</p> : <AccountGate line={t(key)} framed={false} className={`text-xs ${className}`} />
  const offline = answer !== undefined && !answer.ok && answer.reason === 'offline'
  return (
    <p role="status" className={`text-xs ${offline ? 'text-ember' : 'text-amber-dim'} ${className}`}>
      {t(key, { code: answer ? codeOf(answer) : '' })}
    </p>
  )
}

// What a refused write says: the server's code in the screen's own words when the screen knows the code, otherwise
// the honest reason (signed out, closed, offline, refused with its code, unreadable).
export function refusalMsg(r: ApiResult<unknown>, known: readonly string[], prefix: string): Msg {
  if (!r.ok && r.code && known.includes(r.code)) return { key: `${prefix}.${r.code}` }
  return { key: `community:server.${r.ok ? 'malformed' : r.reason}`, params: { code: codeOf(r) } }
}
