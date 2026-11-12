import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `ikili` (P10): two coins, one correlation guess, scored on daily closes. Server kalip.kayit.ts `ikiliEki`, iOS SKKalipIkili.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (result · roundScorecard · scorecard): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'ikili',
  lessons: {
    P10: { visible: 'IkiliGorunurDurum', preview: 'IkiliOnizlemeDto', previewQuery: 'IkiliOnizlemeSorgusu', decision: 'IkiliKararGovdesi', refusal: 'IkiliKilitReddi' },
  },
} as const satisfies PatternContract
export const readVisible = reader('IkiliGorunurDurum')
export const readPreview = reader('IkiliOnizlemeDto')
export const readPreviewQuery = reader('IkiliOnizlemeSorgusu')
export const readDecision = reader('IkiliKararGovdesi')
export const readRefusal = reader('IkiliKilitReddi')
