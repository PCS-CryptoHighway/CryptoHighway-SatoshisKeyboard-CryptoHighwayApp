// TR capitals (W-lang c): capitals follow the language a text is written in, not the page. On a Turkish page an
// English text keeps its I ("WAKE IT", "SHIFT", never "WAKE İT", "SHİFT"), and a Turkish text keeps its İ
// ("OYUN İÇİ", never "OYUN IÇI").
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { capsLang, textLang, upper } from '../src/i18n/caps'
import { resources } from '../src/i18n'

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []
  })
const SRC = files('src')

// A key whose Turkish entry is the English one (pending or kept in English on purpose), read from the catalogs.
const sameInBoth = Object.entries(resources.en).flatMap(([ns, cat]) =>
  Object.entries(cat).filter(([k, v]) => /i/.test(v) && (resources.tr[ns]?.[k] ?? v) === v).map(([, v]) => v),
)

describe('capitals by the text’s own language', () => {
  it('an English line on a Turkish page keeps its I', () => {
    expect(upper('Press any key to wake it', 'tr')).toBe('PRESS ANY KEY TO WAKE IT')
    expect(sameInBoth.length).toBeGreaterThan(0)
    for (const v of sameInBoth) {
      expect(textLang(v, 'tr')).toBe('en')
      expect(upper(v, 'tr')).not.toContain('İ')
      expect(capsLang(v, 'tr')).toBe('en')
    }
  })

  it('a Turkish line keeps its İ, an English page changes nothing', () => {
    expect(upper(resources.tr.eventsScreen!['category.demo.note']!, 'tr')).toBe('OYUN İÇİ OLAY, OYUN İÇİ SONUÇ')
    expect(upper('Uyandırmak için bir tuşa bas', 'tr')).toBe('UYANDIRMAK İÇİN BİR TUŞA BAS')
    expect(capsLang('Uyandırmak için bir tuşa bas', 'tr')).toBeUndefined()
    expect(capsLang('Press any key to wake it', 'en')).toBeUndefined()
    expect(upper('Press any key to wake it', 'en')).toBe('PRESS ANY KEY TO WAKE IT')
  })
})

describe('guard: every capitals site says the text’s language', () => {
  // Elements drawn in CSS `uppercase` whose text needs no `lang`: no lowercase i can reach them.
  const NO_I: Record<string, string> = {
    'src/components/kaynak-izi/TraceCode.tsx': 'an 8-character trace code, capitals and digits only',
  }

  it('a CSS `uppercase` element carries `lang=` (or sits under an element that sets it)', () => {
    const missing: string[] = []
    for (const f of SRC) {
      if (NO_I[f]) continue
      const src = readFileSync(f, 'utf8')
      for (const m of src.matchAll(/\buppercase\b/g)) {
        const open = src.lastIndexOf('<', m.index)
        const tag = src.slice(open, src.indexOf('\n', m.index + 200))
        const line = src.slice(0, m.index).split('\n').length
        const lineText = src.slice(src.lastIndexOf('\n', m.index), src.indexOf('\n', m.index))
        if (/className|const label/.test(lineText) && !/\slang=(\{|"en")/.test(tag) && !/\/\/ caps: /.test(lineText)) missing.push(`${f}:${line}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('the keyboard legends (CSS uppercase key names) are English', () => {
    expect(readFileSync('src/styles/keyboard.css', 'utf8')).toMatch(/\.kb \.legend \{[^}]*text-transform: uppercase/)
    expect(readFileSync('src/components/keyboard/KeyboardArt.tsx', 'utf8')).toMatch(/<svg[^>]*\slang="en"/)
  })

  it('no translated text goes through a language-blind or page-language upper case', () => {
    const bad: string[] = []
    for (const f of SRC) {
      if (f.startsWith('src/i18n/')) continue
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/\b(t|tGlobal|msg)\([^()]*\)\.toUpperCase\(\)|toLocaleUpperCase\((i18n\.language|currentLang\(\))\)/.test(l)) bad.push(`${f}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })
})
