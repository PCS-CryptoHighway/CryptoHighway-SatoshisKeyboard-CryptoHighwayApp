import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Web Blok 169 EK: an independent TR reading (KARAR 81 c) takes approved lines out of src/i18n/tr-onaysiz.json. The
// slices that wrote those lines checked "my line is listed unapproved"; that claim is about what the writer did, so it
// is checked against the ledger as the writers left it — the snapshot the reading read (karne/web/tr-onay-168/okuma.json,
// 82 rows at 6e84d2d, ledger order) — plus whatever is listed now. The current ledger itself is w-tr-onay-168's.
type Row = { id: string; hukum: string }
const record = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-168/okuma.json'), 'utf8')) as { satirlar: Row[] }
const current = JSON.parse(readFileSync(join(import.meta.dirname, '../../src/i18n/tr-onaysiz.json'), 'utf8')) as Record<string, string[]>

/** The unapproved ledger as its writers left it: the Blok 168 snapshot, in order. */
export function ledgerAsWritten(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const { id } of record.satirlar) {
    const [ns, k] = id.split(':') as [string, string]
    ;(out[ns] ??= []).push(k)
  }
  return out
}

// TR reads 28 + 29 (2026-10-15) approved what was left: karne/web/tr-onay-29/okuma.json; the ledger is empty since.
const record29 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-29/okuma.json'), 'utf8')) as { satirlar: Row[] }

/** Rows later blocks listed after TR reads 28 + 29 emptied the ledger, each named with its block (KARAR 81: the
 *  writer does not approve). Any other row is a leak (w-trial-221 I2, w-tr-onay-168 O2). The next independent
 *  reading takes them out of the ledger; then they leave this list too. */
/** Web Blok 325 (KARAR 104 b): the item bid «teklif» and the book's «alış» no longer fused ("alış teklifi"). */
export const BLOK_325_ROWS: readonly string[] = ['info:ch.item.offers.how.1', 'info:ch.item.offers.what', 'transparency:today.queue']

export const LATER_ROWS: readonly string[] = [
  // Web Blok 322 (KARAR 110 L4)
  'liveGrowth:manip.realizedToday',
  'liveTerminal:events.settled',
  'terminalScreen:chart.offline.lastPrice',
  // Web Blok 325
  ...BLOK_325_ROWS,
]

/** Listed now, or listed by its writer and approved by the Blok 168 reading or TR reads 28/29. */
export function listedOrRead(ns: string, k: string): boolean {
  const id = `${ns}:${k}`
  return (current[ns] ?? []).includes(k) || [...record.satirlar, ...record29.satirlar].some((r) => r.id === id && r.hukum === 'ONAY')
}
