// Why a manipulation position closed, in the words of the server's m3 role (Server Blok 87: `piyasa.pozisyon.kapandi ·
// likide · denemeBitti · klavyeKaybedildi`, stored upper case; tests/w-87-ayna.test.ts K2 holds them byte for byte).
// `no-market` is the web's own (KARAR 29: the position came back whole) and reads as a plain close.
import { t } from '../i18n'
import type { ManipCloseReason } from '../store/store'

const KEY: Record<ManipCloseReason, string> = {
  manual: 'manipulation:positions.closed',
  liquidation: 'manipulation:positions.liquidated',
  'trial-ended': 'manipulation:positions.trialEnded',
  'legend-lost': 'manipulation:positions.keyboardLost',
  'no-market': 'manipulation:positions.closed',
}

export const manipCloseLabel = (reason: ManipCloseReason): string => t(KEY[reason])
