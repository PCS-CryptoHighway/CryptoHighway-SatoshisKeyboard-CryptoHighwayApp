import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `rejim` (P09): the player locks a regime read, the server scores it hours later. Server kalip.kayit.ts `rejimEki`, iOS SKKalipRejim.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (decision · result · roundScorecard · scorecard): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'rejim',
  lessons: {
    P09: { visible: 'RejimGorunurDurum', preview: 'RejimOnizlemeDto', refusal: 'RejimKilitReddi' },
  },
} as const satisfies PatternContract
export const readVisible = reader('RejimGorunurDurum')
export const readPreview = reader('RejimOnizlemeDto')
export const readRefusal = reader('RejimKilitReddi')
