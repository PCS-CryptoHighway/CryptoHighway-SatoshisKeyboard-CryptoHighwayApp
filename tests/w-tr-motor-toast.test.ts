// W-tr-motor-toast (2026-10-08, Blok 96): the game engine's own toasts (store/engine.ts) — the ones that fire on any
// screen — come from the catalog in both languages, and the close-reason words read the same in every TR line.
//   M1 engine.ts builds no English sentence: every toast title and body is a catalog message (store/engineText.ts),
//      formatted in the language it was made in and rendered where it is shown, like the duel result toast.
//   M2 EN keeps its words byte for byte (position closes, in-game market closes, Arena and focus liquidations, whale
//      alarm, royale and focus results).
//   M3 TR is Turkish: iOS words (likide edildi, zarar durdur, kâr al, izleyen stop, deneme bitti, BALİNA ALARMI ·
//      TEK SEFERDE), KARAR 58 (c) for TP/SL in every TR sentence and reason line, KARAR 59 (a) batarya, (n) liderlik
//      tablosu; a royale place is "5." in TR, never "5th".
//   M4 the account activity row for the Satoshi's Keyboard claim is Turkish (pending 0).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PENDING, resources, setLang, t } from '../src/i18n'
import { renderMsg, type Msg } from '../src/i18n/msg'

const SRC = resolve(import.meta.dirname, '../src')
const read = (p: string) => readFileSync(resolve(SRC, p), 'utf8')
const isPending = (ns: string, key: string) => (PENDING[ns] ?? []).includes(key)
const text = (m: Msg | undefined) => (m == null ? '' : renderMsg(t, m))
const engineText = () => import('../src/store/engineText')

// A word of English prose; product names (First Strike, battle royale, Royale, gold, LONG/SHORT, ELO) are not in it.
const ENGLISH = /\b(the|is|are|your|you|has|have|hit|closed|lost|burned|counts|leaderboard|after|costs|market|position|returned|any|more|back|nothing|gained|forced|book|whale|bought|sold|about|once|there|balance|gone|runs|end|ends|likely|next|won|out|of|over|grade|points|session|trial|ended|liquidated|margin|stop-loss|take-profit|trailing)\b/i

// ── M1 · engine.ts ────────────────────────────────────────────────────────────────────────────────────────────────

describe('M1 · the engine builds no English sentence', () => {
  it('no string or template literal in engine.ts carries English prose', () => {
    const hits: string[] = []
    read('store/engine.ts')
      .split('\n')
      .forEach((line, i) => {
        if (/^\s*(\/\/|\*|import )/.test(line)) return
        const code = line.replace(/\/\/.*$/, '')
        for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) {
          const s = m[2]!.replace(/\$\{[^}]*\}/g, '')
          if (/^[a-zA-Z]+:[\w.-]+/.test(s)) continue // a catalog key (ns:key), not text
          // text = a space next to a word ("${n} points" too); code ids ('risk', 'whale-buy', `close-${id}`) have none
          if (/\s/.test(s) && /[A-Za-z]{2,}/.test(s)) hits.push(`${i + 1}: ${s}`)
        }
      })
    expect(hits).toEqual([])
  })

  it('no number in engine.ts is formatted in a fixed language', () => {
    expect(read('store/engine.ts')).not.toMatch(/,\s*'en'\s*\)/)
  })

  it('the close titles are no longer a table of English words', () => {
    expect(read('store/engine.ts')).not.toMatch(/REASON_TITLE|MANIP_TITLE/)
  })
})

// ── M2 · EN byte for byte ─────────────────────────────────────────────────────────────────────────────────────────

