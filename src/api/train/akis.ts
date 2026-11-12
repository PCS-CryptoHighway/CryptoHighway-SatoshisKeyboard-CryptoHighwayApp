import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `akis` (P18): the taker flow's running difference, read by window. Server kalip.kayit.ts `akisEki`, iOS SKKalipAkis.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (result · roundScorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'akis',
  lessons: {
    P18: { visible: 'AkisGorunurDurum', preview: 'AkisOnizlemeDto', decision: 'AkisKarari', scorecard: 'AkisKarnesi', watch: 'p18Izleme' },
  },
} as const satisfies PatternContract
export const readVisible = reader('AkisGorunurDurum')
export const readPreview = reader('AkisOnizlemeDto')
export const readDecision = reader('AkisKarari')
export const readScorecard = reader('AkisKarnesi')
