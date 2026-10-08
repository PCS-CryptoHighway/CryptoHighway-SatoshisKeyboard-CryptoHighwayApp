// W-tr-yatirilan (2026-10-08, Blok 92): the stake word, the stake activity rows, the notification bell and two
// glossary words, the same on every web surface the player reads.
//   Y1 KARAR 59 (k): the $1,000 put into a focus session, a duel or a royale is the stake — EN "stake", TR
//      "yatırılan (tutar)", never "bankroll"/"bankrol"/"sermaye" (equity "öz sermaye" is another role). iOS round 16
//      (eee94bd6) words the void/refund lines this way; no drawn string literal says "bankroll" either.
//   Y2 the three stake rows of the account activity list (Arena, event market, focus session) are Turkish, none
//      pending, each says "yatırılan"; EN says "stake".
//   Y3 the notification bell draws no English in TR: kind label (iOS "LİKİDASYON"), header, empty line, aria label and
//      the three notices (liquidation close, rewards landed, out of the top 100) come from the catalog and are
//      rendered where they are shown; EN keeps its words byte for byte.
//   Y4 glossary (DERSLER KARAR 77): a keycap the player presses is "tuş"; a cosmetic keycap set is "tuş kapağı";
//      the trade tape is "şerit" on every surface (the terminal's "reading the tape" line included), never "bant".
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COSMETICS, STREAK_COSMETICS } from '@ch/sk-core/rules/cosmetics'
import { resources, setLang, t } from '../src/i18n'
import { renderMsg } from '../src/i18n/msg'
import { droppedNotice, liquidationNotice, noticeKindLabel, rewardNotice } from '../src/store/noticeText'

const ROOT = resolve(import.meta.dirname, '..')
const SRC = resolve(ROOT, 'src')
const PENDING = JSON.parse(readFileSync(resolve(SRC, 'i18n/tr-pending.json'), 'utf8')) as Record<string, string[]>
const isPending = (ns: string, key: string) => (PENDING[ns] ?? []).includes(key)

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(name)) out.push(p)
  }
  return out
}

// ── Y1 · stake ────────────────────────────────────────────────────────────────────────────────────────────────────

describe('Y1 · the stake is "stake" / "yatırılan" (KARAR 59 k)', () => {
  it('no EN catalog line says bankroll', () => {
    const hits = Object.entries(resources.en).flatMap(([ns, c]) => Object.entries(c).filter(([, v]) => /bank\s?roll/i.test(v)).map(([k]) => `${ns}:${k}`))
    expect(hits).toEqual([])
  })

  it('no TR catalog line says bankrol or sermaye (öz sermaye is equity, another role)', () => {
    const hits = Object.entries(resources.tr).flatMap(([ns, c]) =>
      Object.entries(c)
        .filter(([, v]) => /bankrol/i.test(v) || /sermaye/i.test(v.replace(/öz sermaye/gi, '')))
        .map(([k]) => `${ns}:${k}`),
    )
    expect(hits).toEqual([])
  })

  it('the void and refund lines say stake in EN and yatırılan tutar in TR (iOS round 16 words)', () => {
    for (const key of ['code.NO_FUNDS', 'focus.serverNote', 'focus.resultVoid', 'duel.server.void', 'royale.server.cancelled']) {
      expect(resources.en.m4![key], key).toMatch(/\bstake\b/i)
      expect(resources.tr.m4![key], key).toMatch(/yatırılan/i)
    }
  })

  it('no drawn string literal in src says bankroll (field names like bankrollUsd are not text)', () => {
    const hits: string[] = []
    for (const file of walk(SRC)) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/^\s*(\/\/|\*)/.test(line)) return
          const code = line.replace(/\/\/.*$/, '')
          for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) if (/\bbank\s?roll\b/i.test(m[2]!)) hits.push(`${file.slice(SRC.length + 1)}:${i + 1}`)
        })
    }
    expect(hits).toEqual([])
  })
})

// ── Y2 · activity rows ────────────────────────────────────────────────────────────────────────────────────────────

describe('Y2 · the stake rows of the activity list', () => {
  const KINDS = ['activity.kind.SK_ARENA_STAKE', 'activity.kind.SK_EVENT_BUY', 'activity.kind.SK_FOCUS_STAKE']
  it('TR has each, none pending, each says yatırılan; EN says stake', () => {
    for (const key of KINDS) {
      expect(isPending('account', key), key).toBe(false)
      expect(resources.tr.account![key], key).toMatch(/yatırılan/)
      expect(resources.en.account![key], key).toMatch(/\bstake\b/)
    }
  })
})

