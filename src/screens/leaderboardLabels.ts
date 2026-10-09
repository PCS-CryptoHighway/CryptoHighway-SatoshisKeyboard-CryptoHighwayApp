// The leaderboard and cutoff-record lines the Server catalog owns (Server Blok 104 `boards` + `kesimKayit`, verbatim
// copies in src/i18n/{en,tr}/; DERSLER KARAR 81). One role, one place: the web keeps no line of its own for these.
// The web's lane, group and period ids map to the Server's keys here, in one place.
import { t } from '../i18n'
import { currentLang } from '../i18n/lang'
import { fmtInt } from '@ch/sk-core/core/format'

export type Lane = 'tradeAvg' | 'account' | 'team' | 'play' | 'arcade' | 'manip' | 'lfa' | 'mergeFall' | 'arena' | 'volume' | 'winRate'
export type Group = 'ranked' | 'fun' | 'unrewarded'
export type Period = 'daily' | 'weekly' | 'monthly' | 'all'

const GROUP: Record<Group, string> = { ranked: 'ranked', fun: 'fun', unrewarded: 'odulsuz' }
const PERIOD: Record<Period, string> = { daily: 'gunluk', weekly: 'haftalik', monthly: 'aylik', all: 'tumZamanlar' }
// A Ranked lane (and the two unrewarded ones) has one hint: close a Ranked trade.
const JOIN: Record<Lane, string> = {
  play: 'play',
  arcade: 'arcade',
  manip: 'manip',
  lfa: 'lfa',
  mergeFall: 'mergeFall',
  arena: 'arena',
  tradeAvg: 'ranked',
  account: 'ranked',
  team: 'ranked',
  volume: 'ranked',
  winRate: 'ranked',
}

export const laneLabel = (lane: Lane): string => t(`boards:kulvar.${lane}`)
export const groupLabel = (group: Group): string => t(`boards:grup.${GROUP[group]}`)
export const periodLabel = (period: Period): string => t(`boards:donem.${PERIOD[period]}`)
export const joinHint = (lane: Lane): string => t(`boards:katil.${JOIN[lane]}`)
// i18next v4 plural (Server index.json i18n.cogul "boards:puan": "p1"): the number picks puan_one / puan_other.
export const pointsText = (n: number): string => t('boards:puan', { p1: fmtInt(n, currentLang()), count: n })
export const rankedCountText = (n: string): string => t('boards:sirada', { p1: n })
export const recordsOpenText = (): string => t('kesimKayit:kayitlarAcik')

// A cutoff record's lane (the ceremony, Profile's best finish): the Server's name for it, else the record's own label.
export const cutoffLaneLabel = (lane: string, fallback: string): string => t(`kesimKayit:kulvar.${lane}`, { defaultValue: fallback })
