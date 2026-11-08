import type { ReactNode } from 'react'
import { Info } from '../components/info/Info'
import { AppBar } from '../components/layout/AppBar'
import { fmtAmount, fmtKeys, fmtUsd } from '@ch/sk-core/core/format'
import { centiToH2o, centsToUsd, type SkActivity } from '../api/ekonomi'
import { useSession } from '../api/session'
import { useServerWallet } from '../store/sunucu/ekonomi'
import { useTranslation } from '../i18n'
import { ServerLine } from './forge/ServerLine'
import { LaserYieldCard } from '../components/wallet/LaserYieldCard'
import { currentLang } from '../i18n/lang'

// W5: the wallet is the game server's (GET /sk/wallet). No address, no signature, no confirmation time, no NFT and
// no SOL line: none of them exists in the game (M2 D8), so none is drawn.

// Activity kinds the server writes. The list is every EconomyMutation row that moves money (Server Blok 361, KARAR 115:
// `SK_*` plus the unprefixed ledger kinds; trace kinds stay out by name). Each label is the name of the screen the
// change comes from (KARAR 115 §4.3): LFA_HARVEST is the Laser card's "Laser Yield" (KARAR 112 + 113 b, Web Blok 360),
// DAILY_CHALLENGE_REWARD the Daily Op (KARAR 65)... GENERIC_REWARD (SEFER, WHAT REMAINS) and MINIGAME_REWARD (First
// Strike, Fight Arena, Merge Fall) have several sources the row does not tell apart (§6 A-1), so their names are
// general and true. Every label is the iOS wallet sheet's word for the same kind, byte for byte (uyanis.cuzdan.hareket.*,
// iOS 363; KARAR 57 + 103 a). SEFER_KALIBRASYON is the Sefer calibration fee (Server 421, KARAR 128), in the iOS 433 bytes
// (TR read 97; Web Blok 435-W). A kind not listed here reads "Game activity".
export const ACTIVITY_KINDS = [
  'SK_STARTER_PACK', 'SK_STARTER_KIT', 'SK_FORGE_COST', 'SK_PACK_OPEN', 'SK_PACK_BUYBACK', 'SK_CUTOFF_REWARD',
  'SK_STREAK_REWARD', 'SK_QUEST_REWARD', 'SK_TRIAL', 'SK_POSITION_OPEN', 'SK_POSITION_CLOSE', 'SK_ARCADE_STAKE',
  'SK_ARCADE_REFUND', 'SK_ARCADE_PAYOUT', 'SK_ARENA_STAKE', 'SK_ARENA_REFUND', 'SK_ARENA_PAYOUT', 'SK_EVENT_BUY',
  'SK_EVENT_REFUND', 'SK_MANIP_OPEN', 'SK_MANIP_CLOSE', 'SK_TOKEN_TRADE', 'SK_LAUNCH_FEE', 'SK_CREATOR_FEES',
  'SK_LEGEND_CLAIM', 'SK_VOTE_LOCK', 'SK_VOTE_RETURN', 'SK_FOCUS_STAKE', 'SK_FOCUS_PAYOUT', 'SK_LFK_REWARD',
  'SK_MERGE_FALL_REWARD', 'SK_BTC_FALL_PAYOUT', 'SK_INVITE_REWARD', 'SK_GIFT_SEND', 'SK_GIFT_CLAIM', 'SK_GIFT_RETURN',
  'SK_LEGEND_SHIELD', 'SK_EVENT_PAYOUT', 'SK_LFK_FORGE_COST', 'SK_M4_COSMETIC', 'SK_TRAIN_REWARD', 'SK_H2O_TOPUP',
  'SK_AD_H2O', 'SK_COIN_KASA_BUY', 'SK_COIN_KASA_SELL',
  'LFA_HARVEST', 'DAILY_CHALLENGE_REWARD', 'DAILY_RETURN_REWARD', 'STREAK_DAILY_REWARD', 'QUEST_REWARD', 'GENERIC_REWARD',
  'IAP_GRANT', 'LFA_ULTIMATE_GOLD', 'AD_REWARD', 'MINIGAME_REWARD', 'SEASON_REWARD', 'SEASON_PASS_GRANT', 'EVENT_REWARD',
  'VIP_STIPEND', 'ORDER_REWARD', 'TRADE_SETTLEMENT', 'MARKET_FILL', 'SUBSCRIPTION_STIPEND', 'ADMIN_ADJUSTMENT',
  'SEFER_KALIBRASYON',
] as const

const ITEM_KEYS: Record<string, string> = {
  H2O: 'activity.item.h2o',
  REFINEMENT_COPY_SCROLL: 'activity.item.copy',
  REFINEMENT_BOOST_SCROLL: 'activity.item.boost',
  SK_KEYBOARD: 'activity.item.keyboard',
  SK_MASTER: 'activity.item.master',
  SK_COSMETIC: 'activity.item.cosmetic',
}

