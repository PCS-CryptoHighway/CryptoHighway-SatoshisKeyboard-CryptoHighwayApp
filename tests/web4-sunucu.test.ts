import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '../src/api/session'
import { ATTEMPT_ID, parseLfkForgeResult, parseLfkMe } from '../src/api/m4'
import { KEYBOARD_CODES, parseKeyboardSlots } from '../src/api/terminal'
import { forgeLfk, useM4 } from '../src/store/sunucu/m4'
import { equipKeyboard, useServerTerminal } from '../src/store/sunucu/terminal'

// Web-4 · the web against Server `sk` f7b4404f (Server-3 + TR approval):
//   1. equipping a keyboard (S2-b′ /sk/keyboard/*): the dock is the server's, the default slot when the flag is off;
//   2. LFA + / reforge on the server's M2 dice (S5-a′): one attemptId per press, the server's answer only;
//   3. the server's own source text holds every field the parsers read and every request the web sends;
//   4. the cost and chance shown on the + and reforge keys are the server's own functions, character for character.
// Bodies a store test serves follow the server's types at f7b4404f (section 3 holds them field by field).

const SHA = 'f7b4404f'
const SERVER = join(import.meta.dirname, '..', '..', 'Server')
const hasCommit = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const serverFile = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${SHA}:${path}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
const webFile = (path: string) => readFileSync(join(import.meta.dirname, '..', path), 'utf8')

function block(text: string, start: RegExp): string {
  const at = text.search(start)
  expect(at, String(start)).toBeGreaterThanOrEqual(0)
  const rest = text.slice(at + 1)
  const end = rest.search(/\n(export |async function |function |const [a-zA-Z_]+ = |interface |type [A-Z])/)
  return text.slice(at, end < 0 ? undefined : at + 1 + end)
}
function expectFields(text: string, fields: readonly string[], where: string) {
  for (const f of fields) {
    if (/^\w+$/.test(f)) expect(text, `${where} · ${f}`).toMatch(new RegExp(`\\b${f}\\b`))
    else expect(text, `${where} · ${f}`).toContain(f)
  }
}

const signIn = (uid = 'u1') => setSession({ uid, token: async () => 'token' })
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
type Call = { method: string; path: string; body: unknown }
function serveBy(route: (c: Call) => Response | Promise<Response>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const c = { method: init?.method ?? 'GET', path: String(url).replace(/^\/sk-api/, ''), body: init?.body ? JSON.parse(String(init.body)) : null }
      calls.push(c)
      return route(c)
    }),
  )
  return calls
}

afterEach(() => {
  setSession(null)
  vi.unstubAllGlobals()
  useServerTerminal.setState({ slots: undefined })
  useM4.setState({ forgeLog: undefined })
})

// An SkKeyboardDTO (klavye.service.ts klavyeDTO) and the kusanmaDurumu body around it.
const kb = (id: string, over: Record<string, unknown> = {}) => ({
  id, userItemId: `ui-${id}`, kind: 'KEYBOARD', tier: 'paragon', plus: 3, leverage: 2.3, name: "Satoshi's Keyboard Paragon +3",
  serial: 2, season: 1, equipped: false, trialEndsAt: null, status: 'ACTIVE', legend: false, lost: false, lostToKeeperNo: null, keysSpent: 0, ...over,
})
// An LfkEsya (lfk.service.ts esyaDto) and a DemirciSonucu around it.
const item = (over: Record<string, unknown> = {}) => ({
  id: 'it1', baseId: 'reflex-glove', name: 'Reflex Glove', mode: 'reflex', rarity: 'rare', plus: 3, roll: 0.5, affix: 'combo', affixRoll: 0.4,
  passive: { label: 'Window', unit: 'ms', value: 12 }, secondary: { label: 'Combo', unit: '%', value: 3.1 }, active: { id: 'slow', name: 'Slow', describe: 'x', durationMs: 3000 },
  equipped: false, nftItemId: null, acquiredAt: '2026-10-02T10:00:00.000Z', serial: 1004, season: 1, reforges: 0, ...over,
})
const roll = (nonce: number, bps: number) => ({ nonce, clientSeed: 'ab12cd34', bps, seedHash: 'h', serverSeed: null })
const plusResult = (over: Record<string, unknown> = {}) => ({ attemptId: 'attempt-001', action: 'plus', success: true, costGold: 51, chanceBps: 7000, rolls: [roll(5, 1234)], seed: { hash: 'h2', rotated: false }, item: item({ plus: 4 }), createdAt: '2026-10-02T10:00:00.000Z', ...over })

