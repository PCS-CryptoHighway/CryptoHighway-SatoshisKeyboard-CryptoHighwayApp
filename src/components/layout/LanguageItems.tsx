import { DropdownMenu } from 'radix-ui'
import { LISTED_LANGS, type Lang, setLang, useTranslation } from '../../i18n'
import { capsLang } from '../../i18n/caps'

// The language picker lists only languages with no pending key (KARAR 23, gate in src/i18n/index.ts).
// With one listed language there is nothing to pick, so nothing is drawn.
export function LanguageItems() {
  const { t, i18n } = useTranslation()
  if (LISTED_LANGS.length < 2) return null
  return (
    <>
      <DropdownMenu.Separator className="my-1 h-px bg-line" />
      <DropdownMenu.Label lang={capsLang(t('common:language'))} className="px-2.5 py-1 text-[10px] uppercase tracking-[0.22em] text-amber-dim">
        {t('common:language')}
      </DropdownMenu.Label>
      <DropdownMenu.RadioGroup value={i18n.language} onValueChange={(lang) => setLang(lang as Lang)}>
        {LISTED_LANGS.map((lang) => (
          <DropdownMenu.RadioItem
            key={lang}
            value={lang}
            className="flex items-center justify-between rounded-sm px-2.5 py-1.5 text-[11px] tracking-[0.15em] text-amber-dim outline-none data-[highlighted]:bg-amber/10 data-[highlighted]:text-amber data-[state=checked]:text-amber"
          >
            {t(`common:language.${lang}`)}
            <DropdownMenu.ItemIndicator>●</DropdownMenu.ItemIndicator>
          </DropdownMenu.RadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </>
  )
}
