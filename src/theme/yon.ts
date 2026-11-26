// iOS X364 · X381 (Onay 292 Kalem 1): the one gain / loss colour rule — the direction comes from the PRINTED text, not
// from the raw number. iOS `skMetinYonu` (signed percent text «+%0,30» · «-%1,20» · «%0,00») and `skGovdeYonu` (a short
// amount that carries only the minus: «$0,50» · «-$1,2K» · «$0,00»): no 1–9 digit in the text → 0 (a value that prints
// as zero is unsigned and neutral; «—» is neutral too), a leading «-» → −1, otherwise +1. `skYonRengi`: +1 gain
// (`text-data` = rdlVeri), −1 loss (`text-ember` = rdlZarar), 0 neutral (`text-amber-dim` = rdlSoluk).
export type Dir = -1 | 0 | 1

export const printedDir = (text: string): Dir => (!/[1-9]/.test(text) ? 0 : text.trimStart().startsWith('-') ? -1 : 1)

export const dirTone = (dir: Dir, neutral = 'text-amber-dim'): string => (dir > 0 ? 'text-data' : dir < 0 ? 'text-ember' : neutral)

// The colour of a printed change / PnL / percent text: pass the SAME string the surface prints.
export const printedTone = (text: string, neutral?: string): string => dirTone(printedDir(text), neutral)
