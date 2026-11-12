import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `zamana-yayma` (P06 · P14): buy now or spread over time; P06 slices, P14 steps (the kip is the lesson's constants, never its id). Server kalip.kayit.ts `zamanaYaymaEki`, iOS SKKalipZamanaYayma.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (decision · roundScorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'zamana-yayma',
  lessons: {
    P06: { visible: 'ZamanaYaymaGorunurDurum', preview: 'ZamanaYaymaOnizlemeDto', previewQuery: 'ZamanaYaymaOnizlemeSorgusu' },
    P14: { visible: 'P14GorunurDurum', preview: 'P14OnizlemeDto', previewQuery: 'P14OnizlemeSorgusu', result: 'P14Sonuc', scorecard: 'P14Karnesi' },
  },
} as const satisfies PatternContract
export const readVisible = { P06: reader('ZamanaYaymaGorunurDurum'), P14: reader('P14GorunurDurum') } as const
export const readPreview = { P06: reader('ZamanaYaymaOnizlemeDto'), P14: reader('P14OnizlemeDto') } as const
export const readPreviewQuery = { P06: reader('ZamanaYaymaOnizlemeSorgusu'), P14: reader('P14OnizlemeSorgusu') } as const
export const readResult = { P14: reader('P14Sonuc') } as const
export const readScorecard = { P14: reader('P14Karnesi') } as const