describe('M2 · EN toasts keep their words', () => {
  it('position closes', async () => {
    const { closeToast } = await engineText()
    setLang('en')
    const titles = {
      liquidation: 'Liquidated',
      'stop-loss': 'Stop-loss hit',
      'take-profit': 'Take-profit hit',
      'trailing-stop': 'Trailing stop hit',
      manual: 'Position closed',
      'strike-timer': 'First Strike closed',
      'trial-ended': 'Trial ended, position closed',
    } as const
    for (const [reason, word] of Object.entries(titles)) {
      const toast = closeToast(reason as keyof typeof titles, 'BTC', 'long', -12.5)
      expect(text(toast.title), reason).toBe(`${word} · BTC LONG`)
    }
    expect(text(closeToast('liquidation', 'ETH', 'short', -40).body)).toBe('Margin lost, battery burned. The loss counts on the leaderboard.')
    expect(text(closeToast('take-profit', 'ETH', 'short', 1234.5).body)).toBe('+$1,234.50 after costs')
    expect(text(closeToast('stop-loss', 'ETH', 'short', -7.25).body)).toBe('-$7.25 after costs')
  })

  it('in-game market closes', async () => {
    const { manipCloseToast } = await engineText()
    setLang('en')
    expect(text(manipCloseToast('manual', 'PEPE2', 'long', 3).title)).toBe('Position closed · PEPE2 LONG')
    expect(text(manipCloseToast('liquidation', 'PEPE2', 'short', -3).title)).toBe('Liquidated · PEPE2 SHORT')
    expect(text(manipCloseToast('trial-ended', 'PEPE2', 'long', 0).title)).toBe('Trial ended, position closed · PEPE2 LONG')
    expect(text(manipCloseToast('no-market', 'PEPE2', 'long', 0).title)).toBe('No market, position returned · PEPE2 LONG')
    expect(text(manipCloseToast('no-market', 'PEPE2', 'long', 0).body)).toBe('This copy has no market any more. Your margin and gold are back; nothing gained or lost.')
    expect(text(manipCloseToast('liquidation', 'PEPE2', 'long', -3).body)).toBe('Margin lost. The forced close hit the in-game book.')
    expect(text(manipCloseToast('manual', 'PEPE2', 'long', 3.5).body)).toBe('+$3.50 in the in-game market')
  })

  it('Arena and focus liquidations, whale alarm, royale and focus results', async () => {
    const x = await engineText()
    setLang('en')
    expect([text(x.duelLiquidatedToast().title), text(x.duelLiquidatedToast().body)]).toEqual(['Duel: liquidated', 'Your duel balance is gone. The duel runs to the end.'])
    expect([text(x.royaleLiquidatedToast().title), text(x.royaleLiquidatedToast().body)]).toEqual(['Royale: liquidated', 'Your royale balance is gone; the next elimination will likely be you.'])
    expect([text(x.focusLiquidatedToast().title), text(x.focusLiquidatedToast().body)]).toEqual(['Focus session liquidated', 'The session balance is gone; the session ends.'])
    expect(text(x.whaleToast('PEPE2', 'whale-buy', 25_000).title)).toBe('Whale alarm · PEPE2')
    expect(text(x.whaleToast('PEPE2', 'whale-buy', 25_000).body)).toBe('A whale bought about $25,000.00 at once. You have a position there.')
    expect(text(x.whaleToast('PEPE2', 'whale-sell', 1_500).body)).toBe('A whale sold about $1,500.00 at once. You have a position there.')
    expect(text(x.royaleResultToast(1, 30).title)).toBe('You won the battle royale')
    expect(text(x.royaleResultToast(5, 8).title)).toBe('Out of the royale · 5th')
    expect(text(x.royaleResultToast(5, 8).body)).toBe('+8 gold')
    expect(text(x.focusOverToast('A', 42.1, 1234).title)).toBe('Focus session over · grade A')
    expect(text(x.focusOverToast('A', 42.1, 1234).body)).toBe('+$42.10 · 1,234 points')
  })
})

// ── M3 · TR ───────────────────────────────────────────────────────────────────────────────────────────────────────