describe('1 · the keyboard slot reads as the server writes it', () => {
  it('equipped is one of the list; a Master or a stray equipped keyboard is not the contract; the default slot is null', () => {
    const body = { equipped: kb('a', { equipped: true }), keyboards: [kb('a', { equipped: true, openPositionId: 'p1' }), kb('b', { openPositionId: null, trialEndsAt: '2026-10-03T00:00:00.000Z' })], openPositionId: 'p1' }
    const s = parseKeyboardSlots(body)!
    expect(s.equipped?.id).toBe('a')
    expect(s.keyboards.map((k) => [k.id, k.openPositionId, k.trialEndsAt != null])).toEqual([['a', 'p1', false], ['b', null, true]])
    expect(parseKeyboardSlots({ equipped: null, keyboards: [], openPositionId: null })).toEqual({ equipped: null, keyboards: [], openPositionId: null })
    expect(parseKeyboardSlots({ ...body, equipped: kb('z', { equipped: true }) })).toBeNull()
    expect(parseKeyboardSlots({ ...body, keyboards: [...body.keyboards, kb('m', { kind: 'MASTER', openPositionId: null })] })).toBeNull()
    expect(parseKeyboardSlots({ ...body, openPositionId: 3 })).toBeNull()
  })

  it('without a session nothing is asked; equipping sends the id and shows only the server’s answer', async () => {
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    expect(await equipKeyboard('b')).toEqual({ ok: false, reason: 'signed-out' })
    expect(spy).not.toHaveBeenCalled()
    signIn()
    const after = { equipped: kb('b', { equipped: true }), keyboards: [kb('a', { openPositionId: 'p1' }), kb('b', { equipped: true, openPositionId: null })], openPositionId: null }
    const calls = serveBy(() => json(after))
    const r = await equipKeyboard('b')
    expect(r.ok).toBe(true)
    expect(calls).toEqual([{ method: 'POST', path: '/sk/keyboard/equip', body: { keyboardId: 'b' } }])
    // The position stays on the keyboard that opened it (a), the slot now names b.
    expect(useServerTerminal.getState().slots?.data?.equipped?.id).toBe('b')
    expect(useServerTerminal.getState().slots?.data?.keyboards.find((k) => k.id === 'a')?.openPositionId).toBe('p1')
  })

  it('a refusal changes nothing; an ended trial or a lost legend re-reads the slots', async () => {
    signIn()
    useServerTerminal.setState({ slots: { data: { equipped: null, keyboards: [], openPositionId: null } } })
    const calls = serveBy((c) => (c.method === 'POST' ? json({ status: 'error', code: 'TRIAL_ENDED' }, 409) : json({ equipped: null, keyboards: [], openPositionId: null })))
    const r = await equipKeyboard('b')
    expect(r).toMatchObject({ ok: false, code: 'TRIAL_ENDED' })
    await vi.waitFor(() => expect(calls.map((c) => c.path)).toEqual(['/sk/keyboard/equip', '/sk/keyboard/equipped']))
    serveBy(() => json({ status: 'error', code: 'EQUIP_BUSY' }, 409))
    expect(await equipKeyboard('b')).toMatchObject({ ok: false, code: 'EQUIP_BUSY' })
    expect(useServerTerminal.getState().slots?.data).toEqual({ equipped: null, keyboards: [], openPositionId: null })
  })

  it('the server dock reads the slot from the server only, and the flag-off answer is the default slot', () => {
    const src = webFile('src/screens/terminal/KeyboardDock.tsx')
    const server = src.slice(src.indexOf('function ServerKeyboardDock('), src.indexOf('export function KeyboardDock('))
    expect(server).not.toMatch(/useGame/)
    expect(server).toContain('useServerTerminal((s) => s.slots)')
    expect(server).toContain("failure.reason === 'closed'")
    expect(server).toContain("t('dock.server.defaultSlot')")
    expect(src).toContain("return TERMINAL_SOURCE === 'server' ? <ServerKeyboardDock /> : <LocalKeyboardDock />")
  })
})

