import { AppBar } from '../components/layout/AppBar'
import data from '../content/lisanslar/lisanslar.json'
import { useTranslation } from '../i18n'

// X151-web: the open-source licenses page, next to Terms of Use and Privacy Policy (Profile › legal). The list is not
// kept by hand: tools/lisans/uret.mjs builds it from what `vite build` actually ships (the JS sourcemaps' node_modules
// packages, the manifest's node_modules assets such as the font files, and the CSS packages src imports), and the
// `acik_kaynak` guard (tests/w-x151-lisans.test.ts) turns red when it goes stale. The title and the one intro sentence
// are in the app's language (RN Onay 278 words); the license texts themselves stay English (legal text, not translated).

type Part = { metin: string } | { ortak: string }
type Component = { ad: string; surum: string; lisans: string; tur: string; parcalar: Part[] }
type Data = { bilesenler: Component[]; ortak: Record<string, string> }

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

const pre = 'whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-amber-dim'

export function Licenses() {
  const { t } = useTranslation('account')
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
                    <span className="text-[10px] tracking-[0.15em] text-amber-dim/70">{c.tur}</span>
                  </summary>
                  <div className="space-y-2 pb-3">
                    {c.parcalar.map((p, i) =>
                      'ortak' in p ? (
                        <p key={i} className="text-[11px]">
                          <SharedLink name={p.ortak} />
                        </p>
                      ) : (
                        <pre key={i} className={pre}>
                          {p.metin}
                        </pre>
                      ),
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </div>
        <div lang="en">
          {Object.entries(LICENSES.ortak).map(([name, text]) => (
            <section key={name} id={sharedId(name)} className="mt-6 scroll-mt-16 rounded-lg border border-line bg-panel p-3">
              <h2 className="mb-2 text-sm font-bold text-amber">{name}</h2>
              <pre className={pre}>{text}</pre>
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}
