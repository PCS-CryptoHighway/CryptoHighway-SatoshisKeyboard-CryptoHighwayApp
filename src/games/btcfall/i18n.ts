// Catalog access for this screen. Until the W2 i18n slice (i18next) lands on main this reads
// the EN catalog directly with the same key shape, so the swap is one import later.

import en from '../../i18n/en/btcfall.json'

type Catalog = Record<string, string>

const catalog: Catalog = en

export function t(key: string, params: Record<string, string | number> = {}): string {
  const raw = catalog[key]
  if (raw === undefined) return key
  return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params[name] ?? `{{${name}}}`))
}

export const BTCFALL_KEYS = Object.keys(catalog)
