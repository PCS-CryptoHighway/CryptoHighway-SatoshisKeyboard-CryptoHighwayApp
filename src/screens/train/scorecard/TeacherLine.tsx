import { useEffect, useState } from 'react'
import { fmtMultiplier, fmtNumber, fmtPct, fmtPercent } from '@ch/sk-core/core/format'
import { i18n } from '../../../i18n'
import { readShape, type CumleSatiri } from '../../../api/train-sozlesme'
import type { Pattern } from '../../../api/train'
import { elapsed } from '../ledger/sunum'
import { lang, pnlOf, usdOf } from '../parts'

// TRAIN · the teacher's sentence (iOS SKOgretmenCumlesi + SKCumleBicimi + SKKarakterSatiri, KARAR 10 · KARAR 141).
// The scorecard's `cumle[]` rows are written with the lesson's `sonucCumleleri` template: the server picks the BRANCH
// and the NUMBER, the client only puts each `{{name}}` value in its type's form; a null value «—», no template → no
// line. A `train:` key (KARAR 140) is the catalog's, not the template's. The role is `.karakter`: the one look below.

type Value = CumleSatiri['degerler'][string]
const CATALOG = 'train:'
const t = (key: string, vars?: Record<string, unknown>) => i18n.t(key, { ns: 'train', lng: lang(), ...vars })
const known = (key: string) => i18n.exists(key, { ns: 'train', lng: lang() })
// A `train:` label key → its name in the app's language; not in the catalog → null (the raw key is never drawn).
const labelName = (key: string): string | null => (key.startsWith(CATALOG) && known(key.slice(CATALOG.length)) ? t(key.slice(CATALOG.length)) : null)

// The value's text by its type (Server sonuc.cumlesi.ts CUMLE_DEGER_TURLERI); an unknown type or a value that isn't a
// number «—» (no made-up form); `sinir` goes before the value as it is; `onEtiket` puts a name before both.
export function valueText(v: Value): string {
  const body = valueBody(v)
  if (body == null) return '—'
  if (v.onEtiket === undefined) return (v.sinir ?? '') + body
  const name = labelName(v.onEtiket)
  return name == null ? '—' : `${name} ${v.sinir ?? ''}${body}`
}
function valueBody(v: Value): string | null {
  const d = v.deger
  if (v.tur === 'metin' || v.tur === 'plan' || v.tur === 'etiket') {
    if (typeof d !== 'string') return null
    if (v.tur === 'metin') return d
    if (v.tur === 'plan') return d === 'now' ? t('ikiplan.simdi') : d === 'spread' ? t('ikiplan.parcali') : null
    return labelName(d)
  }
  if (typeof d !== 'number' || !Number.isFinite(d)) return null
  const h = Math.max(0, v.ondalik)
  const l = lang()
  switch (v.tur) {
    case 'para':
      return pnlOf(Math.round(d))
    case 'tutar':
      return usdOf(Math.round(d))
    case 'fiyat': {
      // the server's digits (P06 avg 2 · P04 touch 0), `$` first, the minus before it
      const s = fmtNumber(d, l, { min: h, max: h })
      return s.startsWith('-') ? `-$${s.slice(1)}` : `$${s}`
    }
    case 'yuzde':
      return fmtPercent(d, l, { min: h, max: h })
    case 'yuzdeIsaretli':
      return fmtPct(d, l, h)
    case 'carpan':
      return fmtMultiplier(d, l, { min: h, max: h })
    case 'sure':
      return elapsed(d / 1000) // Server p05Cumleleri delay: the pilot's `mmss`, floored
    case 'sayi':
    case 'kat':
    case 'r':
      return fmtNumber(d, l, { min: h, max: h })
    default:
      return null
  }
}

// The catalog line's values in token order ({{p1}} … {{pN}}); names that aren't p1…pN without a gap → no line.
const ordered = (row: CumleSatiri): Value[] | null => {
  const n = Object.keys(row.degerler).length
  const out = Array.from({ length: n }, (_, i) => row.degerler[`p${i + 1}`])
  return out.every((x): x is Value => x !== undefined) ? out : null
}
// Server index.json `cogul`: the catalog sentences whose p1 is a count (its raw number picks the plural form).
const PLURAL = new Set(['p12.cumle.izleniyor'])

