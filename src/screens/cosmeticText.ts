// A cosmetic's kind word and line (Inventory, Packs).
import { COSMETIC_BY_ID, KIND_LABEL, type CosmeticKind } from '@ch/sk-core/rules/cosmetics'

export const cosmeticKindLabel = (kind: CosmeticKind): string => KIND_LABEL[kind]
export const cosmeticBlurb = (id: string): string | undefined => COSMETIC_BY_ID[id]?.blurb
