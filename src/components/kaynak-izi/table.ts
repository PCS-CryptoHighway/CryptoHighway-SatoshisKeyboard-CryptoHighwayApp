import { INFO, type InfoId } from '../../content/info'
import trace from '../../content/info/trace.json'

// Info sheet -> the trace codes its SOURCE TRACE section shows. Generated from the server register by
// scripts/info-tr-al.ts (the same table iOS generates: SKKaynakIziSayfalari); never edited by hand.
const TABLE: Readonly<Record<string, readonly string[]>> = trace.pages

export function traceCodes(page: string): readonly string[] {
  return TABLE[page] ?? []
}

// The other way round: the sheets that carry this code, sorted (the bubble's HOW IT WORKS links).
export function tracePages(code: string): InfoId[] {
  return Object.keys(TABLE)
    .filter((page): page is InfoId => page in INFO && TABLE[page]!.includes(code))
    .sort()
}
