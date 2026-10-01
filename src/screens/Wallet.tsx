import type { ReactNode } from 'react'
import { Info } from '../components/info/Info'
import { CosmeticGlyph } from '../components/cosmetics/CosmeticGlyph'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { LfaGlyph } from '../components/lfa/LfaGlyph'
import { DEMO } from '@ch/sk-core/config/demo-params'
import { KEY_PER_KEYS, fmtAmount, fmtInt, fmtKeys, fmtUsd } from '@ch/sk-core/core/format'
import { COSMETIC_BY_ID, KIND_LABEL } from '@ch/sk-core/rules/cosmetics'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { displayName, tierName } from '@ch/sk-core/rules/keyboard'
import { LFA_BASE_BY_ID } from '@ch/sk-core/rules/lfa'
import { demoMintAddress } from '@ch/sk-core/rules/nft'
import { TOKEN_ACCOUNT_RENT_SOL } from '@ch/sk-core/rules/rewards'
import { useGame, type NftInfo, type WalletKind } from '../store/store'
import { useTranslation } from '../i18n'

// Names live in the `account` catalog as `walletKind.<kind>`.
const WALLET_KINDS: Record<WalletKind, string> = {
  passkey: 'walletKind.passkey',
  'social-google': 'walletKind.socialGoogle',
  'social-x': 'walletKind.socialX',
  'social-apple': 'walletKind.socialApple',
  phantom: 'walletKind.phantom',
  jupiter: 'walletKind.jupiter',
  metamask: 'walletKind.metamask',
  'jupiter-mobile': 'walletKind.jupiterMobile',
}

type Tx = { id: string; at: number; title: string; amount: string; positive: boolean; signature: string; confirmMs: number }
type NftRow = { id: string; name: string; kind: string; nft: NftInfo; icon: ReactNode }

// Stable demo signature and confirm time for a mint.
function mintTx(mint: string): { signature: string; confirmMs: number } {
  const hash = [...mint].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7)
  return { signature: demoMintAddress(`${mint}:tx:a`) + demoMintAddress(`${mint}:tx:b`), confirmMs: 400 + (hash % 1600) }
}

function TokenRow({ symbol, name, info, note, amount, value }: { symbol: string; name: string; info: ReactNode; note: string; amount: string; value: string }) {
  return (
    <li className="flex items-center gap-3 border-b border-line/60 py-2.5 last:border-b-0">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-panel-2 text-[10px] font-bold text-amber">{symbol}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm text-amber">
          {name} {info}
        </span>
        <span className="block text-[10px] text-amber-faint">{note}</span>
      </span>
      <span className="text-right tabular-nums">
        <span className="block text-sm font-bold text-amber">{amount}</span>
        <span className="block text-[10px] text-amber-dim">{value}</span>
      </span>
    </li>
  )
}

