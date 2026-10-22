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

// TR read 41 (2026-10-15) approved the three rows Web Blok 322 listed (KARAR 110 L4): karne/web/tr-onay-41/okuma.json;
// the ledger is empty again and the named exception that held them (LATER_ROWS) is gone. A block that lists a new row
// names it in its own guard; any row in the ledger is a leak for w-trial-221 I2 and w-tr-onay-168 O2.
const record41 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-41/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 45 (2026-10-15) approved the three rows Web Blok 325 listed (KARAR 104 b): karne/web/tr-onay-45/okuma.json;
// the ledger is empty again, with no named exception.
const record45 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-45/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 55 (2026-10-15) approved the ten rows Web Blok 349 listed (the Laser Yield card, KARAR 112 D-3):
// karne/web/tr-onay-55/okuma.json; the ledger is empty again and the named exception that held them (BLOK_349_ROWS)
// is gone.
const record55 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-55/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 57 (2026-10-16) approved the seven rows Web Blok 349 listed (D-2 the role term SANAL $, D-2 EK, KARAR 114 a
// the SK LFK run says LASER): karne/web/tr-onay-57/okuma.json; the ledger is empty again and the named exception that
// held them (BLOK_349_D2_ROWS, with its KARAR 114 lfk rows) is gone.
const record57 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-57/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 58 (2026-10-16) read the three rows TR read 57 §B-2 listed: lfk:items.empty and livePlay:grade.reflex ONAY
// (they left the ledger), livePlay:drops.nextReflexRoll DÜZELT (rewritten, still listed): karne/web/tr-onay-58/okuma.json.
const record58 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-58/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 59 (2026-10-16) approved the three rows read 58 left listed (§B-2 livePlay:drops.nextReflexRoll, §B-3
// lfk:reflex.nextRoll / rollsDone): karne/web/tr-onay-59/okuma.json; the ledger is empty again and the named
// exceptions that held them (BLOK_349_B2_ROWS, BLOK_349_B3_ROWS) are gone.
const record59 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-59/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 60 (2026-10-16) approved the one row TR read 59 D-1 listed (lfk:items.empty): karne/web/tr-onay-60/okuma.json;
// the ledger is empty again and the named exception that held it (BLOK_349_D1_ROWS) is gone.
const record60 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-60/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 61 (2026-10-16) approved the one web row Web Blok 360 listed (account:activity.kind.LFA_HARVEST «Laser Verimi»):
// karne/web/tr-onay-61/okuma.json; it left the ledger and the named exception that held it (BLOK_360_ROWS) is gone.
const record61 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-61/okuma.json'), 'utf8')) as { satirlar: Row[] }

// TR read 65 (2026-10-16) approved the 27 rows Web Blok 362 listed (the wallet activity labels, iOS 363 words):
// karne/web/tr-onay-65/okuma.json; the ledger is empty again and the named exceptions that held them (BLOK_362_ROWS,
// NAMED_LATER_ROWS) are gone.
const record65 = JSON.parse(readFileSync(join(import.meta.dirname, '../../karne/web/tr-onay-65/okuma.json'), 'utf8')) as { satirlar: Row[] }

/** Listed now, or listed by its writer and approved by the Blok 168 reading or TR reads 28/29/41/45/55/57/58/59/60/61/65. */
export function listedOrRead(ns: string, k: string): boolean {
  const id = `${ns}:${k}`
  return (current[ns] ?? []).includes(k) || [...record.satirlar, ...record29.satirlar, ...record41.satirlar, ...record45.satirlar, ...record55.satirlar, ...record57.satirlar, ...record58.satirlar, ...record59.satirlar, ...record60.satirlar, ...record61.satirlar, ...record65.satirlar].some((r) => r.id === id && r.hukum === 'ONAY')
}

/** Web Blok 388 (KARAR 118 a «teçhizat», KARAR 59 e EN chance → «şans», "ihtimal" 0; KARAR 81: the writer does not
 *  approve): the web's own three TR lines that still said the old word, listed unapproved for TR read 84. The
 *  empty-ledger pins count exactly these out, by name; any other row is still a leak. The reading takes them out of
 *  the ledger; then this list goes too. */
export const BLOK_388_ROWS: readonly string[] = ['agent:says.bigLiquidation', 'eventsScreen:header.intro', 'info:events.page.connects.here']

/** The ledger with BLOK_388_ROWS counted out (namespaces left empty dropped): what the empty-ledger pins compare. */
export function ledgerBut388(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [ns, ks] of Object.entries(current)) {
    const left = ks.filter((k) => !BLOK_388_ROWS.includes(`${ns}:${k}`))
    if (left.length) out[ns] = left
  }
  return out
}
/** BLOK_388_ROWS as a ledger, for a test that writes its own ledger beside the repo's overrides. */
export function ledgerOf388(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const id of BLOK_388_ROWS) {
    const [ns, k] = id.split(':') as [string, string]
    ;(out[ns] ??= []).push(k)
  }
  return out
}
