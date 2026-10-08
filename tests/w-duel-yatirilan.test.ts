// Web Blok 114 (w-ns-ayrim), part 3: the duel's $1,000 in the agent glossary (DERSLER KARAR 57 e, 59 k).
// The $1,000 both sides of a duel get is the stake role: TR "yatırılan" (Blok 107 made the Arena screen say it; the
// Server ⓘ says "aynı yatırılanla"). The agent glossary still said "aynı piyasa ve bakiyede". `agent` is the web's own
// namespace (the Server has no glossary group), so the fix is here.
//   G1 every web TR line whose EN says "same … balance" (the duel's / match's equal stake) says yatırılan, never bakiye
//   G2 the shared virtual-dollar balance stays "bakiye" (another role): the lines that name "your … balance" keep it
import { describe, expect, it } from 'vitest'
import { resources } from '../src/i18n'

// The equal stake: "same market and balance", "same balance", "same {{balance}} balance", "same virtual balance" —
// not "the same virtual dollar balance as Fun" (that is the shared balance).
const SAME = /\bsame\b(?: market)?(?:,| and)? (?:the )?(?:same )?(?:\{\{balance\}\} |virtual )?balance\b(?! as)/i
const STAKE = /yat[ıI]r[ıI]lan/i

describe('G1 · the duel stake is "yatırılan" in TR (KARAR 57 e)', () => {
  it('agent glossary.duel says yatırılan, not bakiye', () => {
    const tr = resources.tr.agent!['glossary.duel']!
    expect(tr).toMatch(STAKE)
    expect(tr).not.toMatch(/bakiye/i)
  })

  it('every TR line whose EN says the same balance for both sides says yatırılan', () => {
    const bad: string[] = []
    let n = 0
    for (const [ns, en] of Object.entries(resources.en)) {
      for (const [k, v] of Object.entries(en)) {
        if (!SAME.test(v)) continue
        const tr = resources.tr[ns]?.[k]
        if (tr === undefined) continue
        n++
        if (!STAKE.test(tr) || /bakiye/i.test(tr.replace(/ortak bakiye\S*|kendi bakiye\S*/gi, ''))) bad.push(`${ns}:${k} "${tr}"`)
      }
    }
    expect(n).toBeGreaterThanOrEqual(4)
    expect(bad).toEqual([])
  })
})

describe('G2 · the shared balance keeps its own word', () => {
  it('"your balance" lines keep bakiye', () => {
    expect(resources.tr.arena!['duel.balanceValue']).toMatch(/bakiye/)
    expect(resources.tr.lfk!['focus.stakeLabel']).toBe('Bakiyenden yatırılan')
  })
})
