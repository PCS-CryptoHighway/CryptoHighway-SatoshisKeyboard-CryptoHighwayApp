// The game engine's own toasts (store/engine.ts: closes, Arena and focus liquidations, the whale alarm, royale and focus
// results), as catalog messages: the toast keeps `{ key, params }` and renders them in the page language. Numbers are
// formatted in the language the toast was made in, like the duel result toast and the bell's notices (noticeText.ts).
import type { CloseReason } from '@ch/sk-core/rules/perps'
import { fmtInt, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { currentLang } from '../i18n/lang'
import { msg, type Msg } from '../i18n/msg'
import { ordinal } from '../i18n/ordinal'
import type { ManipCloseReason } from './store'

type Text = { title: Msg; body: Msg }

export function closeToast(reason: CloseReason, market: string, side: string, pnlNet: number): Text {
  return {
    title: msg(`terminalScreen:toast.close.${reason}`, { market, side: side.toUpperCase() }),
    body: reason === 'liquidation' ? msg('terminalScreen:toast.close.liquidatedBody') : msg('terminalScreen:toast.close.pnl', { pnl: fmtSignedUsd(pnlNet, currentLang()) }),
  }
}

export function manipCloseToast(reason: ManipCloseReason, instrument: string, side: string, pnl: number): Text {
  return {
    title: msg(`manipulation:toast.close.${reason}`, { instrument, side: side.toUpperCase() }),
    body:
      reason === 'no-market'
        ? msg('manipulation:toast.noMarketBody')
        : reason === 'liquidation'
          ? msg('manipulation:toast.liquidatedBody')
          : msg('manipulation:toast.pnl', { pnl: fmtSignedUsd(pnl, currentLang()) }),
  }
}

export const duelLiquidatedToast = (): Text => ({ title: msg('arena:duel.toast.liquidated'), body: msg('arena:duel.toast.liquidatedBody') })
export const royaleLiquidatedToast = (): Text => ({ title: msg('arena:royale.toast.liquidated'), body: msg('arena:royale.toast.liquidatedBody') })
export const focusLiquidatedToast = (): Text => ({ title: msg('lfk:focus.toast.liquidated'), body: msg('lfk:focus.toast.liquidatedBody') })

export function whaleToast(instrument: string, kind: 'whale-buy' | 'whale-sell', size: number): Text {
  return {
    title: msg('manipulation:toast.whale.title', { instrument }),
    body: msg(`manipulation:toast.whale.${kind === 'whale-buy' ? 'bought' : 'sold'}`, { amount: fmtUsd(size, currentLang()) }),
  }
}

export function royaleResultToast(place: number, gold: number): Text {
  return {
    title: place === 1 ? msg('arena:royale.toast.won') : msg('arena:royale.toast.out', { place: ordinal(place) }),
    body: msg('arena:royale.toast.gold', { gold }),
  }
}

export function focusOverToast(grade: string, pnl: number, score: number): Text {
  const lang = currentLang()
  return {
    title: msg('lfk:focus.toast.over', { grade }),
    body: msg('lfk:focus.toast.result', { pnl: fmtSignedUsd(pnl, lang), score: fmtInt(score, lang) }),
  }
}
