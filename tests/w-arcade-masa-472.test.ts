// Web Blok 472 · the Arcade desk keeps its anatomy without the server (plan §0.3 role rule, M0 `ch-sk-m0.html` Arcade:
// price · next lock · sparkline · running round · OFFLINE · ▲UP/▼DOWN · stakes · entry line). With no round answered the
// desk draws every row closed: the times and the ×N say «—», the keys and the stakes are disabled, nothing is made up.
// The stakes and the entry gold are sk-core DEMO.arcade, the same values the server reads (ARCADE_MIKTARLAR,
// ARCADE_GIRIS_GOLD; w-arcade-467 C3).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it, vi } from 'vitest'

// The screen's links need a router; the desk is what is measured, so a link renders as its anchor.
vi.mock('@tanstack/react-router', async (orig) => {
  const { createElement: h } = await import('react')
  return { ...(await orig<object>()), Link: ({ children, to }: { children?: unknown; to?: string }) => h('a', { href: to }, children as never) }
})

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
})

const { setLang } = await import('../src/i18n')
const { Arcade } = await import('../src/screens/Arcade')
const { DEMO } = await import('@ch/sk-core/config/demo-params')
const { fmtUsdShort } = await import('@ch/sk-core/core/format')

// The selected pool's desk: the one section that carries the live-entries list.
function desk(lang: 'en' | 'tr'): string {
  const aria = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'src/i18n', lang, 'arcadeScreen.json'), 'utf8'))['desk.liveEntriesAria'] as string
  const html = renderToStaticMarkup(createElement(Arcade))
  const sections = html.split('<section').filter((s) => s.includes(`aria-label="${aria}"`))
  expect(sections, 'one desk').toHaveLength(1)
  return sections[0]!.replace(/<!-- -->/g, '')
}
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>.*?<\/button>/g)].map((m) => m[0])

afterAll(() => setLang('en'))

describe.each([
  ['en', 'next round locks in', 'running round · closes in —', 'entry 1 gold · no cancel after entry', '— if it wins'],
  ['tr', 'sonraki tur kilitlenir', 'süren tur · kapanış —', 'giriş 1 gold · girişten sonra iptal yok', 'kazanırsa —'],
] as const)('the closed desk (%s)', (lang, locks, running, entry, multiple) => {
  it('draws every M0 row, its values «—»', () => {
    setLang(lang)
    const d = desk(lang)
    expect(d).toMatch(new RegExp(`${locks}\\s*</span><b[^>]*>—</b>`))
    expect(d).toContain(running)
    expect(d).toContain(entry.replace('1', String(DEMO.arcade.entryGold)))
    expect(d.split(multiple).length - 1, 'both keys say «—»').toBe(2)
  })
  it('the keys and the stakes are there and closed', () => {
    setLang(lang)
    const b = buttons(desk(lang))
    const sides = b.filter((x) => x.includes('▲') || x.includes('▼'))
    expect(sides).toHaveLength(2)
    for (const x of sides) expect(x).toMatch(/<button[^>]* disabled=""/)
    const stakes = b.filter((x) => /\$\d/.test(x))
    expect(stakes.map((x) => x.replace(/<[^>]*>/g, ''))).toEqual(DEMO.arcade.stakes.map((v) => fmtUsdShort(v, lang)))
    for (const x of stakes) expect(x).toMatch(/<button[^>]* disabled=""/)
  })
})
