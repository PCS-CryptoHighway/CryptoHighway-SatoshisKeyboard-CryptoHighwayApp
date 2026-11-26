import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { Info } from '../components/info/Info'
import { KeyboardIcon } from '../components/keyboard/KeyboardIcon'
import { AppBar, Flame } from '../components/layout/AppBar'
import { fmtAmount, fmtInt, fmtKeys, fmtNum, fmtPct, fmtPercent, fmtSignedUsd, fmtUsd } from '@ch/sk-core/core/format'
import { play } from '../fx/audio'
import { emitAt } from '../fx/particles'
import { shortAddress } from '@ch/sk-core/rules/handles'
import { displayName, fmtLeverage, type Mode } from '@ch/sk-core/rules/keyboard'
import { TERMINAL_SOURCE, signingKeyFor, verifyServerRecord } from '../store/sunucu/terminal'
import { cardSignatureLine, checkAll, fromLocal, fromServer, tamperCheck, useServerRecord, type ProfileTrade } from '../store/sunucu/profil'
import { serverRefusal } from './terminal/OrderPanel'
import { ServerLine } from '../components/guide/ServerLine'
import { useCutoffHistory, useServerStreak } from '../store/sunucu/ilerleme'
import { rewardSummary } from '../store/noticeText'
import { cutoffLaneLabel } from './leaderboardLabels'
import { useGame } from '../store/store'
import { useTranslation } from '../i18n'
import { currentLang } from '../i18n/lang'
import { legalPageUrl } from '../api/legal'
import { legal, useLegal } from '../store/legal'
import { printedTone } from '../theme/yon'

type Filter = 'all' | Mode

function summarize(trades: readonly ProfileTrade[]) {
  let wins = 0
  let net = 0
  let pct = 0
  let volume = 0
  let liquidations = 0
  let best: ProfileTrade | null = null
  let worst: ProfileTrade | null = null
  for (const t of trades) {
    if (t.pnlNet > 0) wins++
    net += t.pnlNet
    pct += t.pnlPct
    volume += t.size
    if (t.reason === 'liquidation') liquidations++
    if (!best || t.pnlPct > best.pnlPct) best = t
    if (!worst || t.pnlPct < worst.pnlPct) worst = t
  }
  const n = trades.length
  return { n, wins, winRate: n ? (wins / n) * 100 : 0, net, avgPct: n ? pct / n : 0, volume, liquidations, best, worst }
}

