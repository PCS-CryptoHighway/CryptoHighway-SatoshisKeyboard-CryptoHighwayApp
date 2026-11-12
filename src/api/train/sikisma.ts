import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `sikisma` (P15): forced flows (squeeze): go, fade or pass on the server's call. Server kalip.kayit.ts `sikismaEki`, iOS SKKalipSikisma.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (roundScorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'sikisma',
  lessons: {
    P15: { visible: 'SikismaGorunurDurum', preview: 'SikismaOnizlemeDto', decision: 'SikismaKarari', result: 'SikismaSonuc', scorecard: 'SikismaKarnesi', watch: 'p15Izleme' },
  },
} as const satisfies PatternContract
export const readVisible = reader('SikismaGorunurDurum')
export const readPreview = reader('SikismaOnizlemeDto')
export const readDecision = reader('SikismaKarari')
export const readResult = reader('SikismaSonuc')
export const readScorecard = reader('SikismaKarnesi')
