import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `tasfiye` (P08): a leveraged position and its liquidation line, ended by the position (KARAR 39). Server kalip.kayit.ts `tasfiyeEki`, iOS SKKalipTasfiye.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (decision · roundScorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'tasfiye',
  lessons: {
    P08: { visible: 'TasfiyeGorunurDurum', preview: 'TasfiyeOnizlemeDto', previewQuery: 'TasfiyeOnizlemeSorgusu', result: 'TasfiyeSonuc', scorecard: 'TasfiyeKarnesi' },
  },
} as const satisfies PatternContract
export const readVisible = reader('TasfiyeGorunurDurum')
export const readPreview = reader('TasfiyeOnizlemeDto')
export const readPreviewQuery = reader('TasfiyeOnizlemeSorgusu')
export const readResult = reader('TasfiyeSonuc')
export const readScorecard = reader('TasfiyeKarnesi')
