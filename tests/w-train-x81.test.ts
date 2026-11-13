import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PATTERNS, knownPattern, parseCampaign, parseLessons } from '../src/api/train'

// X81 (RN X66 precedent): the web's Train enums are generated from the Server; an unknown value doesn't drop the page.
const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? join(ROOT, '..', 'Server'))
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const card = { id: 'P99', baslik: 't', vaat: 'v', kalip: 'yarinin-kalibi', tur: 'YENI', yol: null, sure: null, kaynakIzleri: [], oyuncuDurumu: 'yeni-durum', kosul: null }

describe('X81', () => {
  it('the generated file equals the Server (not measured without a checkout)', () => {
    if (!existsSync(join(SERVER, '.git'))) return void process.stderr.write(`w-train-x81: NOT MEASURED - no Server checkout at ${SERVER}\n`)
    const r = spawnSync('node', [join(ROOT, 'scripts/train-sozlesme-uret.mjs'), '--check'], { encoding: 'utf8', env: { ...process.env, SK_SERVER_DIR: SERVER } })
    expect(r.status, r.stderr).toBe(0)
  })
  it('13 patterns; a known list has no hand-written copy', () => {
    expect(PATTERNS).toHaveLength(13)
    expect(read('src/api/train.ts')).not.toMatch(/\['tp-sl-tur'/)
    expect(knownPattern('sinyal-seferi')).toBe(true)
    expect(knownPattern('yarinin-kalibi')).toBe(false)
  })
  it('an unknown pattern, kind and state keep the lesson list', () => {
    const r = parseLessons({ data: [card] })
    expect(r?.[0]?.pattern).toBe('yarinin-kalibi')
    expect(r?.[0]?.kind).toBe('YENI')
    expect(r?.[0]?.playerState).toBe('yeni-durum')
    expect(parseLessons({ data: [{ ...card, kalip: 7 }] })).toBeNull()
  })
  it('the registry and the playable list agree: only what has a view can START', () => {
    const reg = read('src/screens/train/patterns/index.tsx')
    expect(reg.match(/: SignalCampaign/g)).toHaveLength(1)
    expect(reg.match(/'tp-sl-tur': TpSlTur/g)).toHaveLength(1)
    expect(reg.match(/cagri: Breakout,/g)).toHaveLength(1)
    expect(reg.match(/bolge: Zones,/g)).toHaveLength(1)
    expect(reg.match(/'zamana-yayma': ZamanaYayma,/g)).toHaveLength(1)
    expect(reg.match(/likidite: Liquidity,/g)).toHaveLength(1)
    expect(reg.match(/tasfiye: Liquidation,/g)).toHaveLength(1)
    expect(reg.match(/rejim: Regime,/g)).toHaveLength(1)
    // W-10 · K3: P10 has a view but the Server keeps the lesson `denetimli` (not in GET /dersler) → not in the START list.
    expect(reg.match(/ikili: Binary,/g)).toHaveLength(1)
    // W-18 · K3: P18 the same (Server `denetimli`).
    expect(reg.match(/akis: Flow,/g)).toHaveLength(1)
    // W-16 · K3: P16 the same (Server `denetimli`).
    expect(reg.match(/itki: Impulse,/g)).toHaveLength(1)
    expect(read('src/screens/train/parts.tsx')).toMatch(/PLAYABLE_PATTERNS: readonly string\[\] = \['sinyal-seferi', 'tp-sl-tur', 'cagri', 'bolge', 'zamana-yayma', 'likidite', 'tasfiye', 'rejim'\]/)
    expect(reg).toMatch(/w\.t\('trainScreen:kart\.oynanmiyor'\)/)
    const player = read('src/screens/train/LessonPlayer.tsx')
    expect(player).toMatch(/disabled=\{locked \|\| player\.busy \|\| !playable\}/)
    expect(player).toMatch(/disabled=\{player\.busy \|\| !playableLesson\(lesson\)\}/)
    expect(read('src/screens/train/LessonList.tsx')).toMatch(/playablePattern\(lesson\.pattern\) \?/)
    expect(read('src/screens/Train.tsx')).toMatch(/playablePattern\(lesson\.pattern\) && \(/)
  })
  it('EXPIRED is a word, not a dash: both enums carry SURESI_DOLDU', () => {
    expect(read('src/screens/train/parts.tsx').match(/SURESI_DOLDU: t\('durum\.suresiDoldu'\)/g)).toHaveLength(2)
    expect(parseCampaign).toBeTypeOf('function')
  })
})
