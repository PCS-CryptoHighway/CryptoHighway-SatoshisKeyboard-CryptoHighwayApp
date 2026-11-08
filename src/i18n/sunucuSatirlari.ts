import lines from './sunucu-satirlari.json'

// X78b (plan: everything shown is true; TR read 262): some lines are true only in a build whose flag opens the server read. The
// catalogs hold the flag-closed line; this one place swaps the open line in. Nothing else chooses by flag for text.
export type BuildFlags = { crowd: boolean; terminal: boolean }
type Line = { bayrak: 'crowd' | 'terminal' | 'ikisi'; en: string; tr: string }
type Catalogs = Record<'en' | 'tr', Record<string, Record<string, string>>>

export const SERVER_LINES = lines.satirlar as Record<string, Line>

const open = (flag: Line['bayrak'], f: BuildFlags) => (flag === 'ikisi' ? f.crowd && f.terminal : f[flag])

export function applyServerLines(resources: Catalogs, flags: BuildFlags): void {
  for (const [id, line] of Object.entries(SERVER_LINES)) {
    if (!open(line.bayrak, flags)) continue
    const at = id.indexOf(':')
    const [ns, key] = [id.slice(0, at), id.slice(at + 1)]
    for (const lang of ['en', 'tr'] as const) {
      const catalog = resources[lang][ns]
      if (catalog) catalog[key] = line[lang]
    }
  }
}

export const buildFlags = (): BuildFlags => ({
  crowd: import.meta.env?.VITE_SK_CROWD === 'server',
  terminal: import.meta.env?.VITE_SK_TERMINAL === 'server',
})
