// #503 · two web parity debts from #214.
//   B  iOS X302 (727bfc7a, SKDefterMerdiveni.baglaniyor): the P07 column ladder says CONNECTING (the MARKETS badge's word
//      `sk.rozet.baglaniyor` = web terminalScreen `feed.connecting`, muted) until the round's FIRST preview answer; once
//      the answer gives no book, or the connect limit passes, or the request cannot go out → OFFLINE (`p07.cevrimdisiKisa`).
//   Y  iOS X381 (9d9b4ef5, Onay 292 Kalem 1): the sign AND the colour of a change / PnL / percent come from the PRINTED
//      text; a value that prints as zero is unsigned and neutral. Web gate `src/theme/yon.ts` (skMetinYonu · skGovdeYonu
//      · skYonRengi); pinned drawn on the Arena PnL bar and by source on the Terminal / market / portfolio surfaces.
// iOS is read with `git show` (SK_IOS_DIR, origin/sk by default); no checkout → red (not a pass).
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, describe, expect, it } from 'vitest'
import { setLang } from '../src/i18n'
import { fmtPct, fmtSignedUsd, fmtUsdShort } from '@ch/sk-core/core/format'
import { DepthLadder } from '../src/screens/train/patterns/DepthLadder'
import { PnlBar } from '../src/screens/arena/ArenaShared'
import { dirTone, printedDir, printedTone } from '../src/theme/yon'

const ROOT = resolve(import.meta.dirname, '..')
const IOS = resolve(process.env.SK_IOS_DIR ?? join(ROOT, '..', 'IOS'))
const REF = process.env.SK_IOS_503_REF ?? 'origin/sk'
const git = (path: string): string => {
  try {
    return execFileSync('git', ['-C', IOS, 'show', `${REF}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 })
  } catch {
    throw new Error(`iOS ${REF}:${path} cannot be read (${IOS}) — the pin cannot be measured`)
  }
}
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8')
afterAll(() => setLang('en'))

describe('B the P07 ladder: CONNECTING before the first answer, OFFLINE when the book is really gone (iOS X302)', () => {
  const ladder = (connecting: boolean, l: 'en' | 'tr', points: { x: number; y: number }[] | null = null) => {
    setLang(l)
    return renderToStaticMarkup(createElement(DepthLadder, { points, scale: null, connecting }))
  }
  it('iOS: SKDefterMerdiveni draws sk.rozet.baglaniyor (muted) when noktalar == nil && baglaniyor, else the OFFLINE word', () => {
    const parts = git('CryptoHighway/SK/Train/SKP07Parcalari.swift')
    expect(parts).toMatch(/if noktalar == nil && baglaniyor \{\s*Text\(verbatim: AppLocale\.t\("sk\.rozet\.baglaniyor"[^\n]*\)\)\s*\.rdlYazi\(\.rozet\)\.foregroundStyle\(Color\.rdlSoluk\)/)
    expect(parts).toMatch(/\} else if noktalar == nil \{\s*Text\(verbatim: AppLocale\.t\("sk\.train\.p07\.cevrimdisiKisa"/)
  })
  for (const l of ['en', 'tr'] as const) {
    it(`${l}: the web word = the iOS bytes (sk.rozet.baglaniyor = terminalScreen feed.connecting; p07.cevrimdisiKisa)`, () => {
      const strings = git(`CryptoHighway/Localization/${l}.lproj/Localizable.strings`)
      const ios = (k: string) => new RegExp(`^"${k.replace(/\./g, '\\.')}" = "((?:[^"\\\\]|\\\\.)*)";`, 'm').exec(strings)?.[1] ?? null
      expect((JSON.parse(read(`src/i18n/${l}/terminalScreen.json`)) as Record<string, string>)['feed.connecting']).toBe(ios('sk.rozet.baglaniyor'))
      expect((JSON.parse(read(`src/i18n/${l}/train.json`)) as Record<string, string>)['p07.cevrimdisiKisa']).toBe(ios('sk.train.p07.cevrimdisiKisa'))
    })
  }
  it('first state (no answer yet) → CONNECTING muted, never OFFLINE (EN + TR)', () => {
    const en = ladder(true, 'en')
    expect(en).toContain('data-p07-ladder="connecting"')
    expect(en).toMatch(/text-amber-faint" data-p07-ladder-state="connecting">CONNECTING</)
    expect(en).not.toContain('OFFLINE')
    const tr = ladder(true, 'tr')
    expect(tr).toContain('>BAĞLANIYOR<')
    expect(tr).not.toContain('ÇEVRİMDIŞI')
  })
  it('the connection really drops (answer without book · limit passed · request cannot go) → OFFLINE (EN + TR)', () => {
    const en = ladder(false, 'en')
    expect(en).toContain('data-p07-ladder="none"')
    expect(en).toMatch(/text-gold" data-p07-ladder-state="offline">OFFLINE</)
    expect(en).not.toContain('CONNECTING')
    expect(ladder(false, 'tr')).toContain('>ÇEVRİMDIŞI<')
  })
  it('a book is drawn → neither word, whatever the flag', () => {
    const h = ladder(true, 'en', [{ x: 0, y: 1 }, { x: 1, y: 0 }])
    expect(h).toContain('data-p07-ladder="book"')
    expect(h).not.toMatch(/CONNECTING|OFFLINE/)
  })
  it('wiring: the round passes its X302 `connecting` to every column and the column to its ladder', () => {
    const src = read('src/screens/train/patterns/Liquidity.tsx')
    expect(src).toContain('const connecting = guessStage && preview == null && book == null')
    expect(src).toMatch(/<GuessColumn [^\n]*connecting=\{connecting\} \/>/)
    expect(src).toMatch(/<DepthLadder [^\n]*connecting=\{connecting\} \/>/)
  })
})

