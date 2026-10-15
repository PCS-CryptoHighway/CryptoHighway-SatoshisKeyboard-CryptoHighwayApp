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

/** Listed now, or listed by its writer and approved by the Blok 168 reading or TR reads 28/29/41/45/55. */
export function listedOrRead(ns: string, k: string): boolean {
  const id = `${ns}:${k}`
  return (current[ns] ?? []).includes(k) || [...record.satirlar, ...record29.satirlar, ...record41.satirlar, ...record45.satirlar, ...record55.satirlar].some((r) => r.id === id && r.hukum === 'ONAY')
}



/** Web Blok 349 D-2 (orkestra KARAR; plan §0.3 Canlı dil "VIRTUAL $" + KARAR 52 g «sanal $»; KARAR 81: the writer
 *  does not approve): the wallet balance label `account:game.usd` TR «SANAL $», listed unapproved. The empty-ledger
 *  pins (w-trial-221 I2, w-tr-onay-168 O2, w-rol-322 R3, w-kesme-330, w-crowd-325 B3) count exactly this out, by
 *  name; any other row is still a leak. The next independent reading takes it out; then this list goes too. */
// D-2 EK (orkestra, same rule): the TR values that still wrote the EN role term — the wallet eyebrow and the forge
// recipe's virtual $ line.
// KARAR 114 (a) L4: the SK LFK run's one name "LASER" — the four lfk.json TR lines.
export const BLOK_349_D2_ROWS: readonly string[] = [
  'account:game.usd',
  'account:wallet.eyebrow',
  'lfk:focus.banner.reflexOnly',
  'lfk:focus.reflexOnly',
  'lfk:runs.reflex',
  'lfk:tab.reflex',
  'liveForge:recipe.usd',
]
