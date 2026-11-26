// Web Blok 112 (w-boards-104), part 1: the name `boards` and the two Server groups of the leaderboard and cutoff records.
// Server Blok 104 (sk-i18n-boards 4636f503, DERSLER KARAR 81) gave the Server catalog the iOS groups `boards` (31 keys,
// the leaderboard screen) and `kesimKayit` (25 keys, the cutoff records). The web had its own 64-key namespace called
// `boards`, and its own copies of the same lines in four more places (Profile cutoffs, the cutoff ceremony's lane names,
// the no-reward line, the board reward lines). One role, one place:
//   N1 `boards` and `kesimKayit` are verbatim copies of Server 4636f503 (info-tr-al UI_COPIES, i18n-parite SERVER_GROUPS);
//      the web's own leaderboard lines live in `leaderboards` (KARAR 59 n: LİDERLİK TABLOLARI / tablo)
//   R1 the retired web keys are gone in both languages, and no source file asks for them
//   R2 the touched web namespaces hold no line that is a Server boards/kesimKayit line (the same text twice = one role
//      in two places)
//   L1 Leaderboards draws its group, lane, period, join, points and count lines from `boards:` (EN = Server EN,
//      TR = Server TR); the records line from `kesimKayit:`
//   K1 Profile's cutoff block, the ceremony's lane names, the bell's no-reward line and the board reward lines are
//      `kesimKayit:` / `boards:` lines
//   S1 a bell notice saved before this block (`growth:notify.reward.noneBody`) still reads after the store migrates
//   C1 a web namespace named like a Server group is a copy, except the three measured and reported here
//
// The Server is read from git only (`../Server`, ref pinned to 4636f503). No Server = not measured (skipped), never green.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { fmtAmount } from '@ch/sk-core/core/format'
import { i18n, resources } from '../src/i18n'