/** One row's sentence; null when there is no template (no made-up sentence). */
export function sentenceText(row: CumleSatiri, templates: Readonly<Record<string, string>>): string | null {
  if (row.anahtar.startsWith(CATALOG)) {
    const key = row.anahtar.slice(CATALOG.length)
    const values = ordered(row)
    if (!values) return null
    const vars: Record<string, unknown> = Object.fromEntries(values.map((v, i) => [`p${i + 1}`, valueText(v)]))
    if (PLURAL.has(key)) {
      if (typeof values[0]?.deger !== 'number') return null
      vars.count = values[0].deger
      return known(`${key}_other`) ? t(key, vars) : null
    }
    return known(key) ? t(key, vars) : null
  }
  const template = templates[row.anahtar]
  if (template === undefined) return null
  return Object.entries(row.degerler).reduce((m, [name, v]) => m.split(`{{${name}}}`).join(valueText(v)), template)
}

/** The scorecard's sentence rows: `cumle[]` (P04 `ders.cumle[]`) + P02 `bitis[]`; P18 `{tur, ders}`: the round's sentence
 *  when there is one, else the lesson's. A row of the wrong shape drops. */
export function sentenceRows(scorecard: Record<string, unknown> | null, pattern: Pattern): CumleSatiri[] {
  if (!scorecard) return []
  const rows = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  const at = (o: unknown, k: string) => (o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>)[k] : undefined)
  const raw =
    pattern === 'akis'
      ? rows(at(scorecard.tur, 'cumle')).length
        ? rows(at(scorecard.tur, 'cumle'))
        : rows(at(scorecard.ders, 'cumle'))
      : [...rows(scorecard.cumle ?? at(scorecard.ders, 'cumle')), ...rows(scorecard.bitis)]
  return raw.flatMap((r) => {
    const row = readShape('CumleSatiri', r)
    return row ? [row] : []
  })
}

// The arrival (iOS SKKarakterGelisi): the SERVER picks the moment — the client shows `cumle[]` on its first full read.
// P02's campaign end is its own arrival, 2.4 s later (pilot P02-T022:23 `.sonra … 2.4s`); the others at once.
export const P02_DELAY_MS = 2400
export const arrivalOf = (pattern: Pattern, campaignId: string, open: boolean) =>
  pattern === 'sinyal-seferi' ? { id: `${campaignId}${open ? '·open' : '·ended'}`, delayMs: open ? 0 : P02_DELAY_MS } : { id: campaignId, delayMs: 0 }

// What the view does (iOS SKKarakterGelisi.karar): no sentence → hide · a new arrival → show (after its delay) · the
// arrival already shown → keep (a new text in the same arrival is no second reveal).
export type ArrivalDecision = { kind: 'hide' } | { kind: 'show'; delayMs: number } | { kind: 'keep' }
export const arrivalDecision = (seen: string | null, arrival: { id: string; delayMs: number }, full: boolean): ArrivalDecision =>
  !full ? { kind: 'hide' } : seen === arrival.id ? { kind: 'keep' } : { kind: 'show', delayMs: arrival.delayMs }

/** The sentence lines in the `.karakter` role; one reveal per arrival (the same arrival with a new text: no second one). */
export function TeacherLine({ lines, arrival }: { lines: string[]; arrival: { id: string; delayMs: number } }) {
  const [seen, setSeen] = useState<string | null>(null)
  const full = lines.length > 0
  const decision = arrivalDecision(seen, arrival, full)
  useEffect(() => {
    if (decision.kind !== 'show') return
    const id = setTimeout(() => setSeen(arrival.id), decision.delayMs)
    return () => clearTimeout(id)
  }, [decision.kind, arrival.id])
  if (!full) return null
  const shown = seen === arrival.id
  return (
    <div className={`flex flex-col gap-1.5 transition-opacity motion-reduce:transition-none ${shown ? 'opacity-100' : 'opacity-0'}`} data-train-teacher>
      {lines.map((m, i) => (
        <CharacterLine key={i}>{m}</CharacterLine>
      ))}
    </div>
  )
}

// The `.karakter` role (pilot _zemin.css:70-71): 2 px gold rule on the left · gold 6% ground · corners 0-6-6-0 ·
// inside 6/10 · body text; a line break in the text is kept (P01's waiting line is two lines). The same role, the same look: nowhere else is this ground laid by hand.
// `second`: the pilot's muted second line (iOS SKKarakterSatiri.ikinci, P03 «Counted so far: n»); none → one line, as before.
export function CharacterLine({ children, second }: { children: string; second?: string }) {
  return (
    <p className="whitespace-pre-line rounded-r-md border-l-2 border-gold bg-gold/6 px-2.5 py-1.5 text-xs text-fg">
      {children}
      {second != null && <span className="block text-amber-dim">{second}</span>}
    </p>
  )
}
