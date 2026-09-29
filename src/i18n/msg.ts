// A message that is translated where it is shown, not where it is made.
// Sim and store code (agent lines, toasts) runs outside React and outlives a language switch,
// so it hands over `{ key, params }` and the UI edge turns it into text with `t`.
// A plain string is still accepted: it is shown as is (numbers, names, already-built text).

import type { TFunction } from 'i18next'

export type Msg = string | { key: string; params?: Record<string, unknown> }

export function msg(key: string, params?: Record<string, unknown>): Msg {
  return params ? { key, params } : { key }
}

export function renderMsg(t: TFunction, m: Msg): string {
  return typeof m === 'string' ? m : String(t(m.key, m.params as never))
}

// Sentences with inline markup (a bold number, a link) use Trans with named components:
// catalog "BTC range <b>{{pct}}%</b>" + <Trans t={t} i18nKey="..." values={{ pct }} components={{ b: <b className="..." /> }} />
export { Trans } from 'react-i18next'