// ── Y3 · notification bell ────────────────────────────────────────────────────────────────────────────────────────

const ENGLISH = /\b(the|is|close|price|liquidation|rewards?|landed|wallet|cutoff|this time|out of|top|slipped|average|account|rank|no)\b/i

describe('Y3 · the notification bell', () => {
  it('kind labels come from the catalog: EN as before, TR in Turkish (iOS LİKİDASYON)', () => {
    setLang('en')
    expect(['liquidation', 'reward', 'dropped'].map((k) => noticeKindLabel(k as never))).toEqual(['LIQUIDATION', 'REWARD', 'RANK'])
    setLang('tr')
    expect(['liquidation', 'reward', 'dropped'].map((k) => noticeKindLabel(k as never))).toEqual(['LİKİDASYON', 'ÖDÜL', 'SIRALAMA'])
  })

  it('the bell component draws no English literal (header, empty line, aria label, kinds)', () => {
    const src = readFileSync(resolve(SRC, 'components/layout/NoticeBell.tsx'), 'utf8')
    expect(src).not.toMatch(/'LIQUIDATION'|'REWARD'|'RANK'|NOTIFICATIONS ·|Nothing yet|`Notifications,/)
    for (const key of ['notify.bell.aria', 'notify.bell.title', 'notify.bell.empty']) {
      expect(isPending('growth', key), key).toBe(false)
      expect(resources.tr.growth![key], key).toBeTruthy()
      expect(resources.tr.growth![key], key).not.toBe(resources.en.growth![key])
    }
    expect(src).toMatch(/renderMsg\(t, n\.title\)/)
    expect(src).toMatch(/renderMsg\(t, n\.body\)/)
  })

  it('EN notices keep their words byte for byte', () => {
    setLang('en')
    const liq = liquidationNotice('BTC', 'long', 61234.5, 59000)
    expect(renderMsg(t, liq.title)).toBe('Liquidation is close · BTC LONG')
    expect(renderMsg(t, liq.body)).toBe('Price $61,234.50, liquidation at $59,000.00.')
    const drop = droppedNotice('tradeAvg', 98, 104)
    expect(renderMsg(t, drop.title)).toBe('Out of the top 100 · trade PnL average')
    expect(renderMsg(t, drop.body)).toBe('You slipped from #98 to #104.')
    expect(renderMsg(t, rewardNotice({ totalKey: 0, h2o: 0, gold: 0, summary: 'No rank in a paid top 100 this time.' }).title)).toBe('Cutoff: no reward this time')
    expect(renderMsg(t, rewardNotice({ totalKey: 0, h2o: 0, gold: 0, summary: 'No rank in a paid top 100 this time.' }).body)).toBe('No rank in a paid top 100 this time.')
    expect(renderMsg(t, rewardNotice({ totalKey: 0, h2o: 12.5, gold: 3, summary: '+12.50 H2O · +3.00 gold' }).title)).toBe('Rewards landed in your wallet')
  })

  it('TR notices are Turkish, rendered where they are shown', () => {
    const liq = liquidationNotice('BTC', 'long', 61234.5, 59000)
    const drop = droppedNotice('account', 98, 104)
    const none = rewardNotice({ totalKey: 0, h2o: 0, gold: 0, summary: 'No rank in a paid top 100 this time.' })
    const paid = rewardNotice({ totalKey: 0, h2o: 12.5, gold: 3, summary: '+12.50 H2O · +3.00 gold' })
    setLang('tr')
    const lines = [liq.title, liq.body, drop.title, drop.body, none.title, none.body, paid.title].map((m) => renderMsg(t, m))
    expect(lines[0]).toBe('Likidasyon yakın · BTC LONG')
    expect(lines[2]).toBe("İlk 100'ün dışında · hesap %")
    for (const line of lines) expect(line, line).not.toMatch(ENGLISH)
    setLang('en')
    expect(renderMsg(t, liq.title)).toBe('Liquidation is close · BTC LONG')
  })

  it('the engine and the store push catalog notices, not built English text', () => {
    const engine = readFileSync(resolve(SRC, 'store/engine.ts'), 'utf8')
    expect(engine).not.toMatch(/`Liquidation is close|`Out of the top 100|You slipped from/)
    expect(engine).toMatch(/liquidationNotice\(/)
    expect(engine).toMatch(/droppedNotice\(/)
    const store = readFileSync(resolve(SRC, 'store/store.ts'), 'utf8')
    expect(store).not.toMatch(/'Rewards landed in your wallet'|'Cutoff: no reward this time'/)
    expect(store).toMatch(/rewardNotice\(/)
  })

  it('the bell’s ⓘ live line renders the latest notice in the page language', () => {
    const growth = readFileSync(resolve(SRC, 'content/info/live/growth.ts'), 'utf8')
    expect(growth).toMatch(/title: renderMsg\(/)
  })
})

// ── Y4 · glossary ─────────────────────────────────────────────────────────────────────────────────────────────────

describe('Y4 · tuş, tuş kapağı, şerit (KARAR 77)', () => {
  const COSMETIC_KEYS = new Set([...COSMETICS, ...STREAK_COSMETICS].map((c) => `cosmetic.blurb.${c.id}`))
  const pairs = Object.entries(resources.en).flatMap(([ns, c]) => Object.entries(c).map(([k, en]) => ({ ns, k, en, tr: resources.tr[ns]?.[k] })))
  // Open exception (Blok 107): `paket` is the Server's group copied byte for byte (i18n-parite); the Cosmetic Pack line
  // names cosmetic keycaps (the second test's role, "tuş kapağı") but Server 101 (75524aee) writes them "Klavye
  // görünümleri". The fix is the Server's text (then iOS and web mirror it). Closes itself: the check below turns red
  // the day the Server copy says "tuş kapa…", and this line goes.
  const SERVER_COPY_OPEN = 'paket:blurb.cosmetic'
  it('open exception: the Server pack line still words cosmetic keycaps without "tuş kapağı"', () => {
    expect(resources.tr.paket?.['blurb.cosmetic'], SERVER_COPY_OPEN).not.toMatch(/tuş kapa/i)
  })

  it('a keycap the player presses is "tuş" in TR, never "kapak"', () => {
    const piece = pairs.filter((p) => /keycap/i.test(p.en) && !/Keycap Sigil/.test(p.en) && !COSMETIC_KEYS.has(p.k) && p.k !== 'cosmetic.kind.keycaps' && `${p.ns}:${p.k}` !== SERVER_COPY_OPEN)
    expect(piece.length).toBeGreaterThan(20)
    for (const p of piece) {
      expect(p.tr, `${p.ns}:${p.k}`).toMatch(/tuş/i)
      expect(p.tr, `${p.ns}:${p.k}`).not.toMatch(/kapa[kğ]/i)
    }
  })

  it('a cosmetic keycap is "tuş kapağı": every cosmetic line that names the key says kapak with it', () => {
    for (const k of COSMETIC_KEYS) {
      const tr = resources.tr.common![k]!
      for (const m of tr.matchAll(/tuş(?!\s+vuruş)\S*/gi)) expect(tr.slice(m.index!), `${k}: ${tr}`).toMatch(/^tuş\s+kapa[kğ]/i)
    }
    const caps = [...COSMETICS, ...STREAK_COSMETICS].filter((c) => c.kind === 'keycaps' && /keycap|\bcaps?\b/i.test(c.blurb))
    for (const c of caps) expect(resources.tr.common![`cosmetic.blurb.${c.id}`], c.id).toMatch(/kapa[kğ]/i)
  })

  it('the tape is "şerit" on every surface, the terminal line included; "bant" never stands for it', () => {
    const tape = pairs.filter((p) => /\btape\b/i.test(p.en))
    expect(tape.map((p) => `${p.ns}:${p.k}`)).toContain('terminalScreen:ai.typing')
    for (const p of tape) {
      expect(isPending(p.ns, p.k), `${p.ns}:${p.k}`).toBe(false)
      const tr = p.tr!.toLocaleLowerCase('tr') // ŞERİT has a dotted İ
      expect(tr, `${p.ns}:${p.k}`).toMatch(/şeri[td]/) // şerit, şeridi
      expect(tr, `${p.ns}:${p.k}`).not.toMatch(/\bbant/)
    }
    expect(resources.tr.terminalScreen!['ai.typing']).toBe('› şerit okunuyor…')
  })
})