function EquityCurve({ trades }: { trades: readonly ProfileTrade[] }) {
  const { t } = useTranslation('account')
  const points = useMemo(() => {
    let sum = 0
    return [0, ...[...trades].sort((a, b) => a.closedAt - b.closedAt).map((t) => (sum += t.pnlNet))]
  }, [trades])
  if (points.length < 2) return <p className="py-10 text-center text-xs text-amber-dim">{t('profile.curveEmpty')}</p>
  const W = 600
  const H = 190
  const P = 12
  const min = Math.min(0, ...points)
  const max = Math.max(0, ...points)
  const span = max - min || 1
  const x = (i: number) => P + (i / (points.length - 1)) * (W - P * 2)
  const y = (v: number) => P + (1 - (v - min) / span) * (H - P * 2)
  const line = points.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const last = points[points.length - 1]!
  const up = last >= 0
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t('profile.curveLabel', { value: fmtSignedUsd(last, currentLang()) })}>
      <path d={`${line}L${x(points.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} className={up ? 'fill-data/10' : 'fill-ember/10'} />
      <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} className="stroke-line" strokeDasharray="4 4" />
      <path d={line} fill="none" className={up ? 'stroke-data' : 'stroke-ember'} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(points.length - 1)} cy={y(last)} r={4} className={up ? 'fill-data' : 'fill-ember'} />
      <text x={P + 2} y={y(max) + 11} className="fill-amber-dim text-[10px]">
        {fmtSignedUsd(max, currentLang())}
      </text>
      {min < 0 && (
        <text x={P + 2} y={y(min) - 4} className="fill-amber-dim text-[10px]">
          {fmtSignedUsd(min, currentLang())}
        </text>
      )}
    </svg>
  )
}

export function Profile() {
  const { t } = useTranslation('account')
  const wallet = useGame((s) => s.wallet)
  const history = useGame((s) => s.history)
  // The record: the game server's signed record when the terminal is the server's (GET /sk/terminal/trades, every
  // page); otherwise this browser's own engine, whose records are never called signed (store/sunucu/profil.ts).
  const serverRecord = useServerRecord()
  const keyboards = useGame((s) => s.keyboards)
  const equippedId = useGame((s) => s.equippedId)
  // The streak and the cutoff rewards are the game server's (GET /sk/streak, GET /sk/cutoff/history), never this browser's.
  const streak = useServerStreak()?.data ?? null
  const cutoffHistory = useCutoffHistory()
  const cutoffs = cutoffHistory?.data?.records ?? []
  const [filter, setFilter] = useState<Filter>('all')
  const [verdict, setVerdict] = useState<{ ok: number; total: number; ms: number } | null>(null)
  const [tamper, setTamper] = useState<{ from: number; to: number; ok: boolean } | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  const record = useMemo(
    () => (TERMINAL_SOURCE === 'server' ? (serverRecord?.data ?? []).map(fromServer) : history.map(fromLocal)),
    [serverRecord, history],
  )
  const trades = useMemo(() => record.filter((h) => filter === 'all' || h.mode === filter), [record, filter])
  const stats = useMemo(() => summarize(trades), [trades])
  const keyboard = keyboards.find((k) => k.id === equippedId) ?? keyboards[0] ?? null
  const signatureLine = cardSignatureLine(trades, TERMINAL_SOURCE)
  const hasServerCard = trades.some((tr) => tr.server != null)
  const tamperTarget = stats.best?.server?.signature != null ? stats.best.server : null

  // The newest page of records (up to 20 cutoffs): sums and the best finish over those, as the server paid them.
  const keysEarned = cutoffs.reduce((n, c) => n + c.totalKeyUnits, 0)
  const h2oEarned = cutoffs.reduce((n, c) => n + c.h2o, 0)
  const goldEarned = cutoffs.reduce((n, c) => n + c.goldPaid, 0)
  const bestLine = cutoffs
    .flatMap((c) => c.lines)
    .filter((l) => l.rank != null)
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))[0]

  // Each server card checked here against the server's public key (core/imza.ts Ed25519); the Terminal's record shows
  // the same verdicts. A browser record is not checked: it is not signed by anyone.
  const verifyAll = async () => {
    const t0 = performance.now()
    const { ok, total } = await checkAll(trades, verifyServerRecord)
    setVerdict({ ok, total, ms: performance.now() - t0 })
    setTamper(null)
    if (trades.length > 0 && ok === trades.length) {
      play('stamp', { gain: 0.6 })
      emitAt(cardRef.current, 'spark', 28, 0.9)
    } else {
      play('hiss', { gain: 0.5 })
    }
  }

  // The best trade's net PnL moved by $1 and checked against the server's key: its signature must fail.
  const tamperTest = async () => {
    const target = tamperTarget
    if (!target) return
    const r = await tamperCheck(target, await signingKeyFor(target.signatureKeyId))
    setTamper({ from: r.from, to: r.to, ok: r.verdict === 'valid' })
    setVerdict(null)
    play('hiss', { gain: 0.5 })
  }

  // [catalog key, value, note]; labels read `profile.tile.<key>`.
  const tiles: Array<[string, string, string?]> = [
    ['closed', fmtInt(stats.n, currentLang())],
    ['winRate', fmtPercent(stats.winRate, currentLang()), t('profile.winsOf', { wins: stats.wins, n: stats.n })],
    ['net', fmtSignedUsd(stats.net, currentLang()), t('profile.afterCosts')],
    ['average', fmtPct(stats.avgPct, currentLang())],
    ['volume', fmtUsd(stats.volume, currentLang())],
    ['liquidations', fmtInt(stats.liquidations, currentLang())],
  ]

  return (
    <div className="min-h-dvh">
      <AppBar />
      <main className="mx-auto max-w-[1100px] px-3 py-4">
        <header className="mb-4 flex flex-wrap items-center gap-4">
          {keyboard && <KeyboardIcon tier={keyboard.tier} size={56} />}
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] tracking-[0.35em] text-amber-dim">
              {t('profile.eyebrow')} <Info id="profile.page" />
            </p>
            <h1 className="truncate font-forge text-3xl font-bold text-amber sm:text-4xl">{wallet?.handle ?? <GuestName />}</h1>
            <p className="flex flex-wrap items-center gap-x-3 text-xs text-amber-dim">
              {keyboard && <span>{displayName(keyboard)}</span>}
              {wallet && <span className="font-mono">{shortAddress(wallet.address)}</span>}
              {streak && streak.currentStreak > 0 && (
                <span className="flex items-center gap-1">
                  <Flame /> {t('profile.streakDay', { n: streak.currentStreak })} <Info id="bar.streak" />
                </span>
              )}
              {!wallet && <span>{t('profile.connectHint')}</span>}
            </p>
          </div>
          <div className="ml-auto flex gap-1" role="radiogroup" aria-label={t('profile.modeLabel')}>
            {(['all', 'fun', 'ranked'] as const).map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={filter === f}
                onPointerDown={() => {
                  setFilter(f)
                  setVerdict(null)
                  setTamper(null)
                }}
                className={`rounded-sm border px-2.5 py-1 text-[11px] tracking-[0.15em] ${filter === f ? 'border-amber bg-amber/10 text-amber' : 'border-line text-amber-dim'}`}
              >
                {t(`profile.filter.${f}`)}
              </button>
            ))}
          </div>
        </header>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1fr_360px]">
          <div className="min-w-0 space-y-4">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
              {tiles.map(([label, value, sub]) => (
                <div key={label} className="bg-panel px-3 py-2.5">
                  <dt className="flex items-center gap-1 text-[10px] tracking-[0.15em] text-amber-dim">
                    {t(`profile.tile.${label}`)} <Info id="profile.stats" />
                  </dt>
                  <dd className={`text-lg font-bold tabular-nums ${label === 'net' ? printedTone(value) : 'text-amber'}`}>{value}</dd>
                  {sub && <dd className="text-[10px] text-amber-faint">{sub}</dd>}
                </div>
              ))}
            </dl>

            <section className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('profile.chart')} <Info id="profile.chart" />
              </p>
              <EquityCurve trades={trades} />
            </section>

            <section className="rounded-lg border border-line bg-panel p-3">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('profile.closedTrades')} <Info id="terminal.history" />
              </p>
              {TERMINAL_SOURCE === 'server' && !serverRecord?.data ? (
                <p className="py-4 text-xs text-amber-dim">
                  {serverRecord === undefined ? t('terminalScreen:server.asking') : serverRefusal(serverRecord.failure, { market: '' })}
                </p>
              ) : trades.length === 0 ? (
                <p className="py-4 text-xs text-amber-dim">{t('profile.noTrades')}</p>
              ) : (
                <ul className="mt-1 text-xs">
                  {trades.slice(0, 14).map((tr) => (
                    <li key={tr.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 border-b border-line/60 py-1.5 tabular-nums last:border-b-0">
                      <span className="text-amber-faint">{new Date(tr.closedAt).toISOString().slice(5, 16).replace('T', ' ')}</span>
                      <span className="min-w-0 truncate">
                        {tr.marketId} · {t(`profile.side.${tr.side}`)} {fmtLeverage(tr.leverage, currentLang())} · <span className="text-amber-dim">{t(`profile.mode.${tr.mode}`)}</span>
                        {tr.reason === 'liquidation' ? <span className="text-ember">{t('profile.liquidated')}</span> : null}
                      </span>
                      <span className={printedTone(fmtSignedUsd(tr.pnlNet, currentLang()))}>
                        {fmtSignedUsd(tr.pnlNet, currentLang())} <span className={`hidden sm:inline ${printedTone(fmtPct(tr.pnlPct, currentLang()))}`}>· {fmtPct(tr.pnlPct, currentLang())}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-4">
            <div ref={cardRef} className="rounded-lg border-2 border-amber/70 bg-linear-to-b from-panel-2 to-ink p-4 shadow-[0_0_48px_-14px_rgba(255,176,0,0.45)]">
              <div className="flex items-center justify-between text-[9px] tracking-[0.3em] text-amber-dim">
                <span>{t('card.title')}</span>
                <Info id="profile.card" />
              </div>
              <div className="mt-3 flex items-center gap-3">
                {keyboard && <KeyboardIcon tier={keyboard.tier} size={40} />}
                <div className="min-w-0">
                  <p className="truncate font-bold text-amber">{wallet?.handle ?? <GuestName />}</p>
                  <p className="text-[10px] text-amber-dim">{t(`card.scope.${filter}`)}</p>
                </div>
              </div>
              <p className={`mt-3 font-forge text-4xl font-bold tabular-nums ${printedTone(fmtSignedUsd(stats.net, currentLang()))}`}>{fmtSignedUsd(stats.net, currentLang())}</p>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div>
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('card.trades')}</dt>
                  <dd className="text-amber">{fmtInt(stats.n, currentLang())}</dd>
                </div>
                <div>
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('card.winRate')}</dt>
                  <dd className="text-amber">{fmtPercent(stats.winRate, currentLang())}</dd>
                </div>
                <div>
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('card.best')}</dt>
                  <dd className="text-amber">{stats.best ? fmtPct(stats.best.pnlPct, currentLang()) : '—'}</dd>
                </div>
              </dl>
              <p className="mt-3 font-mono text-[10px] text-amber-faint">
                {t(signatureLine.key, { key: signatureLine.keyId })}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={!hasServerCard} onPointerDown={() => void verifyAll()} className="pressable rounded-md bg-amber px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-40">
                  {t('card.verify')}
                </button>
                <button type="button" disabled={!tamperTarget} onPointerDown={() => void tamperTest()} className="pressable rounded-md border border-line px-3 py-1.5 text-xs text-amber disabled:opacity-40">
                  {t('card.tamper')}
                </button>
              </div>
              {verdict && (
                <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`mt-2 text-xs ${verdict.ok === verdict.total ? 'text-data' : 'text-ember'}`}>
                  {verdict.ok === verdict.total ? '✓' : '✕'} {t('card.verdict', { ok: verdict.ok, total: verdict.total, ms: fmtNum(verdict.ms, currentLang(), 1) })}
                </motion.p>
              )}
              {tamper && (
                <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`mt-2 text-xs ${tamper.ok ? 'text-data' : 'text-ember'}`}>
                  {t('card.tamperResult', { from: fmtSignedUsd(tamper.from, currentLang()), to: fmtSignedUsd(tamper.to, currentLang()) })} {tamper.ok ? t('card.stillValid') : t('card.fails')}
                </motion.p>
              )}
            </div>

            <section className="rounded-lg border border-line bg-panel p-3 text-xs">
              <p className="flex items-center gap-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
                {t('kesimKayit:baslik')} <Info id="craft.cutoff" />
              </p>
              {!cutoffHistory?.data ? (
                <ServerLine answer={cutoffHistory} className="mt-2 text-amber-dim" />
              ) : (
              <dl className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
                <div>
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('kesimKayit:keys')}</dt>
                  <dd className="text-amber">{fmtKeys(keysEarned, currentLang())}</dd>
                </div>
                <div>
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('kesimKayit:h2o')}</dt>
                  <dd className="text-amber">{t('kesimKayit:h2oDeger', { p1: fmtAmount(h2oEarned, currentLang(), 2) })}</dd>
                </div>
                <div>
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('kesimKayit:gold')}</dt>
                  <dd className="text-amber">{t('kesimKayit:goldDeger', { p1: fmtAmount(goldEarned, currentLang(), 2) })}</dd>
                </div>
                <div className="col-span-3">
                  <dt className="text-[9px] tracking-[0.15em] text-amber-dim">{t('kesimKayit:enIyi')}</dt>
                  <dd className="text-amber">
                    {bestLine?.rank != null ? `#${fmtInt(bestLine.rank, currentLang())} · ${cutoffLaneLabel(bestLine.lane, bestLine.label)}` : t('kesimKayit:yok')}
                  </dd>
                </div>
              </dl>
              )}
              {cutoffs.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-line pt-2">
                  {cutoffs.slice(0, 6).map((c) => (
                    <li key={c.windowStart} className="flex justify-between gap-2 tabular-nums">
                      <span className="text-amber-dim">{new Date(c.cutoffAt).toISOString().slice(0, 10)}</span>
                      <span className="min-w-0 truncate text-right">{rewardSummary({ totalKey: c.totalKeyUnits, h2o: c.h2o, gold: c.goldPaid })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <LegalSection />
          </aside>
        </div>
      </main>
    </div>
  )
}

// The first-launch notice again, and the published Terms of Use and Privacy Policy (iOS settings, RN `SettingsScreen`
// "Privacy and Policies"). The notice's name is the server's own title; the pages are the server's (`legal.route.ts`).
// X151-web: then the in-app Open Source Licenses page (RN SettingsScreen › legal.licenses).
const LEGAL_PAGES = ['terms', 'privacy'] as const

function LegalSection() {
  const { t, i18n } = useTranslation('account')
  const lang = i18n.language === 'tr' ? 'tr' : 'en'
  useLegal((s) => s.server[lang])
  const row = 'pressable flex w-full items-center justify-between gap-2 py-1.5 text-left text-amber'
  return (
    <section className="rounded-lg border border-line bg-panel p-3 text-xs" data-testid="profile-legal">
      <p className="text-[10px] tracking-[0.25em] text-amber-dim">{t('legal.title')}</p>
      <ul className="mt-2 divide-y divide-line">
        <li>
          <button type="button" className={row} onClick={() => legal.reopen(lang)}>
            <span className="min-w-0 truncate">{legal.text(lang).firstLaunch.title}</span>
            <span aria-hidden="true" className="text-amber-dim">›</span>
          </button>
        </li>
        {LEGAL_PAGES.map((page) => (
          <li key={page}>
            <a className={row} href={legalPageUrl(page, lang)} target="_blank" rel="noopener noreferrer">
              <span className="min-w-0 truncate">{t(`legal.${page}`)}</span>
              <span aria-hidden="true" className="text-amber-dim">↗</span>
            </a>
          </li>
        ))}
        <li>
          <Link className={row} to="/licenses">
            <span className="min-w-0 truncate">{t('legal.licenses')}</span>
            <span aria-hidden="true" className="text-amber-dim">›</span>
          </Link>
        </li>
      </ul>
    </section>
  )
}

// X108 (X76-W C7): the hero and the PnL card hold a name (iOS draws the server's username there). A guest has none on
// the web, so the identity word stands as a name: first letter capital, the catalog byte unchanged (plan §0.3: a guest
// from the gate on).
function GuestName() {
  const { t } = useTranslation('account')
  return <span lang={currentLang()} className="inline-block first-letter:uppercase">{t('profile.guest')}</span>
}
