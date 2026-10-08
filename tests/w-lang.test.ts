// W-lang: the address picks the language (`?lang=tr` beats the stored choice and the browser), so no hop on the way
// to the game may drop it. The dev and preview servers send `/` to `/fun`; that hop keeps the query.
import { describe, expect, it } from 'vitest'
import { modeAddresses } from '../scripts/mode-addresses'

function hop(url: string): { status?: number; location?: string; url?: string; next: boolean } {
  const headers: Record<string, string> = {}
  const res = { statusCode: 200, setHeader: (k: string, v: string) => void (headers[k] = v), end: () => undefined }
  const req = { url }
  let next = false
  modeAddresses()(req as never, res as never, () => void (next = true))
  return { status: next ? undefined : res.statusCode, location: headers.Location, url: req.url, next }
}

describe('W-lang: the language in the address survives the way in', () => {
  it('`/?lang=tr` lands on `/fun?lang=tr`', () => {
    expect(hop('/?lang=tr')).toMatchObject({ status: 302, location: '/fun?lang=tr' })
    expect(hop('/game/?lang=tr&replay=1')).toMatchObject({ status: 302, location: '/fun?lang=tr&replay=1' })
  })

  it('without a query the hop is unchanged', () => {
    expect(hop('/')).toMatchObject({ status: 302, location: '/fun' })
    expect(hop('/game')).toMatchObject({ status: 302, location: '/fun' })
  })

  it('a mode address is served in place (the page reads `?lang=` from its own address)', () => {
    expect(hop('/fun?lang=tr')).toMatchObject({ next: true, url: '/game/index.html' })
    expect(hop('/ranked/terminal')).toMatchObject({ next: true, url: '/game/index.html' })
  })
})
