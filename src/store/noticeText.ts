// The bell's three notices (liquidation close, rewards landed, out of the top 100).
import { fmtPrice } from '@ch/sk-core/core/format'
import type { Msg } from '../i18n/msg'
import type { Notice } from './store'

type Text = { title: Msg; body: Msg }

const KIND_LABEL: Record<Notice['kind'], string> = { liquidation: 'LIQUIDATION', reward: 'REWARD', dropped: 'RANK' }

export function noticeKindLabel(kind: Notice['kind']): string {
  return KIND_LABEL[kind]
}

export function liquidationNotice(market: string, side: string, price: number, liqPrice: number): Text {
  return { title: `Liquidation is close · ${market} ${side.toUpperCase()}`, body: `Price $${fmtPrice(price, 'en')}, liquidation at $${fmtPrice(liqPrice, 'en')}.` }
}

const LANE = { tradeAvg: 'trade PnL average', account: 'account %' } as const

export function droppedNotice(lane: keyof typeof LANE, before: number, rank: number): Text {
  return { title: `Out of the top 100 · ${LANE[lane]}`, body: `You slipped from #${before} to #${rank}.` }
}

export function rewardNotice(record: { totalKey: number; h2o: number; gold: number; summary: string }): Text {
  const rewarded = record.totalKey > 0 || record.h2o > 0 || record.gold > 0
  return { title: rewarded ? 'Rewards landed in your wallet' : 'Cutoff: no reward this time', body: record.summary }
}
