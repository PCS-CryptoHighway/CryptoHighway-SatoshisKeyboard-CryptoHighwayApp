// X158: what `scripts/tr-onay.ts --write` may do to a namespace's TR catalog. The catalog itself is the record of
// approval: the TR gate (KARAR 23) ships a line only after an approved source or an independent reading (KARAR 81 c)
// approved it, and many readings (Onay 154, 267, 278 …) approved lines no matcher source carries. So the tool never
// removes or rewrites a line that is already there; it only adds Turkish for keys that have none yet, and moves keys
// in and out of pending. A line the write would remove (its EN key is gone) or change is listed and the write stops.
// Before X158 the tool rebuilt the catalog from its matcher alone: on 2026-11-13 a --write over every namespace would
// have removed 4103 approved lines and changed 45 (karne/web/w-x158/taban-olcum.txt).

export type Catalog = Record<string, string>
/** One EN key as the matcher decided it: `tr` set when an approved source gives exactly one Turkish line. */
export type Decided = { key: string; en: string; tr?: string; why: string; from: string[] }
export type Kept = { key: string; tr: string; source?: string; note: string }
export type Drop = { key: string; tr: string; why: string }
export type Change = { key: string; from: string; to: string }
export type Plan = {
  /** The catalog to write: the existing lines in their order, then the new ones in EN order. */
  tr: Catalog
  /** Keys still without Turkish (no existing line and no approved source). */
  pending: string[]
  added: { key: string; tr: string }[]
  /** Existing lines the matcher would not have produced byte for byte (no source, or a different source line). */
  kept: Kept[]
  /** Existing lines the write would remove; any → the write stops. */
  drops: Drop[]
  /** Existing lines the write would change; must stay empty (safety net under `kept`). */
  changes: Change[]
}

/**
 * Where an existing line was approved by hand, for the report: `records` maps `ns:key` to the reading that approved it
 * (karne/web/<reading>/okuma.json), `ledger` lists the namespace's rows still waiting for a reading (tr-onaysiz.json).
 */
export function plan(existing: Catalog, rows: Decided[], records: ReadonlyMap<string, string> = new Map(), ns = '', ledger: readonly string[] = []): Plan {
  const enKeys = new Set(rows.map((r) => r.key))
  const tr: Catalog = {}
  const kept: Kept[] = []
  const drops: Drop[] = []
  for (const [key, value] of Object.entries(existing)) {
    if (!enKeys.has(key)) {
      drops.push({ key, tr: value, why: 'EN key is gone (a dead key is removed by hand, KARAR 132)' })
      continue
    }
    tr[key] = value
  }
  const added: { key: string; tr: string }[] = []
  const pending: string[] = []
  for (const r of rows) {
    const have = existing[r.key]
    if (have !== undefined) {
      if (r.tr === have) continue
      const source = records.get(`${ns}:${r.key}`)
      const where = ledger.includes(r.key) ? 'unapproved ledger (tr-onaysiz.json), waiting for a reading' : source ? `approved by reading ${source}` : 'approved in the catalog (no matcher source carries it)'
      kept.push({ key: r.key, tr: have, source, note: r.tr ? `${where}; the source says «${r.tr}» — not written` : where })
      continue
    }
    if (r.tr !== undefined) {
      tr[r.key] = r.tr
      added.push({ key: r.key, tr: r.tr })
    } else pending.push(r.key)
  }
  return { tr, pending, added, kept, drops, changes: guard(existing, tr) }
}

/** Every existing line the new catalog removes or rewrites (removed lines come back as changes with `to: ''`). */
export function guard(existing: Catalog, next: Catalog): Change[] {
  return Object.entries(existing)
    .filter(([key, value]) => next[key] !== value)
    .map(([key, value]) => ({ key, from: value, to: next[key] ?? '' }))
}

/** `ns:key` → reading folder, from every karne/web/<reading>/okuma.json row an independent reading approved. */
export function readingRecords(files: { name: string; text: string }[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const { name, text } of files) {
    const rows = (JSON.parse(text) as { satirlar?: Array<Record<string, unknown>> }).satirlar ?? []
    for (const r of rows) {
      const id = typeof r.id === 'string' ? r.id : typeof r.ns === 'string' && typeof r.key === 'string' ? `${r.ns}:${r.key}` : null
      if (!id) continue
      if (r.hukum !== undefined && r.hukum !== 'ONAY' && r.hukum !== 'DÜZELT') continue
      if (!out.has(id)) out.set(id, name)
    }
  }
  return out
}
