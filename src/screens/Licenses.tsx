import { AppBar } from '../components/layout/AppBar'
import data from '../content/lisanslar/lisanslar.json'
import { useTranslation } from '../i18n'

// X151-web: the open-source licenses page, next to Terms of Use and Privacy Policy (Profile › legal). The list is not
// kept by hand: tools/lisans/uret.mjs builds it from what `vite build` actually ships (the JS sourcemaps' node_modules
// packages, the manifest's node_modules assets such as the font files, and the CSS packages src imports), and the
// `acik_kaynak` guard (tests/w-x151-lisans.test.ts) turns red when it goes stale. The title and the one intro sentence
// are in the app's language (RN Onay 278 words); the license texts themselves stay English (legal text, not translated).

// X177: the generator turns each text into blocks so nothing keeps the source's fixed 72–80 column line breaks on a
// phone — a paragraph flows (`p`), a numbered/bulleted clause flows with a hanging indent beside its marker (`m`), a
// table, a centred heading or an address stays as written (`v`, its common indent removed), a rule line (`c`) is
// clipped. Indents are spaces.

// X197 (Onay 279): the origin label beside each name. The data keeps the generator's bytes (`npm` · `css` · `font`);
// a label with a word in the app's language is shown in it and carries that `lang` (the list around it is `lang="en"`).
// `npm` and `css` are the tools' own names and stay as written (KARAR 121 a·d); a label not in KIND_KEYS (a new kind)
// stays as written too, and the X197 test turns red until it is named here. EN shows the data byte for byte.
// X201: drawn in capitals, as iOS and RN (`.t{text-transform:uppercase}`); the bytes stay, the capitals follow the element's
// language: the list's lang="en" (npm -> NPM) or the translated word's own lang (Turkish keeps its dotted capital I, KARAR 110 e).
// X215: the label looks as iOS / RN `.t` (12 px, the version line's colour, .04em; `lisanslar.html` `.s,.t{…}`), not the
// web's small-caps role (10 px, .15em, 70 % dim).
// X197b: a translated label never splits (`whitespace-nowrap`: RN measured its two-word TR notice label split at a line
// end; the TR font label is two words too), so it drops below the name whole.
export const KIND_KEYS = ['font'] as const
const isKindKey = (tur: string): tur is (typeof KIND_KEYS)[number] => (KIND_KEYS as readonly string[]).includes(tur)
type Block = { t: 'p'; g: number; i: number; x: string } | { t: 'm'; g: number; m: string; x: string } | { t: 'v'; x: string; c?: boolean }
type Part = { bloklar: Block[] } | { ortak: string }
type Component = { ad: string; surum: string; lisans: string; tur: string; parcalar: Part[] }
type Data = { bilesenler: Component[]; ortak: Record<string, Block[]> }

const LICENSES = data as Data

export const sharedId = (name: string) => `lisans-${name}`

function SharedLink({ name }: { name: string }) {
  return (
    <a
      href={`#${sharedId(name)}`}
      className="text-amber underline decoration-amber-dim underline-offset-2"
      onClick={(e) => {
        e.preventDefault()
        document.getElementById(sharedId(name))?.scrollIntoView({ block: 'start' })
      }}
    >
      {name}
    </a>
  )
}

const text = 'font-mono text-[11px] leading-relaxed text-amber-dim'
// As written: never re-wrapped (a wrapped table or comment block is the comb this page had); it scrolls sideways
// inside itself when wider than the phone, the page never does.
const pre = `overflow-x-auto whitespace-pre ${text}`
// Half a character per source space keeps the nesting visible without eating a phone's width.
const indent = (spaces: number) => (spaces ? `${spaces / 2}ch` : undefined)

function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-2">
      {blocks.map((b, i) =>
        b.t === 'v' ? (
          <pre key={i} className={b.c ? `overflow-hidden whitespace-pre ${text}` : pre}>
            {b.x}
          </pre>
        ) : b.t === 'm' ? (
          <div key={i} className={`flex break-words ${text}`} style={{ marginLeft: indent(b.g) }}>
            <span className="min-w-[2.5ch] flex-none pr-[1ch]">{b.m}</span>
            <span className="min-w-0">{b.x}</span>
          </div>
        ) : (
          <p key={i} className={`break-words ${text}`} style={{ marginLeft: indent(b.g), textIndent: b.i ? `${b.i / 2}ch` : undefined }}>
            {b.x}
          </p>
        ),
      )}
    </div>
  )
}

export function Licenses() {
  const { t, i18n } = useTranslation('account')
  const kind = (tur: string): { label: string; lang?: string } => {
    if (!isKindKey(tur)) return { label: tur }
    const label = t(`legal.licensesKind.${tur}`)
    return label === tur ? { label } : { label, lang: i18n.language }
  }
  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4" data-testid="licenses">
        <header className="mb-4">
          <h1 className="font-forge text-3xl font-bold text-amber sm:text-4xl">{t('legal.licenses')}</h1>
          <p className="mt-1 max-w-[64ch] text-sm text-amber/85">{t('legal.licensesIntro')}</p>
        </header>
        <div lang="en" className="rounded-lg border border-line bg-panel px-3 text-xs">
          <ul className="divide-y divide-line">
            {LICENSES.bilesenler.map((c) => (
              <li key={`${c.ad}@${c.surum}`}>
                <details>
                  <summary className="pressable flex min-h-11 cursor-pointer list-none flex-wrap items-baseline gap-x-2 py-2 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 break-all font-bold text-amber">{c.ad}</span>
                    <span className="text-amber-dim tabular-nums">{c.surum}</span>
                    <span className="text-amber-dim">{c.lisans}</span>
                    <span className={`uppercase text-[12px] tracking-[0.04em] text-amber-dim${kind(c.tur).lang ? ' whitespace-nowrap' : ''}`} lang={kind(c.tur).lang}>
                      {kind(c.tur).label}
                    </span>
                  </summary>
                  <div className="space-y-2 pb-3">
                    {c.parcalar.map((p, i) =>
                      'ortak' in p ? (
                        <p key={i} className="text-[11px]">
                          <SharedLink name={p.ortak} />
                        </p>
                      ) : (
                        <Blocks key={i} blocks={p.bloklar} />
                      ),
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
        <div lang="en">
          {Object.entries(LICENSES.ortak).map(([name, blocks]) => (
            <section key={name} id={sharedId(name)} className="mt-6 scroll-mt-16 rounded-lg border border-line bg-panel p-3">
              <h2 className="mb-2 text-sm font-bold text-amber">{name}</h2>
              <Blocks blocks={blocks} />
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
