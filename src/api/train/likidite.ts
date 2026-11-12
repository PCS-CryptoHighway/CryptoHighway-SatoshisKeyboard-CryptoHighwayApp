import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `likidite` (P07): the order book's depth, the player guesses the fill. Server kalip.kayit.ts `likiditeEki`, iOS SKKalipLikidite.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (decision · result · roundScorecard · scorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'likidite',
  lessons: {
    P07: { visible: 'LikiditeGorunurDurum', preview: 'LikiditeOnizlemeDto' },
  },
} as const satisfies PatternContract
export const readVisible = reader('LikiditeGorunurDurum')
export const readPreview = reader('LikiditeOnizlemeDto')
