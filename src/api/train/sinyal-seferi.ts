import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `sinyal-seferi` (P02): the server offers a signal, the player sizes it (the offer itself is GET /sinyaller, api/train.ts). Server kalip.kayit.ts `p02Eki`, iOS SKKalipSinyalSeferi.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (preview · decision · result · roundScorecard · scorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'sinyal-seferi',
  lessons: {
    P02: { visible: 'P02GorunurDurum' },
  },
} as const satisfies PatternContract
export const readVisible = reader('P02GorunurDurum')
