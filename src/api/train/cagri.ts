import { reader, type PatternContract } from '../train-sozlesme'

// Pattern `cagri` (P03): the server calls a break, the player is scored on it. Server kalip.kayit.ts `cagriEki`, iOS SKKalipCagri.
// The answer's parts by the Server schema's name (the types and the shape check are generated from train.schema.ts,
// scripts/train-sozlesme-uret.mjs); a part not listed has no schema on the Server (preview · decision · result · roundScorecard · scorecard · refusal): its
// screen reads the common fields only. The view draws these numbers; it computes none of them (KARAR 61).
export const CONTRACT = {
  pattern: 'cagri',
  lessons: {
    P03: { visible: 'CagriGorunurDurum', watch: 'p03Izleme' },
  },
} as const satisfies PatternContract
export const readVisible = reader('CagriGorunurDurum')
// The campaign's watch row (SeferDto.p03Izleme[i], Server 542 · KARAR 146).
export const readWatchRow = reader('P03IzlemeSatiri')
