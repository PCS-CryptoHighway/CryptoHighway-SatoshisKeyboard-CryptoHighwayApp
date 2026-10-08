// A cosmetic's kind word and line in the page language (Inventory, Packs). sk-core keeps the catalog (ids, names,
// rarities; names are game names, English in every language); its English `KIND_LABEL` and `blurb` are not drawn:
// the words come from the `common` catalog (tests/w-odul-kalan.test.ts I1-I3). An id this build does not know has
// no line; the server's name still shows.
import { COSMETIC_BY_ID, type CosmeticKind } from '@ch/sk-core/rules/cosmetics'
import { t } from '../i18n'

export const cosmeticKindLabel = (kind: CosmeticKind): string => t(`common:cosmetic.kind.${kind}`)
export const cosmeticBlurb = (id: string): string | undefined => (COSMETIC_BY_ID[id] ? t(`common:cosmetic.blurb.${id}`) : undefined)
