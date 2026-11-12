import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `itki` (P16): an impulse candle and the path after it. Server kalip.kayit.ts `itkiEki`, iOS SKKalipItki.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (roundScorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'itki',
  lessons: {
    P16: { visible: 'ItkiGorunurDurum', preview: 'ItkiOnizlemeDto', decision: 'ItkiKarari', result: 'ItkiSonuc', scorecard: 'ItkiKarnesi', watch: 'p16Izleme' },
  },
} as const satisfies PatternContract
export const readVisible = reader('ItkiGorunurDurum')
export const readPreview = reader('ItkiOnizlemeDto')
export const readDecision = reader('ItkiKarari')
export const readResult = reader('ItkiSonuc')
export const readScorecard = reader('ItkiKarnesi')
