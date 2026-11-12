import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `bolge` (P04): the player draws zones, the server judges each visit. Server kalip.kayit.ts `bolgeEki`, iOS SKKalipBolge.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (preview · decision · result · roundScorecard · scorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'bolge',
  lessons: {
    P04: { visible: 'BolgeGorunurDurum' },
  },
} as const satisfies PatternContract
export const readVisible = reader('BolgeGorunurDurum')