describe('M3 · TR toasts are Turkish', () => {
  it('every toast reads Turkish, none of its keys pending, and keeps the market and side', async () => {
    const x = await engineText()
    setLang('tr')
    const reasons = ['liquidation', 'stop-loss', 'take-profit', 'trailing-stop', 'manual', 'strike-timer', 'trial-ended'] as const
    const toasts = [
      ...reasons.map((r) => x.closeToast(r, 'BTC', 'long', r === 'liquidation' ? -40 : 12.5)),
      ...(['manual', 'liquidation', 'trial-ended', 'no-market'] as const).map((r) => x.manipCloseToast(r, 'PEPE2', 'short', 3)),
      x.duelLiquidatedToast(),
      x.royaleLiquidatedToast(),
      x.focusLiquidatedToast(),
      x.whaleToast('PEPE2', 'whale-buy', 25_000),
      x.whaleToast('PEPE2', 'whale-sell', 25_000),
      x.royaleResultToast(1, 30),
      x.royaleResultToast(5, 8),
      x.focusOverToast('A', 42.1, 1234),
    ]
    for (const toast of toasts) {
      for (const m of [toast.title, toast.body]) {
        if (typeof m === 'object') expect(isPending(m.key.split(':')[0]!, m.key.split(':')[1]!), m.key).toBe(false)
        expect(text(m), text(m)).not.toMatch(ENGLISH)
      }
    }
    expect(text(x.closeToast('liquidation', 'BTC', 'long', -40).title)).toBe('Likide edildi · BTC LONG')
    expect(text(x.closeToast('stop-loss', 'BTC', 'long', -4).title)).toBe('Zarar durdur tetiklendi · BTC LONG')
    expect(text(x.closeToast('take-profit', 'BTC', 'long', 4).title)).toBe('Kâr al tetiklendi · BTC LONG')
    expect(text(x.closeToast('trailing-stop', 'BTC', 'long', 4).title)).toBe('İzleyen stop tetiklendi · BTC LONG')
    expect(text(x.closeToast('trial-ended', 'BTC', 'long', 4).title)).toBe('Deneme bitti, pozisyon kapatıldı · BTC LONG')
    expect(text(x.closeToast('liquidation', 'BTC', 'long', -40).body)).toMatch(/batarya/)
    expect(text(x.closeToast('liquidation', 'BTC', 'long', -40).body)).toMatch(/liderlik tablosu/)
    expect(text(x.closeToast('take-profit', 'BTC', 'long', 1234.5).body)).toBe('+$1.234,50 · maliyetler düşülmüş')
    expect(text(x.whaleToast('PEPE2', 'whale-buy', 25_000).title)).toBe('Balina alarmı · PEPE2')
    expect(text(x.whaleToast('PEPE2', 'whale-buy', 25_000).body)).toMatch(/^Bir balina tek seferde yaklaşık \$25\.000,00 aldı\./)
    expect(text(x.royaleResultToast(5, 8).title)).toBe("Royale'den çıktın · 5.")
    expect(text(x.focusOverToast('A', 42.1, 1234).body)).toBe('+$42,10 · 1.234 puan')
    setLang('en')
  })

  it('a toast made in EN and read in TR is Turkish (rendered where it is shown)', async () => {
    const x = await engineText()
    setLang('en')
    const toast = x.duelLiquidatedToast()
    setLang('tr')
    expect(text(toast.title)).toBe('Düello: likide edildi')
    setLang('en')
  })

  it('the close-reason line names TP/SL the KARAR 58 (c) way in TR (history, position, live orders)', () => {
    const tr = resources.tr
    // Blok 114: the record's close reasons are the Server's `terminal:sebep.*` lines (tests/w-ns-ayrim.test.ts L1).
    expect(tr.terminal!['sebep.sl']).toBe('zarar durdur')
    expect(tr.terminal!['sebep.tp']).toBe('kâr al')
    expect(tr.terminal!['sebep.trail']).toBe('izleyen stop')
    expect(tr.terminal!['poz.trail']).toBe('İzleyen stop') // Server #430 (KARAR 172): position quote labels start with a capital
    expect(tr.liveTerminal!['orders.sl']).toBe('Zarar durdur')
    expect(tr.liveTerminal!['orders.tp']).toBe('Kâr al')
    expect(tr.liveTerminal!['orders.trail']).toBe('İzleyen stop')
    const hits = Object.entries(tr).flatMap(([ns, c]) => Object.entries(c).filter(([, v]) => /stop-loss|take-profit|trailing stop/i.test(v)).map(([k]) => `${ns}:${k}`))
    expect(hits).toEqual([])
  })

  it('a royale place is "5." in TR on the royale screens too (local and server), never an English ordinal', async () => {
    const { ordinal } = await import('../src/i18n/ordinal')
    expect(ordinal(5, 'en')).toBe('5th')
    expect(ordinal(5, 'tr')).toBe('5.')
    expect(ordinal(1234, 'tr')).toBe('1.234.')
    for (const f of ['screens/ArenaRoyale.tsx', 'screens/arena/ServerArena.tsx', 'store/engine.ts', 'store/engineText.ts']) expect(read(f), f).not.toMatch(/fmtOrdinal/)
  })
})

// ── M4 · SK_LEGEND_CLAIM ──────────────────────────────────────────────────────────────────────────────────────────

describe('M4 · the Satoshi’s Keyboard claim row', () => {
  it('is Turkish, not pending; EN unchanged', () => {
    expect(isPending('account', 'activity.kind.SK_LEGEND_CLAIM')).toBe(false)
    expect(resources.tr.account!['activity.kind.SK_LEGEND_CLAIM']).toBe("Satoshi's Keyboard alındı")
    expect(resources.en.account!['activity.kind.SK_LEGEND_CLAIM']).toBe("Satoshi's Keyboard claim")
  })
})

// ── M5 · the AI watch toast (same role: it fires on any screen but the terminal) ───────────────────────────────────

describe('M5 · the AI watch toast', () => {
  it('comes from the catalog: EN byte for byte, TR Turkish, the percent in the toast’s language', () => {
    const src = read('store/agentRuntime.ts')
    expect(src).not.toMatch(/in 5 minutes|moved fast|fmtPct\(pct, 'en'\)/)
    expect(src).toMatch(/msg\('agent:toast\.watchMove'/)
    setLang('en')
    expect(t('agent:toast.watchMove', { market: 'SOL', pct: '+1.24%' })).toBe('SK·AI · SOL +1.24% in 5 minutes')
    expect(t('agent:toast.watchMoveBody')).toBe('A market your AI watches moved fast.')
    setLang('tr')
    expect(t('agent:toast.watchMove', { market: 'SOL', pct: '+%1,24' })).toBe('SK·AI · SOL 5 dakikada +%1,24')
    expect(t('agent:toast.watchMoveBody')).not.toMatch(ENGLISH)
    for (const key of ['toast.watchMove', 'toast.watchMoveBody']) expect(isPending('agent', key), key).toBe(false)
    setLang('en')
  })
})