export function Wallet() {
  const { t } = useTranslation('account')
  const wallet = useGame((s) => s.wallet)
  const balances = useGame((s) => s.balances)
  const keyboards = useGame((s) => s.keyboards)
  const masters = useGame((s) => s.masters)
  const cosmetics = useGame((s) => s.cosmetics)
  const lfaItems = useGame((s) => s.lfa.items)
  const scrolls = useGame((s) => s.scrolls)
  const cutoffs = useGame((s) => s.cutoffs)
  const firstKeysPaid = useGame((s) => s.competition.firstKeysPaid)

  const nfts: NftRow[] = [
    ...keyboards.flatMap((k) => (k.nft ? [{ id: k.id, name: displayName(k), kind: t('nftKind.keyboard'), nft: k.nft, icon: <KeyboardIcon tier={k.tier} size={28} /> }] : [])),
    ...masters.flatMap((m) => (m.nft ? [{ id: m.id, name: t('nftName.master', { tier: tierName(m.tier), plus: m.plus }), kind: t('nftKind.master'), nft: m.nft, icon: <KeyboardIcon tier={m.tier} size={28} /> }] : [])),
    ...cosmetics.flatMap((c) => {
      if (!c.nft) return []
      const def = COSMETIC_BY_ID[c.defId]
      return [{ id: c.id, name: def?.name ?? t('nftKind.cosmetic'), kind: def ? KIND_LABEL[def.kind] : t('nftKind.cosmetic'), nft: c.nft, icon: def ? <CosmeticGlyph kind={def.kind} rarity={def.rarity} size={28} /> : null }]
    }),
    ...lfaItems.flatMap((it) =>
      it.nft
        ? [{ id: it.id, name: `${LFA_BASE_BY_ID[it.baseId].name}${it.plus > 0 ? ` +${it.plus}` : ''}`, kind: t('nftKind.lfk'), nft: it.nft, icon: <LfaGlyph baseId={it.baseId} rarity={it.rarity} size={28} /> }]
        : [],
    ),
  ].sort((a, b) => b.nft.mintedAt - a.nft.mintedAt)

  // Converted scrolls are counted, not minted one by one with a record, in this demo.
  const scrollNfts = [
    { id: 'copy', name: t('scroll.copy'), count: scrolls.copyNft },
    { id: 'boost', name: t('scroll.boost'), count: scrolls.boostNft },
  ].filter((s) => s.count > 0)
  const nftTotal = nfts.length + scrolls.copyNft + scrolls.boostNft

  const activity: Tx[] = [
    ...cutoffs.flatMap((c) => {
      if (c.totalKey <= 0 && c.h2o <= 0) return []
      const parts = [c.totalKey > 0 ? `+${fmtKeys(c.totalKey, 2)}` : '', c.h2o > 0 ? `+${fmtAmount(c.h2o, 2)} H2O` : ''].filter(Boolean)
      return [{ id: c.id, at: c.cutoffAt, title: c.rentKey > 0 ? t('activity.cutoffRent') : t('activity.cutoff'), amount: parts.join(' · '), positive: true, signature: c.txSignature, confirmMs: c.confirmMs }]
    }),
    ...nfts.map((n) => ({ id: `mint-${n.id}`, at: n.nft.mintedAt, title: t('activity.minted', { name: n.name }), amount: `−${fmtAmount(n.nft.h2oPaid, 2)} H2O`, positive: false, ...mintTx(n.nft.mint) })),
  ].sort((a, b) => b.at - a.at)

  const keysValue = (balances.key / KEY_PER_KEYS) * DEMO.rewards.keysUsd
  const h2oValue = balances.h2o * DEMO.nft.h2oUsd

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('wallet.eyebrow')} <Info id="wallet.page" />
            </p>
            <h1 className="truncate font-forge text-3xl font-bold text-amber sm:text-4xl">{wallet ? wallet.handle : t('wallet.none')}</h1>
            {wallet ? (
              <p className="flex flex-wrap items-center gap-x-3 text-xs text-amber-dim">
                <span className="font-mono text-amber">{shortAddress(wallet.address)}</span>
                <span>{t(WALLET_KINDS[wallet.kind])}</span>
                <span className="flex items-center gap-1">
                  {t('wallet.sessionUntil', { time: new Date(wallet.sessionExpiresAt).toISOString().slice(11, 16) })} <Info id="wallet.session" />
                </span>
              </p>
            ) : (
              <p className="text-xs text-amber-dim">{t('wallet.connectHint')}</p>
            )}
          </div>
          <p className="text-right text-[10px] text-amber-faint">
            <span className="inline-flex items-center gap-1">
              {t('wallet.valueNote')} <Info id="wallet.value" />
            </span>
            <br />
            <span className="text-lg font-bold tabular-nums text-amber">{fmtUsd(keysValue + h2oValue)}</span>
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <section className="rounded-lg border border-line bg-panel px-3 py-1">
              <ul>
                <TokenRow symbol="SOL" name="SOL" info={<Info id="wallet.sol" />} note={t('token.solNote')} amount="0" value="$0.00" />
                <TokenRow
                  symbol="KEYS"
                  name="KEYS"
                  info={<Info id="wallet.keys" />}
                  note={firstKeysPaid ? t('token.keysOpen') : t('token.keysOpensLater')}
                  amount={fmtKeys(balances.key, 2)}
                  value={t('token.valueAt', { value: fmtUsd(keysValue), price: DEMO.rewards.keysUsd.toFixed(2) })}
                />
                <TokenRow symbol="H2O" name="H2O" info={<Info id="bar.h2o" />} note={t('token.h2oNote')} amount={`${fmtAmount(balances.h2o, 2)} H2O`} value={t('token.valueAt', { value: fmtUsd(h2oValue), price: DEMO.nft.h2oUsd.toFixed(2) })} />
              </ul>
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('rent.title')} <Info id="wallet.rent" />
              </p>
              <p className="mt-1 text-amber/90">
                {firstKeysPaid
                  ? t('rent.open', { sol: TOKEN_ACCOUNT_RENT_SOL })
                  : t('rent.notOpen', { sol: TOKEN_ACCOUNT_RENT_SOL })}
              </p>
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('game.title')}</p>
              <dl className="mt-1 grid grid-cols-2 gap-2 tabular-nums">
                <div>
                  <dt className="flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
                    {t('game.usd')} <Info id="bar.usd" />
                  </dt>
                  <dd className="text-amber">{fmtUsd(balances.usd)}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
                    {t('game.gold')} <Info id="bar.gold" />
                  </dt>
                  <dd className="text-amber">{t('game.goldAmount', { n: fmtAmount(balances.gold, 1) })}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('phantom.title')}</p>
              <p className="mt-1 text-amber/90">{t('phantom.body')}</p>
            </section>
          </div>

          <div className="space-y-4">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('nfts.title', { n: nftTotal })} <Info id="wallet.nfts" />
              </p>
              {nftTotal === 0 ? (
                <p className="mt-1 text-amber-dim">{t('nfts.empty')}</p>
              ) : (
                <ul className="mt-1">
                  {nfts.map((n) => (
                    <li key={n.id} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
                      <span className="grid h-9 w-9 shrink-0 place-items-center">{n.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-amber">{n.name}</span>
                        <span className="block text-[10px] text-amber-faint">
                          {t('nfts.mint', { kind: n.kind })} <span className="font-mono">{shortAddress(n.nft.mint)}</span>
                        </span>
                      </span>
                      <span className="text-right text-[10px] tabular-nums text-amber-dim">{fmtAmount(n.nft.h2oPaid, 2)} H2O</span>
                    </li>
                  ))}
                  {scrollNfts.map((s) => (
                    <li key={`scroll-${s.id}`} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
                      <span className="grid h-9 w-9 shrink-0 place-items-center text-base text-amber-dim" aria-hidden="true">
                        ▤
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-amber">{s.name}</span>
                        <span className="block text-[10px] text-amber-faint">{t('nfts.scrollKind')}</span>
                      </span>
                      <span className="text-right text-[10px] tabular-nums text-amber-dim">×{fmtInt(s.count)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('activity.title')} <Info id="wallet.activity" />
              </p>
              {activity.length === 0 ? (
                <p className="mt-1 text-amber-dim">{t('activity.empty')}</p>
              ) : (
                <ul className="mt-1">
                  {activity.slice(0, 20).map((tx) => (
                    <li key={tx.id} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-line/60 py-2 last:border-b-0">
                      <span className="min-w-0 truncate text-amber">{tx.title}</span>
                      <span className={`text-right tabular-nums ${tx.positive ? 'text-data' : 'text-amber-dim'}`}>{tx.amount}</span>
                      <span className="font-mono text-[10px] text-amber-faint">
                        {shortAddress(tx.signature)} · {new Date(tx.at).toISOString().slice(0, 16).replace('T', ' ')}
                      </span>
                      <span className="text-right text-[10px] tabular-nums text-amber-faint">{t('activity.confirmed', { s: (tx.confirmMs / 1000).toFixed(1) })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