const ROOT = resolve(import.meta.dirname, '..')
const SERVER = resolve(process.env.SK_SERVER_DIR ?? resolve(ROOT, '../Server'))
const SHA = '4636f503'
// The ⓘ mirror moved on to Server 105 (sk-keys-hane 67f42daf ⊇ 104; boards/kesimKayit unchanged there, ⓘ KEYS places),
// then to Server 113 (sk-tr-paket-forge b59befa4 ⊇ 105; Blok 119: paket names/odds, the `ors` copy; ⓘ unchanged) and
// Server 118 (sk-tr-tek-cumle a527bcc7 ⊇ 113; Blok 119 (8): events:soru TR order), then Server 128 (sk-tr-keyboard
// 8ec9b5c8 ⊇ 127 da66ca27; web Blok 134: boards kulvar.play/sirada TR, ors + ⓘ item "klavye"), then Server 136
// (sk-server-136 9a2ed6a2 ⊇ 125 + 127 + 128; web Blok 141: content byte for byte 128's), then Server 146 (sk-server-146
// 6e300d8a ⊇ 9a2ed6a2; web Blok 169: boards/kesimKayit unchanged), then Server 166 (sk-server-166 b8bba9fa ⊇ 6e300d8a;
// web Blok 176: boards `puan` became the i18next plural puan_one/puan_other), then Server 180 (sk-server-180 220571a1
// ⊇ b8bba9fa; web Blok 186: boards/kesimKayit unchanged, ⓘ terminal.feed), then Server origin/sk (02904ccb ⊇ 220571a1;
// web Blok 322: ⓘ KARAR 91 straight apostrophe EN + TR and two Server lines, boards/kesimKayit unchanged). The copies are compared
// with the mirror commit (4636f503 ⊂ MIRROR is checked); the Blok 104 pin stays the origin of the two groups.
const MIRROR = '36933f6d' // 36933f6d since Web #214 (Server main 36933f6d: #332 EN mode names · #430 KARAR 172 poz labels · #136 KARAR 169 last-trade lock · #423/#427 P03/P15 fee lines; ⊇ b58e35ad) · b58e35ad since Web #408 (Server #399 b58e35ad: Onay 231 closed-root words, KARAR 167 · terminal hata.sayi ⊇ 1639146b) · 1639146b since Web X395 (Server sk-x395-aktif-odul: Onay 294 2.b-2.e bar.h2o.nasil[2] ⊇ eec40cce origin/sk ⊇ fa02f030) · fa02f030 since Web Onay 287-289 (Server sk-onay-287-288-icerik: Onay 287 1-2 · 7a and Onay 289 3c ⊇ 94915533 origin/sk, Onay 286 2 ⊇ c5d9cf2f) · Server origin/sk (X223 p18Izleme pencere, no catalog change) since Web X224 (⊇ 98d4b2ef) · 98d4b2ef: Server origin/sk (X200 p18.siradaki, Onay 280) since Web X200 (⊇ cf94ee4a) · cf94ee4a: Server origin/sk (X132 P18 piyasaPayi) since Web X145 (⊇ a2c60f4d) · a2c60f4d: Server origin/sk (Onay 271) since Web X122 (⊇ 52710750) · 52710750: Server sk-x110 (Onay 266) since Web X110 (⊇ c75346ae) · Server origin/sk (X120) since Web X121 (⊇ 4eb7a436) · 4eb7a436: Server origin/sk (X93) since Web X99 (⊇ c0aa922c) · c0aa922c: Server origin/sk (X73-S) since Web X73-W (⊇ de3ae23c) · de3ae23c: Server origin/sk (Blok 506) since Web Blok 509 (⊇ fa9206fc) · fa9206fc: Server sk-server-zar-481 (Blok 481) since Web Blok 481 (⊇ fee80f77) · fee80f77: Server origin/sk (Blok 466) since Web Blok 471 (⊇ 5453afec) · 5453afec: Server origin/sk (Blok 426) since Web Blok 449-W (⊇ ebdff89a, Server sk-server-soz-436 since Web Blok 436-W, ⊇ 3db04970, Web Blok 391 ⊇ b0455aec, Web Blok 393 ⊇ a79230ba, Web Blok 386 ⊇ 16c91987, Web Blok 376 ⊇ 02904ccb; boards/kesimKayit unchanged)
const PRESENT = (() => {
  try {
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${SHA}^{commit}`])
    execFileSync('git', ['-C', SERVER, 'cat-file', '-e', `${MIRROR}^{commit}`])
    return true
  } catch {
    return false
  }
})()
const show = (path: string) => execFileSync('git', ['-C', SERVER, 'show', `${MIRROR}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 26 })
const serverGroup = (lang: string, g: string) => JSON.parse(show(`src/content/sk/i18n/${lang}/${g}.json`)) as Record<string, string>
const read = (rel: string) => readFileSync(join(ROOT, rel), 'utf8')
const LANGS = ['en', 'tr'] as const
const COPIES = ['boards', 'kesimKayit'] as const

afterAll(() => void i18n.changeLanguage('en'))

const srcFiles = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? srcFiles(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : [],
  )

// The web keys whose line is now the Server's (namespace:key). `boards:` here is the OLD web namespace.
const RETIRED: Record<string, string[]> = {
  leaderboards: [
    'group.ranked', 'group.fun', 'group.unrewarded',
    ...['tradeAvg', 'account', 'team', 'play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena', 'volume', 'winRate'].map((l) => `lane.${l}`),
    'period.daily', 'period.weekly', 'period.monthly', 'period.all',
    'points', 'rankedCount', 'recordsOpen',
    ...['play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena', 'ranked'].map((l) => `join.${l}`),
  ],
  account: ['cutoffs.title', 'cutoffs.keys', 'cutoffs.h2o', 'cutoffs.gold', 'cutoffs.goldValue', 'cutoffs.best', 'cutoffs.none'],
  fx: [
    'tradeAvg', 'account', 'team', 'play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena',
    'weeklyTradeAvg', 'weeklyAccount', 'monthlyTradeAvg', 'monthlyAccount',
  ].map((l) => `cutoff.lane.${l}`).concat('cutoff.rewardH2oGold'),
  growth: ['notify.reward.noneBody'],
  common: ['reward.h2oGold', 'reward.h2o', 'reward.gold'],
}

describe.skipIf(!PRESENT)(`N1 · boards and kesimKayit are Server Blok 104 copies (${SHA})`, () => {
  it('both groups are the Server files verbatim (every key, value and order), in EN and TR', () => {
    // info-tr-al writes the copy with its own indent (like iz and paket); the content is the Server's to the byte.
    for (const g of COPIES) {
      for (const lang of LANGS) {
        const web = JSON.parse(read(`src/i18n/${lang}/${g}.json`)) as Record<string, string>
        const server = serverGroup(lang, g)
        expect(Object.entries(web), `${lang}/${g}`).toEqual(Object.entries(server))
      }
    }
  })

  it('source.json names Server 36933f6d (⊇ b58e35ad ⊇ ⊇ 1639146b ⊇ fa02f030 ⊇ c5d9cf2f ⊇ 98d4b2ef ⊇ cf94ee4a ⊇ a2c60f4d ⊇ 52710750 ⊇ c75346ae ⊇ 4eb7a436 ⊇ c0aa922c ⊇ de3ae23c ⊇ fa9206fc ⊇ fee80f77 ⊇ 5453afec ⊇ ebdff89a ⊇ 1fc47b3d ⊇ 3db04970 ⊇ b0455aec ⊇ a79230ba ⊇ 16c91987 ⊇ 02904ccb ⊇ 220571a1 ⊇ b8bba9fa ⊇ 6e300d8a ⊇ 9a2ed6a2 ⊇ 8ec9b5c8 ⊇ da66ca27 ⊇ a527bcc7 ⊇ b59befa4 ⊇ 67f42daf ⊇ 4636f503) and info-tr-al --check against it is clean', () => {
    expect(JSON.parse(read('src/content/info/source.json')).server.commit.startsWith(MIRROR)).toBe(true)
    expect(() => execFileSync('git', ['-C', SERVER, 'merge-base', '--is-ancestor', SHA, MIRROR])).not.toThrow()
    const r = (() => {
      try {
        execFileSync(process.execPath, ['scripts/info-tr-al.ts', '--check'], { cwd: ROOT, env: { ...process.env, SK_SERVER_DIR: SERVER, SK_SERVER_REF: MIRROR }, encoding: 'utf8', stdio: 'pipe' })
        return 0
      } catch (e) {
        return (e as { status: number }).status
      }
    })()
    expect(r).toBe(0)
  }, 60_000)

  it('info-tr-al copies them (UI_COPIES) and the parity test checks them (SERVER_GROUPS)', () => {
    const uiCopies = /const UI_COPIES = \[([^\]]*)\]/.exec(read('scripts/info-tr-al.ts'))?.[1] ?? ''
    const groups = /const SERVER_GROUPS = \[([^\]]*)\]/.exec(read('tests/i18n-parite.test.ts'))?.[1] ?? ''
    for (const g of COPIES) {
      expect(uiCopies, 'UI_COPIES').toContain(`'${g}'`)
      expect(groups, 'SERVER_GROUPS').toContain(`'${g}'`)
    }
  })

  it('the web leaderboard lines are the `leaderboards` namespace (eyebrow LİDERLİK TABLOLARI, KARAR 59 n)', () => {
    expect(resources.en.leaderboards?.eyebrow).toBe('LEADERBOARDS')
    expect(resources.tr.leaderboards?.eyebrow).toBe('LİDERLİK TABLOLARI')
    expect(resources.en.leaderboards?.['hall.eyebrow']).toBe('HALL OF CHAMPIONS')
    // The web's own lines are not in the copy, and the copy holds nothing the web wrote.
    expect(resources.en.boards?.eyebrow).toBeUndefined()
    expect(Object.keys(resources.en.boards ?? {}).sort()).toEqual(Object.keys(serverGroup('en', 'boards')).sort())
  })

  it('Leaderboards and Hall read their own lines from `leaderboards`', () => {
    for (const f of ['src/screens/Leaderboards.tsx', 'src/screens/Hall.tsx']) {
      const src = read(f)
      expect(src, f).not.toMatch(/useTranslation\('boards'\)/)
      expect(src, f).toMatch(/useTranslation\('leaderboards'\)/)
    }
  })
})

