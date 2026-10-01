// A message that is translated where it is shown, not where it is made.
// Rule code (agent lines, toasts) runs outside any view and outlives a language switch,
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
