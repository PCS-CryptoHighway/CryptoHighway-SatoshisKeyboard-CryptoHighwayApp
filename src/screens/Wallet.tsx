import type { ReactNode } from 'react'
import { Info } from '../components/info/Info'
import { CosmeticGlyph } from '../components/cosmetics/CosmeticGlyph'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar } from '../components/layout/AppBar'
import { LfaGlyph } from '../components/lfa/LfaGlyph'
import { DEMO } from '../config/demo-params'
import { KEY_PER_KEYS, fmtAmount, fmtInt, fmtKeys, fmtUsd } from '../core/format'
import { COSMETIC_BY_ID, KIND_LABEL } from '../sim/cosmetics'
import { shortAddress } from '../sim/handles'
import { displayName, tierName } from '../sim/keyboard'
import { LFA_BASE_BY_ID } from '../sim/lfa'
import { demoMintAddress } from '../sim/nft'
import { TOKEN_ACCOUNT_RENT_SOL } from '../sim/rewards'
import { useGame, type NftInfo, type WalletKind } from '../store/store'

const WALLET_NAME: Record<WalletKind, string> = {
  passkey: 'Passkey',
  'social-google': 'Google sign-in',
  'social-x': 'X sign-in',
  'social-apple': 'Apple sign-in',
  phantom: 'Phantom',
  jupiter: 'Jupiter Wallet',
  metamask: 'MetaMask',
  'jupiter-mobile': 'Jupiter Mobile',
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
    ...keyboards.flatMap((k) => (k.nft ? [{ id: k.id, name: displayName(k), kind: 'Keyboard', nft: k.nft, icon: <KeyboardIcon tier={k.tier} size={28} /> }] : [])),
    ...masters.flatMap((m) => (m.nft ? [{ id: m.id, name: `${tierName(m.tier)} Master +${m.plus}`, kind: 'Master', nft: m.nft, icon: <KeyboardIcon tier={m.tier} size={28} /> }] : [])),
    ...cosmetics.flatMap((c) => {
      if (!c.nft) return []
      const def = COSMETIC_BY_ID[c.defId]
      return [{ id: c.id, name: def?.name ?? 'Cosmetic', kind: def ? KIND_LABEL[def.kind] : 'Cosmetic', nft: c.nft, icon: def ? <CosmeticGlyph kind={def.kind} rarity={def.rarity} size={28} /> : null }]
    }),
    ...lfaItems.flatMap((it) =>
      it.nft
        ? [{ id: it.id, name: `${LFA_BASE_BY_ID[it.baseId].name}${it.plus > 0 ? ` +${it.plus}` : ''}`, kind: 'LFK item', nft: it.nft, icon: <LfaGlyph baseId={it.baseId} rarity={it.rarity} size={28} /> }]
        : [],
    ),
  ].sort((a, b) => b.nft.mintedAt - a.nft.mintedAt)

  // Converted scrolls are counted, not minted one by one with a record, in this demo.
  const scrollNfts = [
    { id: 'copy', name: 'Copy Scroll', count: scrolls.copyNft },
    { id: 'boost', name: 'Boost Scroll', count: scrolls.boostNft },
  ].filter((s) => s.count > 0)
  const nftTotal = nfts.length + scrolls.copyNft + scrolls.boostNft

  const activity: Tx[] = [
    ...cutoffs.flatMap((c) => {
      if (c.totalKey <= 0 && c.h2o <= 0) return []
      const parts = [c.totalKey > 0 ? `+${fmtKeys(c.totalKey, 2)}` : '', c.h2o > 0 ? `+${fmtAmount(c.h2o, 2)} H2O` : ''].filter(Boolean)
      return [{ id: c.id, at: c.cutoffAt, title: c.rentKey > 0 ? 'Cutoff reward · token account opened' : 'Cutoff reward', amount: parts.join(' · '), positive: true, signature: c.txSignature, confirmMs: c.confirmMs }]
    }),
    ...nfts.map((n) => ({ id: `mint-${n.id}`, at: n.nft.mintedAt, title: `NFT minted · ${n.name}`, amount: `−${fmtAmount(n.nft.h2oPaid, 2)} H2O`, positive: false, ...mintTx(n.nft.mint) })),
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
              WALLET · DEMO <Info id="wallet.page" />
            </p>
            <h1 className="truncate font-forge text-3xl font-bold text-amber sm:text-4xl">{wallet ? wallet.handle : 'No wallet connected'}</h1>
            {wallet ? (
              <p className="flex flex-wrap items-center gap-x-3 text-xs text-amber-dim">
                <span className="font-mono text-amber">{shortAddress(wallet.address)}</span>
                <span>{WALLET_NAME[wallet.kind]}</span>
                <span className="flex items-center gap-1">
                  session key until {new Date(wallet.sessionExpiresAt).toISOString().slice(11, 16)} UTC <Info id="wallet.session" />
                </span>
              </p>
            ) : (
              <p className="text-xs text-amber-dim">Use Connect in the top bar. It takes three seconds.</p>
            )}
          </div>
          <p className="text-right text-[10px] text-amber-faint">
            <span className="inline-flex items-center gap-1">
              on chain, at demo prices <Info id="wallet.value" />
            </span>
            <br />
            <span className="text-lg font-bold tabular-nums text-amber">{fmtUsd(keysValue + h2oValue)}</span>
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <section className="rounded-lg border border-line bg-panel px-3 py-1">
              <ul>
                <TokenRow symbol="SOL" name="SOL" info={<Info id="wallet.sol" />} note="none needed: Kora pays network fees" amount="0" value="$0.00" />
                <TokenRow
                  symbol="KEYS"
                  name="KEYS"
                  info={<Info id="wallet.keys" />}
                  note={firstKeysPaid ? 'token account open' : 'token account opens with your first reward'}
                  amount={fmtKeys(balances.key, 2)}
                  value={`${fmtUsd(keysValue)} at $${DEMO.rewards.keysUsd.toFixed(2)}`}
                />
                <TokenRow symbol="H2O" name="H2O" info={<Info id="bar.h2o" />} note="cools the keyboard’s AI; pays fees and mints" amount={`${fmtAmount(balances.h2o, 2)} H2O`} value={`${fmtUsd(h2oValue)} at $${DEMO.nft.h2oUsd.toFixed(2)}`} />
              </ul>
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                KEYS TOKEN ACCOUNT <Info id="wallet.rent" />
              </p>
              <p className="mt-1 text-amber/90">
                {firstKeysPaid
                  ? `Open. Its rent of ${TOKEN_ACCOUNT_RENT_SOL} SOL came out of your first KEYS reward; later rewards arrive in full, apart from the Keeper’s 1 KEYS shield.`
                  : `Not open yet. Your first KEYS reward opens it and pays its ${TOKEN_ACCOUNT_RENT_SOL} SOL rent, once.`}
              </p>
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="text-[10px] tracking-[0.25em] text-amber-dim">GAME BALANCES · NOT ON CHAIN</p>
              <dl className="mt-1 grid grid-cols-2 gap-2 tabular-nums">
                <div>
                  <dt className="flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
                    VIRTUAL DOLLARS <Info id="bar.usd" />
                  </dt>
                  <dd className="text-amber">{fmtUsd(balances.usd)}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-1 text-[9px] tracking-[0.15em] text-amber-dim">
                    GOLD <Info id="bar.gold" />
                  </dt>
                  <dd className="text-amber">{fmtAmount(balances.gold, 1)} gold</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="text-[10px] tracking-[0.25em] text-amber-dim">IN PHANTOM</p>
              <p className="mt-1 text-amber/90">
                In the product this address opens in Phantom, Jupiter Wallet or any Solana wallet with the same KEYS, H2O and NFTs, and every signature below opens in an explorer. This demo wallet exists only in this browser.
              </p>
            </section>
          </div>

          <div className="space-y-4">
            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                NFTS · {nftTotal} <Info id="wallet.nfts" />
              </p>
              {nftTotal === 0 ? (
                <p className="mt-1 text-amber-dim">None yet. Transform a keyboard into Paragon in the forge, or convert a cosmetic in your inventory.</p>
              ) : (
                <ul className="mt-1">
                  {nfts.map((n) => (
                    <li key={n.id} className="flex items-center gap-3 border-b border-line/60 py-2 last:border-b-0">
                      <span className="grid h-9 w-9 shrink-0 place-items-center">{n.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-amber">{n.name}</span>
                        <span className="block text-[10px] text-amber-faint">
                          {n.kind} · mint <span className="font-mono">{shortAddress(n.nft.mint)}</span>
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
                        <span className="block text-[10px] text-amber-faint">Scroll · Core NFT</span>
                      </span>
                      <span className="text-right text-[10px] tabular-nums text-amber-dim">×{fmtInt(s.count)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                ACTIVITY <Info id="wallet.activity" />
              </p>
              {activity.length === 0 ? (
                <p className="mt-1 text-amber-dim">Nothing on chain yet. Your first cutoff reward will show up here within seconds of 00:00 UTC.</p>
              ) : (
                <ul className="mt-1">
                  {activity.slice(0, 20).map((t) => (
                    <li key={t.id} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-line/60 py-2 last:border-b-0">
                      <span className="min-w-0 truncate text-amber">{t.title}</span>
                      <span className={`text-right tabular-nums ${t.positive ? 'text-data' : 'text-amber-dim'}`}>{t.amount}</span>
                      <span className="font-mono text-[10px] text-amber-faint">
                        {shortAddress(t.signature)} · {new Date(t.at).toISOString().slice(0, 16).replace('T', ' ')}
                      </span>
                      <span className="text-right text-[10px] tabular-nums text-amber-faint">confirmed in {(t.confirmMs / 1000).toFixed(1)} s</span>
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
