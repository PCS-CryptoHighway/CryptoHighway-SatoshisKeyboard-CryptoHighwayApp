// X210-web (iOS sk-x211 `SKP18Kapi.kayitliSecim` / `secimKaydiSilinir` + `SKP18SecimKaydi`, KARAR 155 b spirit): the P18 NEXT
// choice survives a page reload while the run lasts. One slot local record "<runId>|<symbol>": read before the first card
// by itself, written as the choice changes, removed when that run is no longer open — on the screen AND on the P18
// scorecard (a finished run shows the scorecard, not the pattern). Another run's record is never read nor removed.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { CHOICE_KEY, choiceRecord, choiceRecordCleared, savedChoice } from '../src/screens/train/patterns/flow/sunum'
import { clearChoice, readChoice, writeChoice } from '../src/screens/train/patterns/flow/secim'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_X210_REF ?? '7ab19c90'
const show = (path: string) => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`${IOS} ${REF}:${path} cannot be read - the pin cannot be measured`)
  }
}
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const SY = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']

// node has no localStorage: a plain one for the single access place
const mem = new Map<string, string>()
const g = globalThis as unknown as { localStorage?: Storage }
g.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, String(v)), removeItem: (k) => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0 } as Storage
afterEach(() => mem.clear())

describe('X210 · the NEXT choice survives a reload while the run lasts', () => {
  it('iOS: the rule, the slot, the wiring (screen and scorecard), the probe claims', () => {
    const parts = show('CryptoHighway/SK/Train/SKP18Parcalari.swift')
    expect(parts).toContain('static func secimKaydi(seferId: String, sembol: String) -> String { seferId + "|" + sembol }')
    expect(parts).toContain('guard seferAcik, let k = kayit.flatMap(ayir), k.sefer == seferId, semboller.contains(k.sembol) else { return nil }')
    expect(parts).toContain('guard let k = ayir(kayit) else { return true }')
    expect(parts).toContain('return !seferAcik && k.sefer == seferId')
    expect(parts).toContain('guard let i = kayit.lastIndex(of: "|") else { return nil }')
    const akis = show('CryptoHighway/SK/Train/Kalip/SKKalipAkis.swift')
    expect(akis).toContain('_secili = State(initialValue: kayitliSecim(seferId: baglam.sefer.id))')
    expect(akis).toContain('guard let yeni, seferAcik else { return }')
    expect(show('CryptoHighway/SK/Train/SKP18Karnesi.swift')).toContain('if let seferId { SKP18SecimKaydi.temizle(seferId: seferId, seferAcik: seferAcik) }')
    expect(show('tools/numbers/sk_p18_akis_probe.swift')).toContain('dogrula(KS(kayit2, "a|b", true, SY) == "SOLUSDT", "D2"')
  })
  it('the pure gate = the probe’s claims, one by one', () => {
    const kayit = choiceRecord('sf-1', 'ETHUSDT')
    expect(kayit).toBe('sf-1|ETHUSDT')
    expect(savedChoice(kayit, 'sf-1', true, SY)).toBe('ETHUSDT')
    expect(savedChoice(null, 'sf-1', true, SY)).toBeNull()
    expect(savedChoice(kayit, 'sf-2', true, SY)).toBeNull()
    expect(savedChoice(kayit, 'sf-1', false, SY)).toBeNull()
    expect(savedChoice(kayit, 'sf-1', true, ['BTCUSDT', 'SOLUSDT'])).toBeNull()
    expect(savedChoice(kayit, 'sf-1', true, [])).toBeNull()
    expect([savedChoice('bozuk', 'sf-1', true, SY), savedChoice('sf-1|', 'sf-1', true, SY), savedChoice('|ETHUSDT', '', true, SY)]).toEqual([null, null, null])
    expect(savedChoice(choiceRecord('a|b', 'SOLUSDT'), 'a|b', true, SY)).toBe('SOLUSDT')
    expect(choiceRecordCleared(kayit, 'sf-1', false)).toBe(true)
    expect(choiceRecordCleared(kayit, 'sf-1', true)).toBe(false)
    expect([choiceRecordCleared(kayit, 'sf-2', false), choiceRecordCleared(kayit, 'sf-2', true)]).toEqual([false, false])
    expect(choiceRecordCleared(null, 'sf-1', false)).toBe(false)
    expect(choiceRecordCleared('bozuk', 'sf-1', true)).toBe(true)
    // the web key keeps the `sk:` prefix (the demo reset clears every sk: key)
    expect(CHOICE_KEY).toBe('sk:p18.siradakiSecim')
  })
  it('the single storage place: write → read back after a «reload»; a closed run removes only its own record', () => {
    writeChoice('sf-1', 'ETHUSDT')
    expect(mem.get(CHOICE_KEY)).toBe('sf-1|ETHUSDT')
    expect(readChoice('sf-1', true, SY)).toBe('ETHUSDT')
    clearChoice('sf-2', false)
    expect(mem.get(CHOICE_KEY)).toBe('sf-1|ETHUSDT')
    clearChoice('sf-1', true)
    expect(mem.get(CHOICE_KEY)).toBe('sf-1|ETHUSDT')
    clearChoice('sf-1', false)
    expect(mem.has(CHOICE_KEY)).toBe(false)
    expect(readChoice('sf-1', true, SY)).toBeNull()
    // storage that throws (private window) → today's behaviour, no crash
    const keep = g.localStorage
    g.localStorage = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') }, removeItem: () => { throw new Error('denied') } } as unknown as Storage
    expect(() => [readChoice('sf-1', true, SY), writeChoice('sf-1', 'ETHUSDT'), clearChoice('sf-1', false)]).not.toThrow()
    expect(readChoice('sf-1', true, SY)).toBeNull()
    g.localStorage = keep
  })
  it('the screen reads it before the first card, writes it while the run is open, removes it when the run closes; the scorecard removes it too', () => {
    const flow = read('src/screens/train/patterns/Flow.tsx')
    expect(flow).toContain('const [selected, setSelected] = useState<string | null>(() => readChoice(campaign.id, open, setup.symbols))')
    expect(flow).toMatch(/useEffect\(\(\) => \{\n\s+if \(selected != null && open\) writeChoice\(campaign\.id, selected\)\n\s+\}, \[selected, open, campaign\.id\]\)/)
    expect(flow).toContain('useEffect(() => clearChoice(campaign.id, open), [campaign.id, open])')
    const parts = read('src/screens/train/patterns/FlowParts.tsx')
    expect(parts).toContain("useEffect(() => clearChoice(campaign.id, campaign.state === 'ACIK'), [campaign.id, campaign.state])")
  })
})
