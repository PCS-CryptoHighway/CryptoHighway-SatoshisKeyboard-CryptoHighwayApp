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

/** Listed now, or listed by its writer and approved by the Blok 168 reading or TR reads 28/29/41/45/55/57/58/59/60/61. */
export function listedOrRead(ns: string, k: string): boolean {
  const id = `${ns}:${k}`
  return (current[ns] ?? []).includes(k) || [...record.satirlar, ...record29.satirlar, ...record41.satirlar, ...record45.satirlar, ...record55.satirlar, ...record57.satirlar, ...record58.satirlar, ...record59.satirlar, ...record60.satirlar, ...record61.satirlar].some((r) => r.id === id && r.hukum === 'ONAY')
}


/** Web Blok 362 (KARAR 115 S2; Server Blok 361): the wallet activity rows of the eighteen unprefixed ledger kinds Server
 *  361 shows beside SK_* and of the nine SK_* kinds the web had not named (iOS 363 words, TR reads 61 D-2 + 63) (LFA_HARVEST was Web Blok 360's, approved by TR read 61), each named as its source (tests/w-gecmis-362.test.ts LABELS);
 *  listed unapproved (KARAR 81) for the next TR read. The empty-ledger pins count them out by name; then this list goes. */
export const BLOK_362_ROWS: readonly string[] = [
  'DAILY_CHALLENGE_REWARD', 'DAILY_RETURN_REWARD', 'STREAK_DAILY_REWARD', 'QUEST_REWARD', 'GENERIC_REWARD', 'IAP_GRANT',
  'LFA_ULTIMATE_GOLD', 'AD_REWARD', 'MINIGAME_REWARD', 'SEASON_REWARD', 'SEASON_PASS_GRANT', 'EVENT_REWARD', 'VIP_STIPEND',
  'ORDER_REWARD', 'TRADE_SETTLEMENT', 'MARKET_FILL', 'SUBSCRIPTION_STIPEND', 'ADMIN_ADJUSTMENT',
  // the nine SK_* kinds the web had not named (TR read 61 D-2), in the iOS sheet's words
  'SK_LEGEND_SHIELD', 'SK_EVENT_PAYOUT', 'SK_LFK_FORGE_COST', 'SK_M4_COSMETIC', 'SK_TRAIN_REWARD', 'SK_H2O_TOPUP', 'SK_AD_H2O',
  'SK_COIN_KASA_BUY', 'SK_COIN_KASA_SELL',
].map((k) => `account:activity.kind.${k}`)

/** Rows a later block listed and named (counted out of the empty-ledger pins): Web Blok 362 (Web Blok 360's row left
 *  with TR read 61). */
export const NAMED_LATER_ROWS: readonly string[] = [...BLOK_362_ROWS]
