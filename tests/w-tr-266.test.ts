import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SERVER_LINES } from '../src/i18n/sunucuSatirlari'

// X110 · TR read 266: the Server's profile.card lines say that a trade closed without a signing key stays unsigned
// (terminal.imza.ts K4). The web shows them in the build whose terminal flag is open; the closed build keeps its own.
const json = <T>(p: string) => JSON.parse(readFileSync(p, 'utf8')) as T
const rows = json<{ satirlar: Array<{ id: string; tr: string; en: string; sha12: string }> }>('karne/web/tr-onay-266/okuma.json').satirlar

describe('X110', () => {
  it('the four open-build rows are the record, behind the terminal flag, from the Server', () => {
    expect(rows).toHaveLength(4)
    for (const r of rows) {
      expect(createHash('sha256').update(r.tr, 'utf8').digest('hex').slice(0, 12), r.id).toBe(r.sha12)
      const line = SERVER_LINES[r.id.replace(' (bayrak açık)', '')]!
      expect([line.tr, line.en, line.bayrak], r.id).toEqual([r.tr, r.en, 'terminal'])
    }
    expect(SERVER_LINES['info:profile.card.how.0']!.tr).toMatch(/imzasız kalır/)
  })
})