describe('Y the printed-direction colour (iOS X381 · X364)', () => {
  const ui = git('CryptoHighway/SK/Bilesen/SKPiyasaParcalari.swift')
  it('iOS: skYonRengi +1 / −1 / 0 · skGovdeYonu (no 1–9 → 0, «-» → −1) · skMetinYonu', () => {
    expect(ui).toMatch(/func skYonRengi\(_ yon: Int, kar: Color = \.rdlVeri, zarar: Color = \.rdlZarar, notr: Color = \.rdlSoluk\) -> Color \{\s*yon > 0 \? kar : \(yon < 0 \? zarar : notr\)/)
    expect(ui).toMatch(/func skGovdeYonu\(_ metin: String\) -> Int \{\s*guard metin\.contains\(where: \{ \("1"\.\.\."9"\)\.contains\(\$0\) \}\) else \{ return 0 \}\s*return metin\.hasPrefix\("-"\) \? -1 : 1/)
  })
  const V: [string, -1 | 0 | 1][] = [
    ['+0.30%', 1], ['-1.20%', -1], ['0.00%', 0], ['+%0,30', 1], ['-%1,20', -1], ['%0,00', 0],
    ['+$0.75', 1], ['-$0.75', -1], ['+$0.00', 0], ['$0.50', 1], ['-$1.2K', -1], ['$0', 0], ['—', 0],
  ]
  for (const [text, d] of V) it(`printedDir(${text}) = ${d}`, () => expect(printedDir(text)).toBe(d))
  it('tones: gain text-data (rdlVeri) · loss text-ember (rdlZarar) · zero text-amber-dim (rdlSoluk)', () => {
    expect([dirTone(1), dirTone(-1), dirTone(0)]).toEqual(['text-data', 'text-ember', 'text-amber-dim'])
  })
  it('a value that rounds to zero is neutral, whatever its raw sign (EN + TR, $ and %)', () => {
    for (const l of ['en', 'tr'] as const) {
      for (const x of [0, -0, 0.004, -0.004]) {
        expect(printedTone(fmtPct(x, l))).toBe('text-amber-dim')
        expect(printedTone(fmtSignedUsd(x, l))).toBe('text-amber-dim')
      }
      expect(printedTone(fmtUsdShort(-0.4, l))).toBe('text-ember') // short amount floors toward −∞: «-$1» prints a loss
      expect(printedTone(fmtUsdShort(0.4, l))).toBe('text-amber-dim') // «$0»
    }
  })
  it('drawn (Arena PnL bar, outside Train): −0.004 % → «0.00%» neutral, not red; +1.2 → gain; −1.2 → loss', () => {
    setLang('en')
    const bar = (pct: number) => renderToStaticMarkup(createElement(PnlBar, { label: 'A', pct, scale: 5, you: false, leading: false }))
    expect(bar(-0.004)).toMatch(/<b class="shrink-0 tabular-nums text-amber-dim">0\.00%<\/b>/)
    expect(bar(1.2)).toMatch(/<b class="shrink-0 tabular-nums text-data">\+1\.20%<\/b>/)
    expect(bar(-1.2)).toMatch(/<b class="shrink-0 tabular-nums text-ember">-1\.20%<\/b>/)
  })
  // Outside Train: every surface that prints a change / PnL / percent reads its colour from that printed text.
  const SURFACES = [
    'src/screens/terminal/TradeHistory.tsx', 'src/screens/terminal/PositionPanel.tsx', 'src/screens/terminal/CraftPanel.tsx', 'src/screens/terminal/BoardPanel.tsx',
    'src/screens/Profile.tsx', 'src/screens/Leaderboards.tsx', 'src/screens/Manipulation.tsx', 'src/screens/Launch.tsx', 'src/screens/Events.tsx', 'src/screens/Arcade.tsx',
    'src/screens/ArenaRoyale.tsx', 'src/screens/ArenaDuel.tsx', 'src/screens/arena/ArenaShared.tsx', 'src/screens/arena/ServerArena.tsx',
    'src/screens/lfa/FocusSession.tsx', 'src/screens/lfa/ServerLfk.tsx', 'src/screens/onboarding/LeaderboardSlide.tsx',
  ]
  for (const f of SURFACES) {
    it(`${f}: no colour from the raw sign of a printed value; the gate is used`, () => {
      const src = read(f)
      expect(src).toMatch(/printedTone\(/)
      // A raw-sign ternary straight into the gain / loss pair (e.g. `x >= 0 ? 'text-data' : 'text-ember'`) is gone.
      // Reasoned exception: the Elo delta (an integer score, printed exactly — not a percent nor a $ amount; iOS X381 left
      // Elo out) keeps its own line in ServerArena.
      const kept = src.replace(/\(d\.result\?\.eloDelta \?\? 0\) >= 0 \? 'text-data' : 'text-ember'/g, '')
      expect(kept.match(/[\w.)?\]]+ ?(?:>=|<=|<|>) ?0 \? 'text-(?:data|ember)' : 'text-(?:data|ember)'/g) ?? []).toEqual([])
    })
  }
  it('Terminal trade history: the amount and the percent each from their own printed text (iOS CoinValue)', () => {
    const src = read('src/screens/terminal/TradeHistory.tsx')
    expect(src).toContain("${printedTone(fmtSignedUsd(trade.pnlNet, currentLang()))}")
    expect(src).toContain("<div className={`text-[10px] ${printedTone(fmtPct(trade.pnlPct, currentLang()))}`}>{fmtPct(trade.pnlPct, currentLang())}</div>")
  })
})