// The sign goes with the number: "+300 gold", "-120 gold", "+3x Copy Scroll".
const signed = (n: number, text: string) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${text}`

function TokenRow({ symbol, name, info, note, amount }: { symbol: string; name: string; info: ReactNode; note: string; amount: string }) {
  return (
    <li className="flex items-center gap-3 border-b border-line/60 py-2.5 last:border-b-0">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-panel-2 text-[10px] font-bold text-amber">{symbol}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm text-amber">
          {name} {info}
        </span>
        <span className="block text-[10px] text-amber-faint">{note}</span>
      </span>
      <span className="text-right text-sm font-bold tabular-nums text-amber">{amount}</span>
    </li>
  )
}

function ActivityRow({ a }: { a: SkActivity }) {
  const { t } = useTranslation('account')
  const known = (ACTIVITY_KINDS as readonly string[]).includes(a.kind)
  const parts = [
    a.usdCents !== 0 ? signed(a.usdCents, fmtUsd(Math.abs(centsToUsd(a.usdCents)), currentLang())) : '',
    a.gold !== 0 ? t('activity.gold', { n: signed(a.gold, fmtAmount(Math.abs(a.gold), currentLang(), 1)) }) : '',
    ...a.items.map((i) => {
      const n = signed(i.quantity, i.itemCode === 'H2O' ? fmtAmount(Math.abs(centiToH2o(i.quantity)), currentLang(), 2) : fmtAmount(Math.abs(i.quantity), currentLang(), 0))
      const key = ITEM_KEYS[i.itemCode]
      return key ? t(key, { n }) : t('activity.item.other', { n, code: i.itemCode })
    }),
  ].filter(Boolean)
  const positive = a.usdCents + a.gold + a.items.reduce((s, i) => s + i.quantity, 0) > 0
  return (
    <li className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-line/60 py-2 last:border-b-0">
      <span className="min-w-0 truncate text-amber">{known ? t(`activity.kind.${a.kind}`) : t('activity.kind.other')}</span>
      <span className={`text-right tabular-nums ${positive ? 'text-data' : 'text-amber-dim'}`}>{parts.join(' · ')}</span>
      <span className="col-span-2 text-[10px] tabular-nums text-amber-faint">{new Date(a.createdAt).toISOString().slice(0, 16).replace('T', ' ')} UTC</span>
    </li>
  )
}

export function Wallet() {
  const { t } = useTranslation('account')
  const wallet = useServerWallet()
  // The server's name for the player once signed in (W3, api/auth.ts readHandle); null until the server has said.
  const handle = useSession((s) => s.handle) ?? undefined
  const w = wallet?.data ?? null

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('wallet.eyebrow')} <Info id="wallet.page" />
            </p>
            <h1 className="truncate font-forge text-3xl font-bold text-amber sm:text-4xl">{handle ?? t('wallet.title')}</h1>
            {w && (
              <p className="text-xs text-amber-dim">
                {w.account.linked && w.provider
                  ? t('wallet.account.linked', { provider: t(w.provider === 'APPLE' ? 'wallet.provider.apple' : 'wallet.provider.google') })
                  : t(w.account.guest ? 'wallet.account.guest' : 'wallet.account.notLinked')}
              </p>
            )}
          </div>
        </header>

        {!w ? (
          <ServerLine failure={wallet === undefined ? undefined : wallet.failure} accountMissing />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1fr_1fr]">
            <div className="space-y-4">
              <section className="rounded-lg border border-line bg-panel p-3 text-xs">
                <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('game.titleServer')}</p>
                <dl className="mt-1 grid grid-cols-2 gap-2 tabular-nums">
                  <div>
                    <dt className="flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
                      {t('game.usd')} <Info id="bar.usd" />
                    </dt>
                    <dd className="text-amber">{fmtUsd(centsToUsd(w.balances.usdCents), currentLang())}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
                      {t('game.gold')} <Info id="bar.gold" />
                    </dt>
                    <dd className="text-amber">{t('game.goldAmount', { n: fmtAmount(w.balances.gold, currentLang(), 1) })}</dd>
                  </div>
                </dl>
              </section>

              {/* KARAR 112 D-3: LFA Laser's Server layer, paid into the virtual $ above (Web Blok 349). */}
              <LaserYieldCard />

              <section className="rounded-lg border border-line bg-panel px-3 py-1">
                {/* ⓘ ids are the server's: its `wallet.keys` page is the wallet's H2O page; KEYS come from the Ranked lanes. */}
                <ul>
                  <TokenRow symbol="H2O" name="H2O" info={<Info id="wallet.keys" />} note={t('token.inGame')} amount={`${fmtAmount(centiToH2o(w.balances.h2oCenti), currentLang(), 2)} H2O`} />
                  {w.balances.keyUnits != null && (
                    <TokenRow symbol="KEYS" name="KEYS" info={<Info id="craft.lanes" />} note={t('token.keysInGame')} amount={fmtKeys(w.balances.keyUnits, currentLang())} />
                  )}
                </ul>
              </section>
            </div>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('activity.title')} <Info id="wallet.activity" />
              </p>
              {w.activity.length === 0 ? (
                <p className="mt-1 text-amber-dim">{t('activity.emptyServer')}</p>
              ) : (
                <ul className="mt-1">
                  {w.activity.map((a, i) => (
                    <ActivityRow key={`${a.createdAt}-${a.kind}-${i}`} a={a} />
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
