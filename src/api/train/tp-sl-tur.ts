import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `tp-sl-tur` (P01 · P05 · P11 · P12): one round, a stop and a target the server prices; four lessons, one shape. Server kalip.kayit.ts `tpSlEki`, iOS SKKalipTpSlTur.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (decision · result · roundScorecard · scorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'tp-sl-tur',
  lessons: {
    P01: { visible: 'TpSlGorunurDurum', preview: 'P01OnizlemeDto', previewQuery: 'OnizlemeSorgusu' },
    P05: { visible: 'TpSlGorunurDurum', watch: 'p05Olcer' },
    P11: { visible: 'TpSlGorunurDurum', preview: 'P11OnizlemeDto', previewQuery: 'P11OnizlemeSorgusu' },
    P12: { visible: 'TpSlGorunurDurum', preview: 'P12OnizlemeDto', previewQuery: 'P12OnizlemeSorgusu' },
  },
} as const satisfies PatternContract
export const readVisible = reader('TpSlGorunurDurum')
export const readMeterRow = reader('P05OlcerSatiri')
export const readPreview = { P01: reader('P01OnizlemeDto'), P11: reader('P11OnizlemeDto'), P12: reader('P12OnizlemeDto') } as const
export const readPreviewQuery = { P01: reader('OnizlemeSorgusu'), P11: reader('P11OnizlemeSorgusu'), P12: reader('P12OnizlemeSorgusu') } as const
