// The bell's three notices (liquidation close, rewards landed, out of the top 100), as catalog messages: the store
// keeps `{ key, params }` and the bell renders them in the page language (a notice outlives a language switch).
// Prices are formatted in the language the notice was made in, like the other toasts (engine.ts duel toast).
import { fmtAmount, fmtKeys, fmtPrice } from '@ch/sk-core/core/format'
import { t } from '../i18n'
import { currentLang } from '../i18n/lang'
import { msg, type Msg } from '../i18n/msg'
import type { Notice } from './store'

type Text = { title: Msg; body: Msg }

export function noticeKindLabel(kind: Notice['kind']): string {
  return t(`growth:notify.kind.${kind}`)
}

export function liquidationNotice(market: string, side: string, price: number, liqPrice: number): Text {
  const lang = currentLang()
  return {
    title: msg('growth:notify.liquidation.title', { market, side: side.toUpperCase() }),
    body: msg('growth:notify.liquidation.body', { price: fmtPrice(price, lang), liq: fmtPrice(liqPrice, lang) }),
  }
}

export type DroppedLane = 'tradeAvg' | 'account'

export function droppedLaneLabel(lane: DroppedLane): string {
  return t(`growth:notify.lane.${lane}`)
}

export function droppedNotice(lane: DroppedLane, before: number, rank: number): Text {
  return {
    title: msg(`growth:notify.dropped.title.${lane}`),
    body: msg('growth:notify.dropped.body', { before, rank }),
  }
}

// The reward line is numbers and units only (KEYS, H2O, gold read the same in every language); no reward is a sentence.
type Reward = { totalKey: number; h2o: number; gold: number }
const rewardParts = (r: Reward, lang: ReturnType<typeof currentLang>) =>
  [r.totalKey > 0 ? `+${fmtKeys(r.totalKey, lang)}` : '', r.h2o > 0 ? `+${fmtAmount(r.h2o, lang, 2)} H2O` : '', r.gold > 0 ? `+${fmtAmount(r.gold, lang, 2)} gold` : ''].filter(Boolean)

export function rewardNotice(record: Reward & { summary: string }): Text {
  const parts = rewardParts(record, currentLang())
  if (parts.length === 0) return { title: msg('growth:notify.reward.none'), body: msg('growth:notify.reward.noneBody') }
  return { title: msg('growth:notify.reward.title'), body: parts.join(' · ') }
}

// A cutoff's reward line on a screen (the ceremony, Profile, the ⓘ "last cutoff"), in the app language — the bell's
// line (KARAR 52 i, Blok 103). The record's `summary` is the Server's English text with KEYS at two decimals
// (`kesim.rules` fmtKeys), so no screen draws it.
export function rewardSummary(r: Reward): string {
  const parts = rewardParts(r, currentLang())
  return parts.length ? parts.join(' · ') : t('growth:notify.reward.noneBody')
}