describe('2 · LFA + and reforge on the server’s dice', () => {
  it('a + is one roll with its threshold, a reforge two rolls with none; anything else is malformed', () => {
    expect(parseLfkForgeResult(plusResult())).toMatchObject({ action: 'plus', success: true, chanceBps: 7000, item: { plus: 4, serial: 1004 } })
    const reforge = { ...plusResult(), action: 'reforge', chanceBps: null, rolls: [roll(6, 10), roll(7, 9000)], item: item({ reforges: 1 }) }
    expect(parseLfkForgeResult(reforge)?.item.reforges).toBe(1)
    expect(parseLfkForgeResult({ ...reforge, chanceBps: 5000 })).toBeNull()
    expect(parseLfkForgeResult({ ...plusResult(), rolls: [roll(5, 1), roll(6, 2)] })).toBeNull()
    expect(parseLfkForgeResult({ ...plusResult(), action: 'burn' })).toBeNull()
  })

  it('one press = one attemptId: a lost answer is sent again with the same id; NO_GOLD keeps the server’s cost', async () => {
    signIn()
    const calls = serveBy(() => Promise.reject(new TypeError('network')))
    expect(await forgeLfk('it1', 'plus')).toEqual({ ok: false, reason: 'offline' })
    expect(calls).toHaveLength(2)
    expect(calls[0]!.path).toBe('/sk/lfk/items/it1/plus')
    expect(calls[1]!.body).toEqual(calls[0]!.body)
    expect(String((calls[0]!.body as { attemptId: string }).attemptId)).toMatch(ATTEMPT_ID)
    serveBy(() => json({ status: 'error', message: 'Not enough gold (76)', code: 'NO_GOLD', details: { costGold: 76, action: 'plus' } }, 402))
    expect(await forgeLfk('it1', 'plus')).toMatchObject({ ok: false, code: 'NO_GOLD', details: { costGold: 76 } })
  })

  it('a landed + reads the LFK page and the wallet again (gold was spent on the server) and drops the stale record', async () => {
    signIn()
    useM4.setState({ forgeLog: { it1: { data: [] } } })
    const calls = serveBy((c) => (c.method === 'POST' ? json({ data: plusResult() }, 201) : json({ status: 'error', code: 'X' }, 503)))
    const r = await forgeLfk('it1', 'plus', 'attempt-xyz-1')
    expect(r.ok).toBe(true)
    expect(calls[0]).toEqual({ method: 'POST', path: '/sk/lfk/items/it1/plus', body: { attemptId: 'attempt-xyz-1' } })
    await vi.waitFor(() => expect(calls.map((c) => c.path)).toEqual(expect.arrayContaining(['/sk/lfk/me', '/sk/wallet'])))
    expect(useM4.getState().forgeLog?.it1).toBeUndefined()
  })

  it('the LFK page: an older server is a closed forge; the open forge carries its seed commitment', () => {
    const me = (forge: unknown) => ({ data: { items: [item()], loadout: [], slots: 3, runs: [], openRun: null, openFocus: null, board: { windowStart: '2026-10-02T00:00:00.000Z', rows: [], you: null, total: 0 }, forge } })
    expect(parseLfkMe(me({ open: false, code: 'FORGE_NOT_OPEN', requires: 'the dice' }))).toMatchObject({ forgeOpen: false, forgeSeed: null, forgeRequires: 'the dice' })
    expect(parseLfkMe(me({ open: true, code: null, requires: null, seed: { hash: 'h', nonceCount: 3, rotateAt: 20 }, clientSeed: 'ab' }))).toMatchObject({ forgeOpen: true, forgeSeed: { hash: 'h', nonceCount: 3, rotateAt: 20 } })
    expect(parseLfkMe(me({ open: true, code: null, requires: null }))).toBeNull()
    // An item from before S5-a′ (no serial, season, reforges) still reads; a broken serial does not.
    const { serial: _s, season: _se, reforges: _r, ...older } = item()
    expect(parseLfkMe({ data: { ...me({ open: false }).data, items: [older] } })?.items[0]).toMatchObject({ serial: null, season: null, reforges: null })
    expect(parseLfkMe({ data: { ...me({ open: false }).data, items: [item({ serial: 'x' })] } })).toBeNull()
  })

  it('the server LFK screen draws + and reforge only when the server says the forge is open, and sends through forgeLfk', () => {
    const src = webFile('src/screens/lfa/ServerLfk.tsx')
    const items = src.slice(src.indexOf('export function ServerLfaItems('), src.indexOf('export function ServerFocusSession('))
    expect(items).toMatch(/\{me\.forgeOpen \? \(\s*<button[\s\S]*?data-lfk-forge="plus"/)
    expect(items).toMatch(/\{me\.forgeOpen && \(\s*<button[\s\S]*?data-lfk-forge="reforge"/)
    expect(items).toContain('await forgeLfk(it.id, action)')
    expect(items).not.toMatch(/useGame\(\)|plusLfa|reforgeLfa/)
  })
})

describe.skipIf(!hasCommit)(`3 · the server's source at ${SHA}`, () => {
  it('routes: /sk/keyboard behind its flag, the LFK forge routes behind the authenticator', () => {
    const sk = serverFile('src/features/sk/sk.kimlikli.route.ts')
    expect(sk).toContain("router.use('/keyboard', skModulKapisi(SK_TERMINAL_KLAVYE_BAYRAGI), kusanmaRouter);")
    expect(sk).toContain("router.use('/lfk', lfkRouter);")
    const kr = serverFile('src/features/sk-klavye/kusanma.route.ts')
    expect(kr).toMatch(/router\.get\(\s*'\/equipped'/)
    expect(kr).toMatch(/router\.post\(\s*'\/equip',\s*validator\(kusanmaSchema\)/)
    expect(kr).toContain("body: z.object({ keyboardId: z.string().uuid(")
    const lr = serverFile('src/features/sk-lfk/lfk.route.ts')
    for (const line of ["router.post('/items/:id/plus', validator(esyaDemirciSchema), esyaPlusHandler);", "router.post('/items/:id/reforge', validator(esyaDemirciSchema), esyaReforgeHandler);", "router.get('/items/:id/forge-log', esyaDemirciDefteriHandler);"])
      expect(lr, line).toContain(line)
    const lc = serverFile('src/features/sk-lfk/lfk.controller.ts')
    expect(block(lc, /export const esyaDemirciSchema = /)).toContain('attemptId: z.string().regex(DENEME_DESENI')
    expect(lc).toContain('res.status(r.yeni ? 201 : 200).json({ data: r.sonuc });')
    expect(lc).toContain('res.json({ data: await esyaDemirciDefteri(uidOf(req), req.params.id) });')
    expect(serverFile('src/features/sk-lfk/lfk.service.ts')).toContain(`const DENEME_DESENI = ${ATTEMPT_ID.source.replace(/^/, '/')}/`)
  })

  it('the slot body (kusanma.service.ts KusanmaDurumu) and every refusal the web words', () => {
    const svc = serverFile('src/features/sk-klavye/kusanma.service.ts')
    expectFields(block(svc, /export interface KusanmaDurumu /), ['equipped: SkKeyboardDTO | null', 'keyboards: Array<SkKeyboardDTO & { openPositionId: string | null }>', 'openPositionId: string | null'], 'KusanmaDurumu')
    expect(block(svc, /export async function kusanmaDurumu\(/)).toContain('keyboards: kusanilabilir.map((k) => ({ ...klavyeDTO(k, ek), openPositionId: acik.get(k.id) ?? null })),')
    expect(block(svc, /export async function kusan\(/)).toContain('return kusanmaDurumu(uid, now);')
    for (const code of KEYBOARD_CODES) expect(svc, code).toContain(`'${code}'`)
    // Only keyboards are listed (a Master is never equippable).
    expect(block(svc, /export async function kusanmaDurumu\(/)).toContain("where: { userId: uid, kind: 'KEYBOARD' }")
  })

  it('the forge answer (lfk.service.ts DemirciSonucu, LfkEsya, LfkBen.forge) and its refusals', () => {
    const svc = serverFile('src/features/sk-lfk/lfk.service.ts')
    expectFields(block(svc, /export interface DemirciSonucu /), ['attemptId', "action: 'plus' | 'reforge'", 'success', 'costGold', 'chanceBps: number | null', 'rolls: AtisYuzeyi[]', 'seed: { hash: string; rotated: boolean }', 'item: LfkEsya', 'createdAt'], 'DemirciSonucu')
    expectFields(block(svc, /export interface LfkEsya /), ['serial: number | null', 'season: number', 'reforges: number'], 'LfkEsya')
    expect(block(svc, /export interface LfkBen /)).toContain('forge: { open: true; code: null; requires: null; seed: { hash: string; nonceCount: number; rotateAt: number }; clientSeed: string };')
    for (const code of ['NO_GOLD', 'MAX_PLUS', 'ATTEMPT_ID_REUSED', 'INVALID_ATTEMPT_ID', 'ITEM_NOT_FOUND']) expect(svc, code).toContain(`'${code}'`)
    expect(svc).not.toContain("'FORGE_NOT_OPEN'")
    // The rolls are the M2 dice's own surface — the same reader as the Quantum Reforge's.
    expectFields(block(serverFile('src/features/sk-zar/zar.service.ts'), /export function atisDTO\(/), ['nonce', 'clientSeed', 'bps', 'seedHash', 'serverSeed'], 'atisDTO')
  })

  it('the cost and chance on the keys are the server’s functions, character for character', () => {
    const server = serverFile('src/features/sk-arena/lfa.rules.ts')
    const web = webFile('packages/sk-core/src/rules/lfa.ts')
    for (const start of [/const PLUS_CHANCE_BPS = /, /export function plusChanceBps\(/, /export function plusCostGold\(/, /export function reforgeCostGold\(/, /export const LFA_MAX_PLUS = /]) expect(block(web, start).trim(), String(start)).toBe(block(server, start).trim())
    // + uses the threshold the key shows; reforge cost by rarity.
    const forge = block(serverFile('src/features/sk-lfk/lfk.service.ts'), /export async function esyaDemirci\(/)
    expect(forge).toContain("const costGold = is === 'plus' ? plusCostGold(e.plus) : reforgeCostGold(e.rarity as Rarity);")
    expect(forge).toContain("const chanceBps = is === 'plus' ? plusChanceBps(e.plus) : null;")
  })
})
