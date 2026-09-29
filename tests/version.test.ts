import { afterEach, describe, expect, it } from 'vitest'
import { BUILD_SHA, QUIET_MS, isBusy, isNewVersion, servedSha, type BusySnapshot } from '../src/core/version'
import { buildSha, versionFile } from '../scripts/version-plugin'

type Stamp = { tag: string; attrs: Record<string, string>; injectTo: string }
type Hooks = {
  config: (c: object, e: { command: string }) => { define: Record<string, string> }
  transformIndexHtml: { handler: () => Stamp[] }
  generateBundle: (this: { emitFile: (f: { fileName: string; source: string }) => void }) => void
}
const hooks = () => versionFile() as unknown as Hooks

const idle: BusySnapshot = { screen: '/terminal', overlay: false, livePlay: false, typing: false, pointerDown: false, lastInputAt: 0, now: 10 * QUIET_MS }

describe('version check', () => {
  it('tests run as a dev build, which never asks for a reload', () => {
    expect(BUILD_SHA).toBe('dev')
    expect(isNewVersion('dev', 'abc')).toBe(false)
  })

  it('offers only a different, known build', () => {
    expect(isNewVersion('aaa', 'bbb')).toBe(true)
    expect(isNewVersion('aaa', 'aaa')).toBe(false)
    expect(isNewVersion('aaa', null)).toBe(false)
    expect(isNewVersion('aaa', 'unknown')).toBe(false)
  })

  it('reads the sha from a version.json body and nothing else', () => {
    expect(servedSha({ sha: 'abc', builtAt: '2026-09-28T00:00:00Z' })).toBe('abc')
    expect(servedSha({ sha: '' })).toBeNull()
    expect(servedSha({ sha: 7 })).toBeNull()
    expect(servedSha('<!doctype html>')).toBeNull()
    expect(servedSha(null)).toBeNull()
  })
})

describe('never in the middle of something', () => {
  it('an idle player on a calm screen can be asked', () => {
    expect(isBusy(idle)).toBe(false)
    expect(isBusy({ ...idle, screen: '/' })).toBe(false)
  })

  it('waits for overlays, live play, typing and a held finger', () => {
    expect(isBusy({ ...idle, overlay: true })).toBe(true)
    expect(isBusy({ ...idle, livePlay: true })).toBe(true)
    expect(isBusy({ ...idle, typing: true })).toBe(true)
    expect(isBusy({ ...idle, pointerDown: true })).toBe(true)
  })

  it('waits until the player has been still for the quiet window', () => {
    expect(isBusy({ ...idle, lastInputAt: idle.now - QUIET_MS + 1 })).toBe(true)
    expect(isBusy({ ...idle, lastInputAt: idle.now - QUIET_MS })).toBe(false)
  })

  it('waits on screens where a round lives only in the page', () => {
    for (const screen of ['/arcade', '/merge-fall', '/lfk', '/arena/duel', '/arena/royale', '/btcfall']) {
      expect(isBusy({ ...idle, screen })).toBe(true)
    }
    expect(isBusy({ ...idle, screen: '/arenas' })).toBe(false)
  })
})

describe('build stamp (scripts/version-plugin)', () => {
  const saved = process.env.SK_BUILD_SHA
  afterEach(() => {
    if (saved === undefined) delete process.env.SK_BUILD_SHA
    else process.env.SK_BUILD_SHA = saved
  })

  it('names a real commit when no override is given', () => {
    delete process.env.SK_BUILD_SHA
    expect(buildSha()).toMatch(/^[0-9a-f]{40}(-dirty)?$/)
  })

  it('writes the same sha into the bundle, index.html and version.json', () => {
    process.env.SK_BUILD_SHA = 'feedc0de'
    const plugin = hooks()
    const config = plugin.config({}, { command: 'build' })
    expect(config.define.__SK_BUILD_SHA__).toBe('"feedc0de"')

    const html = plugin.transformIndexHtml.handler()
    expect(html).toEqual([{ tag: 'meta', attrs: { name: 'sk-build', content: 'feedc0de' }, injectTo: 'head' }])

    const emitted: Array<{ fileName: string; source: string }> = []
    plugin.generateBundle.call({ emitFile: (f) => void emitted.push(f) })
    expect(emitted).toHaveLength(1)
    expect(emitted[0].fileName).toBe('version.json')
    const body = JSON.parse(emitted[0].source)
    expect(body.sha).toBe('feedc0de')
    expect(Number.isNaN(Date.parse(body.builtAt))).toBe(false)
  })

  it('a dev server stamps dev and adds no meta', () => {
    process.env.SK_BUILD_SHA = 'feedc0de'
    const plugin = hooks()
    const config = plugin.config({}, { command: 'serve' })
    expect(config.define.__SK_BUILD_SHA__).toBe('"dev"')
    expect(plugin.transformIndexHtml.handler()).toEqual([])
  })
})
