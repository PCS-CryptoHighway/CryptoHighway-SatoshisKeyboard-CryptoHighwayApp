import { DEMO } from '@ch/sk-core/config/demo-params'
import { FORGE_PARAMS } from '@ch/sk-core/config/forge'
import { fmtAmount, type MoneyLang } from '@ch/sk-core/core/format'
import { capBlocker, chanceBps, nextStep, stepCost, type ForgeItemKind, type ForgeStep, type Forgeable, type StepCost } from '@ch/sk-core/rules/forge'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { mintCostH2O } from '@ch/sk-core/rules/nft'
import type { Position } from '@ch/sk-core/rules/perps'
import { i18n } from '../i18n'
import { currentLang } from '../i18n/lang'
import { orsEngelKey } from '../screens/forge/orsEngel'
import type { Balances, Keyboard, Master, Scrolls } from './store'

export type ForgeArgs = { kind: ForgeItemKind; id: string; boost: boolean; material: 'copy' | string; solUsd: number }

type Snapshot = { keyboards: Keyboard[]; masters: Master[]; scrolls: Scrolls; balances: Balances; positions: Position[] }

export type ForgePreview = {
  item: Keyboard | Master | null
  step: ForgeStep | null
  cost: StepCost
  chance: number
  minting: boolean
  mintH2O: number
  duplicate: Keyboard | null
  problem: string | null
}

const NO_COST: StepCost = { gold: 0, usd: 0, key: 0 }

// The forge's refusal line in one language (KARAR 52 b: the app's language, or the one the caller asks for). Rule codes
// read the anvil's catalog line, the Server's own sentence for that code (engel.rules engelMetni; tests/w-info-101 F1).
const line = (lang: MoneyLang, key: string, params: Record<string, unknown> = {}) => String(i18n.t(`forge:${key}`, { lng: lang, ...params }))
// A NO_* code has no forge line: the Server catalog `ors`, by the iOS table (KARAR 83 e).
const serverLine = (lang: MoneyLang, code: string) => String(i18n.t(orsEngelKey(code), { lng: lang }))

// The Master cap (sk-core capBlocker, the Server's MASTER_* codes): no item goes above the Master's level or tier.
function masterProblem(kind: ForgeItemKind, step: ForgeStep, master: Forgeable | null, lang: MoneyLang): string | null {
  const b = capBlocker(kind, step, master)
  if (!b) return null
  if (b.code === 'MASTER_LEVEL') return line(lang, 'strike.refused.MASTER_LEVEL', { level: b.level })
  if (b.code === 'MASTER_TIER') return line(lang, 'strike.refused.MASTER_TIER', { tier: tierName(b.tier) })
  return line(lang, 'strike.refused.MASTER_MISSING')
}

// Everything the forge checks before a strike. The screen shows it; the store enforces it.
export function previewForge(s: Snapshot, a: ForgeArgs, lang: MoneyLang = currentLang()): ForgePreview {
  const item = (a.kind === 'keyboard' ? s.keyboards.find((k) => k.id === a.id) : s.masters.find((m) => m.id === a.id)) ?? null
  const base: ForgePreview = { item, step: null, cost: NO_COST, chance: 0, minting: false, mintH2O: 0, duplicate: null, problem: null }
  if (!item) return { ...base, problem: line(lang, 'anvil.empty') }
  if ('trialEndsAt' in item && item.trialEndsAt != null) return { ...base, problem: line(lang, 'strike.refused.TRIAL') }
  const step = nextStep(item)
  if (step.type === 'max') return { ...base, step, problem: line(lang, 'strike.refused.MAX') }

  const cost = stepCost(step, FORGE_PARAMS)
  const chance = chanceBps(step, FORGE_PARAMS, a.boost)
  const minting = step.type === 'transform' && step.to.tier === 'paragon' && !item.nft
  const mintH2O = minting ? mintCostH2O(DEMO.nft.mintSol, a.solUsd, DEMO.nft.h2oUsd, DEMO.nft.marginPct) : 0
  const duplicate =
    a.material === 'copy' ? null : (s.keyboards.find((k) => k.id === a.material && k.id !== a.id && k.tier === item.tier && k.plus === item.plus && k.trialEndsAt == null) ?? null)

  const problem =
    masterProblem(a.kind, step, s.masters[0] ?? null, lang) ??
    (a.boost && s.scrolls.boost + s.scrolls.boostNft < 1 ? serverLine(lang, 'NO_BOOST_SCROLL') : null) ??
    (a.material === 'copy' && s.scrolls.copy + s.scrolls.copyNft < 1 ? serverLine(lang, 'NO_COPY_SCROLL') : null) ??
    (a.material !== 'copy' && !duplicate ? line(lang, 'strike.refused.MATERIAL_NOT_IDENTICAL') : null) ??
    (duplicate && s.positions.some((p) => p.keyboardId === duplicate.id) ? line(lang, 'strike.refused.MATERIAL_IN_USE') : null) ??
    (s.balances.gold + 1e-9 < cost.gold ? serverLine(lang, 'NO_GOLD') : null) ??
    (s.balances.usd + 1e-9 < cost.usd ? serverLine(lang, 'NO_FUNDS') : null) ??
    (s.balances.key < cost.key ? serverLine(lang, 'NO_KEYS') : null) ??
    (s.balances.h2o + 1e-9 < mintH2O ? line(lang, 'mint.needH2o', { h2o: fmtAmount(mintH2O, lang, 1) }) : null)

  return { item, step, cost, chance, minting, mintH2O, duplicate, problem }
}
