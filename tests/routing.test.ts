import { createMemoryHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router'
import { describe, expect, it } from 'vitest'
import { appPath, baseFromPath, MODE_BASE, modeFromPath, withBase } from '../src/core/appPath'

describe('mode addresses: /fun and /ranked', () => {
  it('the address picks the mode; anything else opens Fun', () => {
    expect(modeFromPath('/ranked')).toBe('ranked')
    expect(modeFromPath('/ranked/')).toBe('ranked')
    expect(modeFromPath('/ranked/arena/duel')).toBe('ranked')
    expect(modeFromPath('/RANKED/terminal')).toBe('ranked')
    expect(modeFromPath('/fun')).toBe('fun')
    expect(modeFromPath('/fun/terminal')).toBe('fun')
    expect(modeFromPath('/')).toBe('fun')
    expect(modeFromPath('/rankedx')).toBe('fun')
    expect(modeFromPath('/game/')).toBe('fun')
    expect(baseFromPath('/ranked/forge')).toBe(MODE_BASE.ranked)
    expect(baseFromPath('/funny')).toBe(MODE_BASE.fun)
  })

  it('appPath takes the mode prefix off and leaves the screen path', () => {
    expect(appPath('/fun')).toBe('/')
    expect(appPath('/fun/')).toBe('/')
    expect(appPath('/ranked')).toBe('/')
    expect(appPath('/fun/terminal')).toBe('/terminal')
    expect(appPath('/ranked/arena/duel')).toBe('/arena/duel')
    expect(appPath('/ranked/lfk')).toBe('/lfk')
    expect(appPath('/manipulation')).toBe('/manipulation')
    expect(appPath('/funny')).toBe('/funny')
    expect(appPath('')).toBe('/')
  })

  it('withBase moves the same screen to the other prefix', () => {
    expect(withBase('/ranked/terminal', MODE_BASE.fun)).toBe('/fun/terminal')
    expect(withBase('/fun/arena/royale', MODE_BASE.ranked)).toBe('/ranked/arena/royale')
    expect(withBase('/fun', MODE_BASE.ranked)).toBe('/ranked')
    expect(withBase('/ranked/', MODE_BASE.fun)).toBe('/fun')
  })
})

// Measured 2026-09-28 on @tanstack/react-router 1.170.36 (router-core 1.171.30): router.update({ basepath })
// swaps the prefix at runtime. The browser half (history.replace, back/forward, Link hrefs) was measured
// in a real tab; here the part node can run: the path the router reads and the links it writes.
describe('router basepath follows the mode', () => {
  function makeRouter(url: string, basepath: string) {
    const root = createRootRoute()
    const tree = root.addChildren(['/', '/terminal', '/forge', '/arena/duel'].map((path) => createRoute({ getParentRoute: () => root, path })))
    return createRouter({ routeTree: tree, history: createMemoryHistory({ initialEntries: [url] }), basepath })
  }

  it('reads the screen path under either prefix', async () => {
    for (const [url, base, path] of [
      ['/fun', '/fun', '/'],
      ['/ranked', '/ranked', '/'],
      ['/ranked/terminal', '/ranked', '/terminal'],
      ['/fun/arena/duel', '/fun', '/arena/duel'],
    ] as const) {
      const r = makeRouter(url, base)
      await r.load()
      expect(r.state.location.pathname).toBe(path)
      // Node runs the router in server mode, where a bare prefix leaves no match; the browser matches '/' (measured).
      if (path !== '/') expect(r.state.matches.at(-1)?.routeId).toBe(path)
    }
  })

  it('update({ basepath }) rewrites every link it builds afterwards', async () => {
    const r = makeRouter('/ranked/terminal', MODE_BASE.ranked)
    await r.load()
    expect(r.buildLocation({ to: '/forge' }).href).toBe('/ranked/forge')
    r.update({ ...r.options, basepath: MODE_BASE.fun })
    expect(r.basepath).toBe('/fun')
    expect(r.buildLocation({ to: '/forge' }).href).toBe('/fun/forge')
    expect(r.buildLocation({ to: '/' }).href).toBe('/fun/')
    // The screen does not change: the match stays until the address is replaced.
    expect(r.state.matches.at(-1)?.routeId).toBe('/terminal')
  })
})
