import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `kabul-ret` (P17): a drawn zone, accepted or rejected by the market. Server kalip.kayit.ts `kabulRetEki`, iOS SKKalipKabulRet.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (result · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'kabul-ret',
  lessons: {
    P17: { visible: 'KabulRetGorunurDurum', preview: 'KabulRetOnizlemeDto', previewQuery: 'KabulRetOnizlemeSorgusu', decision: 'KabulRetKarari', roundScorecard: 'KabulRetTurKarnesi', scorecard: 'KabulRetKarnesi' },
  },
} as const satisfies PatternContract
export const readVisible = reader('KabulRetGorunurDurum')
export const readPreview = reader('KabulRetOnizlemeDto')
export const readPreviewQuery = reader('KabulRetOnizlemeSorgusu')
export const readDecision = reader('KabulRetKarari')
export const readRoundScorecard = reader('KabulRetTurKarnesi')
export const readScorecard = reader('KabulRetKarnesi')
