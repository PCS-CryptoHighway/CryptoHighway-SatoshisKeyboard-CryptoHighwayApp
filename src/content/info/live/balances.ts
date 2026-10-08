import { fmtAmount, fmtInt, fmtKeys, fmtUsd } from '@ch/sk-core/core/format'
import { centiToH2o, centsToUsd, type SkBalances } from '../../../api/ekonomi'
import { UNKNOWN } from './growth'
import { lang } from './lt'

// w-sunucu-deger (Blok 76) · a balance in an ⓘ is the game server's (GET /sk/wallet), the same answer the top bar and
// the wallet screen draw (DERSLER Kural 3: one counter), never this browser's own `game.balances`. "—" before the
// server answers. KEYS is null when the server does not say KEYS (keyUnits null): the row is then not drawn, as on the
// wallet screen (KARAR 75 a).
type Balances = SkBalances | null

export const usdOf = (b: Balances): string => (b ? fmtUsd(centsToUsd(b.usdCents), lang()) : UNKNOWN)
export const goldOf = (b: Balances, maxDigits?: number): string => (b ? fmtAmount(b.gold, lang(), maxDigits) : UNKNOWN)
export const h2oOf = (b: Balances, maxDigits?: number): string => (b ? fmtAmount(centiToH2o(b.h2oCenti), lang(), maxDigits) : UNKNOWN)
export const keysOf = (b: Balances, digits = 2): string | null => (!b ? UNKNOWN : b.keyUnits == null ? null : fmtKeys(b.keyUnits, lang(), digits))
export const keyUnitsOf = (b: Balances): string | null => (!b ? UNKNOWN : b.keyUnits == null ? null : fmtInt(b.keyUnits, lang()))

// A unit around a known amount; "—" stays bare.
export const unit = (v: string, wrap: (n: string) => string): string => (v === UNKNOWN ? v : wrap(v))

// The KEYS row, or no row when the server does not say KEYS.
export const keysRow = (label: string, v: string | null): Array<[string, string]> => (v == null ? [] : [[label, v]])