describe('R1 · the retired web keys are gone and nothing asks for them', () => {
  it('no catalog keeps them, in either language, and tr-pending does not name them', () => {
    const pending = JSON.parse(read('src/i18n/tr-pending.json')) as Record<string, string[]>
    for (const [ns, keys] of Object.entries(RETIRED)) {
      for (const k of keys) {
        for (const lang of LANGS) expect(resources[lang][ns]?.[k], `${lang}/${ns}:${k}`).toBeUndefined()
        expect(pending[ns] ?? [], `pending ${ns}:${k}`).not.toContain(k)
      }
    }
    expect(Object.keys(pending)).not.toContain('boards')
  })

  it('no source file names a retired key', () => {
    const files = srcFiles('src')
    const hits: string[] = []
    const lit = [
      /fx:cutoff\.lane\./, /'cutoff\.lane\./, /`cutoff\.lane\./, /cutoffs\.(title|keys|h2o|gold|goldValue|best|none)'/,
      /notify\.reward\.noneBody/, /common:reward\./, /t\('points'/, /t\('rankedCount'/, /t\('recordsOpen'/,
      /`lane\.\$\{/, /`group\.\$\{/, /`period\.\$\{/, /'join\./,
    ]
    for (const f of files) {
      // The store's moved-key table names the old key on purpose: a notice saved before Blok 112 still reads (S1).
      const src = read(f).split('\n').filter((l) => !l.includes('MOVED_NOTICE_KEYS: Record')).join('\n')
      for (const re of lit) if (re.test(src)) hits.push(`${f}: ${re}`)
    }
    expect(hits).toEqual([])
  })
})

describe.skipIf(!PRESENT)('R2 · one role, one place: no web line repeats a Server boards/kesimKayit line', () => {
  it('the touched namespaces hold no line equal to a copy line', () => {
    const touched = ['leaderboards', 'account', 'fx', 'growth', 'common']
    const dup: string[] = []
    for (const lang of LANGS) {
      const server = new Map<string, string>()
      for (const g of COPIES) for (const [k, v] of Object.entries(serverGroup(lang, g))) server.set(v, `${g}:${k}`)
      for (const ns of touched) {
        for (const [k, v] of Object.entries(resources[lang][ns] ?? {})) {
          if (server.has(v) && v.length >= 6) dup.push(`${lang}/${ns}:${k} = ${server.get(v)} "${v}"`)
        }
      }
    }
    expect(dup).toEqual([])
  })
})

describe.skipIf(!PRESENT)('L1 · Leaderboards draws the Server lines', () => {
  const LANES = ['tradeAvg', 'account', 'team', 'play', 'arcade', 'manip', 'lfa', 'mergeFall', 'arena', 'volume', 'winRate'] as const
  const load = () => import('../src/screens/leaderboardLabels')

  it.each(LANGS)('%s: lane, group and period labels are the Server text', async (lang) => {
    const m = await load()
    const s = serverGroup(lang, 'boards')
    await i18n.changeLanguage(lang)
    for (const l of LANES) expect(m.laneLabel(l), l).toBe(s[`kulvar.${l}`])
    expect(m.groupLabel('ranked')).toBe(s['grup.ranked'])
    expect(m.groupLabel('fun')).toBe(s['grup.fun'])
    expect(m.groupLabel('unrewarded')).toBe(s['grup.odulsuz'])
    expect(m.periodLabel('daily')).toBe(s['donem.gunluk'])
    expect(m.periodLabel('weekly')).toBe(s['donem.haftalik'])
    expect(m.periodLabel('monthly')).toBe(s['donem.aylik'])
    expect(m.periodLabel('all')).toBe(s['donem.tumZamanlar'])
  })

  it.each(LANGS)('%s: join hints, points, ranked count and the records line', async (lang) => {
    const m = await load()
    const s = serverGroup(lang, 'boards')
    const k = serverGroup(lang, 'kesimKayit')
    await i18n.changeLanguage(lang)
    const join: Record<string, string> = { play: 'play', arcade: 'arcade', manip: 'manip', lfa: 'lfa', mergeFall: 'mergeFall', arena: 'arena', tradeAvg: 'ranked', account: 'ranked', team: 'ranked', volume: 'ranked', winRate: 'ranked' }
    for (const l of LANES) expect(m.joinHint(l), l).toBe(s[`katil.${join[l]}`])
    // Blok 176: puan is an i18next plural (Server 166 `cogul`); the many form, with the number in the player's language.
    expect(m.pointsText(1250)).toBe(s.puan_other!.replace('{{p1}}', lang === 'tr' ? '1.250' : '1,250'))
    expect(m.rankedCountText('12')).toBe(s.sirada!.replace('{{p1}}', '12'))
    expect(m.recordsOpenText()).toBe(k.kayitlarAcik)
  })

  it('the screen draws them through the helper (no own label map left)', () => {
    const src = read('src/screens/Leaderboards.tsx')
    for (const fn of ['laneLabel', 'groupLabel', 'periodLabel', 'joinHint', 'pointsText', 'rankedCountText', 'recordsOpenText']) expect(src, fn).toContain(`${fn}(`)
    expect(src).not.toMatch(/JOIN_HINT/)
  })
})

describe.skipIf(!PRESENT)('K1 · the cutoff record lines are kesimKayit / boards lines', () => {
  it('Profile cutoff block reads kesimKayit (title, the three totals, best finish, none)', () => {
    const src = read('src/screens/Profile.tsx')
    for (const k of ['baslik', 'keys', 'h2o', 'gold', 'goldDeger', 'h2oDeger', 'enIyi', 'yok']) expect(src, k).toContain(`kesimKayit:${k}'`)
    expect(src).toContain('cutoffLaneLabel(')
  })

  it.each(LANGS)('%s: every lane the cutoff record builds has its kesimKayit name; the ceremony draws it', async (lang) => {
    const { cutoffLaneLabel } = await import('../src/screens/leaderboardLabels')
    const k = serverGroup(lang, 'kesimKayit')
    const lanes = new Set([...read('src/store/cutoff.ts').matchAll(/lane(?:: |\()'([a-zA-Z]+)'/g)].map((m) => m[1]!))
    expect(lanes.size).toBe(13)
    await i18n.changeLanguage(lang)
    for (const id of lanes) expect(cutoffLaneLabel(id, 'fallback'), id).toBe(k[`kulvar.${id}`])
    expect(cutoffLaneLabel('notALane', 'Server label')).toBe('Server label')
    expect(read('src/components/fx/CutoffCinematic.tsx')).toContain('cutoffLaneLabel(')
  })

  it.each(LANGS)('%s: no reward is kesimKayit:odulYok; the reward parts are kesimKayit +H2O / +gold', async (lang) => {
    const { rewardSummary, rewardNotice } = await import('../src/store/noticeText')
    const { renderMsg } = await import('../src/i18n/msg')
    const k = serverGroup(lang, 'kesimKayit')
    await i18n.changeLanguage(lang)
    expect(rewardSummary({ totalKey: 0, h2o: 0, gold: 0 })).toBe(k.odulYok)
    expect(renderMsg(i18n.t, rewardNotice({ totalKey: 0, h2o: 0, gold: 0, summary: '' }).body)).toBe(k.odulYok)
    const line = rewardSummary({ totalKey: 0, h2o: 12.25, gold: 3 })
    const n = (v: number) => fmtAmount(v, lang, 2)
    expect(line).toBe(`${k.h2oArti!.replace('{{p1}}', n(12.25))} · ${k.goldArti!.replace('{{p1}}', n(3))}`)
  })

  it.each(LANGS)('%s: a board reward is boards:odul.h2oGold, its stacked lines kesimKayit H2O / gold', async (lang) => {
    const { boardRewardText, boardRewardLines } = await import('../src/screens/boardRewardText')
    const s = serverGroup(lang, 'boards')
    const k = serverGroup(lang, 'kesimKayit')
    await i18n.changeLanguage(lang)
    const n = (v: number) => fmtAmount(v, lang, 2)
    expect(boardRewardText({ key: 0, h2o: 4, gold: 9 })).toBe(s['odul.h2oGold']!.replace('{{p1}}', n(4)).replace('{{p2}}', n(9)))
    expect(boardRewardLines({ key: 0, h2o: 4, gold: 9 })).toEqual([k.h2oDeger!.replace('{{p1}}', n(4)), k.goldDeger!.replace('{{p1}}', n(9))])
  })
})

describe('S1 · a bell notice saved before this block still reads', () => {
  it('the store migrates the saved no-reward key to kesimKayit:odulYok', async () => {
    const { migrateNotices } = await import('../src/store/store')
    const saved = [
      { id: 'a', kind: 'reward', title: { key: 'growth:notify.reward.none' }, body: { key: 'growth:notify.reward.noneBody' }, at: 1, read: false },
      { id: 'b', kind: 'reward', title: 'plain', body: '+1.0000 KEYS', at: 2, read: true },
    ]
    const out = migrateNotices(saved)
    expect(out[0]!.body).toEqual({ key: 'kesimKayit:odulYok' })
    expect(out[0]!.title).toEqual({ key: 'growth:notify.reward.none' })
    expect(out[1]).toEqual(saved[1])
  })
})

describe.skipIf(!PRESENT)('C1 · a web namespace named like a Server group is a copy (no exception left)', () => {
  // Measured 10-08 (Blok 112): the web's own `arcade` (54 keys), `events` (27) and `terminal` (282) shared a name with
  // Server groups (47 · 23 · 129 keys) and were not copies. Blok 114 (w-ns-ayrim) moved them to `arcadeScreen`,
  // `eventsScreen`, `terminalScreen` and made the three Server copies; any collision is red here.
  const OPEN: string[] = []
  it('every web namespace that is a Server group name is in SERVER_GROUPS', () => {
    const serverGroups = execFileSync('git', ['-C', SERVER, 'ls-tree', '--name-only', `${SHA}:src/content/sk/i18n/en`], { encoding: 'utf8' })
      .split('\n').filter(Boolean).map((f) => f.replace(/\.json$/, ''))
    const listed = (/const SERVER_GROUPS = \[([^\]]*)\]/.exec(read('tests/i18n-parite.test.ts'))?.[1] ?? '').match(/'[^']+'/g)?.map((s) => s.slice(1, -1)) ?? []
    const clash = Object.keys(resources.en).filter((ns) => serverGroups.includes(ns) && !listed.includes(ns))
    expect(clash.sort()).toEqual(OPEN)
  })
})
