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

/** Listed now, or listed by its writer and approved by the Blok 168 reading or TR reads 28/29/41/45/55/57/58. */
export function listedOrRead(ns: string, k: string): boolean {
  const id = `${ns}:${k}`
  return (current[ns] ?? []).includes(k) || [...record.satirlar, ...record29.satirlar, ...record41.satirlar, ...record45.satirlar, ...record55.satirlar, ...record57.satirlar, ...record58.satirlar].some((r) => r.id === id && r.hukum === 'ONAY')
}

/** TR read 57 §B-2 (KARAR 114 a + 57; DENETIM-TR-ONAY-57-2026-10-16.md §B-2; KARAR 81: the writer does not approve):
 *  the web lines that still named the SK LFK run "reflex" / «refleks» say LASER, listed unapproved. The empty-ledger
 *  pins (w-trial-221 I2, w-tr-onay-168 O2, w-rol-322 R3, w-kesme-330, w-crowd-325 B3) count exactly these out, by
 *  name; any other row is still a leak. TR read 58 approved items.empty and grade.reflex (gone from here) and rewrote
 *  drops.nextReflexRoll (§B-2 «atış»): it stays until the next reading; then this list goes. */
export const BLOK_349_B2_ROWS: readonly string[] = ['livePlay:drops.nextReflexRoll']

/** TR read 58 §B-3 (orkestra KARAR; KARAR 57 + 58 b: the drop roll is «atış», «zar» is the forge's dice; the HUD label
 *  sits beside ⓘ lfa.drops): the reflex HUD's two drop-roll lines, iOS laser.hud.nextDrop(.done) bytes, listed
 *  unapproved (KARAR 81). The empty-ledger pins count them out by name with BLOK_349_B2_ROWS; the next reading takes
 *  them out; then this list goes. */
export const BLOK_349_B3_ROWS: readonly string[] = ['lfk:reflex.nextRoll', 'lfk:reflex.rollsDone']
