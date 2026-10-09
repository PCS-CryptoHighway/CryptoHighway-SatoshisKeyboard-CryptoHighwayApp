import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { pushToast } from '../../components/fx/toastStore'
import { TransformCinematic, type Cinematic } from '../../components/fx/TransformCinematic'
import { Info } from '../../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { MasterArt } from '../../components/keyboard/MasterArt'
import { play, unlockAudio } from '../../fx/audio'
import { i18n as i18nGlobal, t as tGlobal, useTranslation } from '../../i18n'
import { emit } from '../../fx/particles'
import { fmtLeverage, keyboardName, leverageOf, tierName } from '@ch/sk-core/rules/keyboard'
import { saidByServer, type ApiResult } from '../../api/client'
import type { ForgeLogEntry, ForgePreview, SkKeyboard } from '../../api/ekonomi'
import { hotStreak, strikeForge, type Answer } from '../../store/sunucu/ekonomi'
import { useForgeSelection } from './forgeSelection'
import { blockerLine } from './Recipe'
import { orsEngelKey } from './orsEngel'
import { alpha, palette } from '../../theme/palette'
import { currentLang } from '../../i18n/lang'
import { fmtNum } from '@ch/sk-core/core/format'

const HIT_TIMES = [0, 230, 460]
const RESOLVE_MS = 720

type Stamp = { key: number; success: boolean; text: string }

function HammerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
      <path d="M3 8.5 9.5 2l4 4-2 2 9 9-3 3-9-9-2 2z" fill="currentColor" />
    </svg>
  )
}

// The Server's rule codes whose line needs no number (engel.rules engelMetni, byte for byte in the forge catalog).
// MASTER_LEVEL and MASTER_TIER carry a level or a tier: the refusal's own words say them (details.en / details.tr);
// without them the Server catalog `ors` names the blocker without the number.
const PLAIN_BLOCKERS = ['TRIAL', 'MAX', 'MASTER_MISSING', 'LEGEND_LOST'] as const
const WORDED_BLOCKERS = ['MASTER_LEVEL', 'MASTER_TIER'] as const

// A blocker refusal carries the Server's own sentence in both languages (forge.service engelHatasi: { blocker, en, tr },
// KARAR 85); the words count only for the code they name.
export function serverWords(r: Extract<ApiResult<unknown>, { ok: false }>, lang: string): string | null {
  return r.details?.blocker === r.code ? saidByServer(r, lang) : null
}

// A refused strike, in one honest line. The refusal's own Server words come first, for every code that carries them
// (KARAR 85: fresher than the preview, which may have been read before the balances moved). Without them: the preview's
// Server sentence when it is the same code, else the web's catalog copy of engelMetni, else the Server catalog `ors`
// (a NO_* code has no web copy, KARAR 83). A raced strike ({ blocker } without words) lands here too.
export function strikeRefusal(r: Extract<ApiResult<unknown>, { ok: false }>, pre: ForgePreview | null, lang: string): string {
  const said = serverWords(r, lang)
  if (said) return said
  if (pre && r.code && r.code === pre.blocker) return blockerLine(pre, lang) ?? r.code
  if (r.code && (WORDED_BLOCKERS as readonly string[]).includes(r.code)) return String(i18nGlobal.t(orsEngelKey(r.code), { lng: lang }))
  if (r.code && (PLAIN_BLOCKERS as readonly string[]).includes(r.code)) return tGlobal(`forge:strike.refused.${r.code}`)
  if (r.code === 'NO_GOLD' || r.code === 'NO_FUNDS' || r.code === 'NO_COPY_SCROLL' || r.code === 'NO_BOOST_SCROLL' || r.code === 'NO_KEYS') return String(i18nGlobal.t(orsEngelKey(r.code), { lng: lang }))
  // S2-k: the server's own blocker codes for the identical-item material; a raced strike answers one of them with
  // "nothing was spent".
  if (r.code === 'MATERIAL_REQUIRED' || r.code === 'MATERIAL_NOT_IDENTICAL' || r.code === 'MATERIAL_IN_USE' || r.code === 'STRIKE_ID_REUSED') return tGlobal(`forge:strike.refused.${r.code}`)
  if (r.code === 'ACCOUNT_REQUIRED') return tGlobal('account:server.accountRequired')
  if (r.reason === 'offline') return tGlobal('forge:strike.offline')
  if (r.reason === 'signed-out') return tGlobal('account:server.signedOut')
  if (r.reason === 'closed') return tGlobal('account:server.closed')
  if (r.reason === 'malformed') return tGlobal('account:server.malformed')
  return tGlobal('account:server.refused', { code: r.code ?? r.reason })
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, ms)))

// The anvil: three hammer hits while the server rolls, then the server's result (never a local roll).
export function Anvil({ item, kind, preview, log }: { item: SkKeyboard | null; kind: 'master' | 'keyboard'; preview: Answer<ForgePreview> | undefined; log: ForgeLogEntry[] | null }) {
  const { t, i18n } = useTranslation('forge')
  const boost = useForgeSelection((s) => s.boost)
  const material = useForgeSelection((s) => s.material)
  const kbRef = useRef<KeyboardApi>(null)
  const artRef = useRef<HTMLDivElement>(null)
  const [striking, setStriking] = useState(false)
  const [stamp, setStamp] = useState<Stamp | null>(null)
  const [cine, setCine] = useState<Cinematic | null>(null)
  const pre = preview?.data ?? null
  const step = pre?.step ?? null
  const hot = hotStreak(log)
  const itemId = item?.id

  // A stamp belongs to the item it was struck on.
  useEffect(() => {
    setStamp(null)
  }, [itemId, kind])

  const sparks = (count: number, power: number) => {
    const r = artRef.current?.getBoundingClientRect()
    if (r) emit('spark', r.left + r.width / 2, r.top + r.height * 0.55, count, power)
  }

  const shake = () => {
    const el = artRef.current
    if (!el) return
    el.classList.remove('animate-shake')
    void el.offsetWidth
    el.classList.add('animate-shake')
  }

  const strike = async () => {
    if (striking || !item || !pre || !step || step.type === 'max') return
    if (pre.blocker) {
      pushToast({ tone: 'risk', title: blockerLine(pre, i18n.language) ?? pre.blocker })
      play('tick', { gain: 0.4 })
      return
    }
    unlockAudio()
    setStriking(true)
    setStamp(null)
    const started = performance.now()
    const request = strikeForge(item.id, boost, kind === 'master' ? 'copy' : material)
    HIT_TIMES.forEach((at, i) =>
      window.setTimeout(() => {
        play('hammer', { gain: 0.9, rate: 0.96 + i * 0.04 })
        sparks(18 + i * 8, 1 + i * 0.2)
        shake()
        kbRef.current?.pulse()
      }, at),
    )
    const res = await request
    await wait(RESOLVE_MS - (performance.now() - started))
    if (!res.ok) {
      pushToast({ tone: 'risk', title: strikeRefusal(res, pre, i18n.language) })
      setStriking(false)
      return
    }
    const e = res.data.log
    if (e.success && e.fromTier !== e.toTier) {
      setCine({ kind, from: e.fromTier, to: e.toTier, minted: null })
    } else if (e.success) {
      setStamp({ key: Date.now(), success: true, text: `+${e.toPlus}` })
      play('stamp', { gain: 1 })
      play('chime', { gain: 0.5 })
      sparks(50, 1.5)
      if (hot + 1 >= 3) play('fire', { gain: 0.5 })
    } else {
      setStamp({ key: Date.now(), success: false, text: t('anvil.stamp.fail') })
      play('hiss', { gain: 0.6 })
      const r = artRef.current?.getBoundingClientRect()
      if (r) emit('steam', r.left + r.width / 2, r.top + r.height * 0.4, 22, 1)
    }
    window.setTimeout(() => setStriking(false), 450)
  }

  if (!item) {
    return <section className="flex min-h-[420px] items-center justify-center rounded-lg border-2 border-line bg-panel-2 text-sm text-amber-dim">{t('anvil.empty')}</section>
  }

  const heat = Math.min(1, hot / 6)
  const title = kind === 'master' ? t('anvil.masterTitle', { tier: tierName(item.tier), plus: item.plus }) : keyboardName(item.tier, item.plus)
  const chance = pre?.chanceBps ?? null

  return (
    <section className="relative flex min-h-[420px] flex-col items-center overflow-hidden rounded-lg border-2 border-line bg-panel-2 px-4 pb-4 pt-3">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 transition-opacity duration-700"
        style={{ background: `radial-gradient(ellipse at 50% 100%, ${alpha(palette.fire, Number((0.16 + heat * 0.34).toFixed(2)))}, transparent 70%)` }}
      />
      <div className="relative flex w-full items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-forge text-base font-bold text-amber sm:text-lg">{title}</h2>
          <p className="flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('anvil.meta', { source: t('anvil.source.inGame'), season: item.season, serial: item.serial })} <Info id="inventory.serial" />
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hot >= 2 && (
            <span className="flex items-center gap-1 text-[11px] font-bold tracking-[0.2em] text-ember">
              <span className="animate-flicker">{t('anvil.hot', { hot })}</span>
              <Info id="forge.hot" />
            </span>
          )}
          <Info id="forge.transform" />
        </div>
      </div>

      <div ref={artRef} className={`relative ${kind === 'master' ? 'mt-3 w-[min(220px,60vw)]' : 'mt-5 w-full max-w-[560px]'}`}>
        {kind === 'master' ? <MasterArt tier={item.tier} /> : <KeyboardArt ref={kbRef} tier={item.tier} legend={item.legend} />}
        <AnimatePresence>
          {stamp && (
            <motion.div
              key={stamp.key}
              initial={{ scale: 2.4, opacity: 0, rotate: -14 }}
              animate={{ scale: 1, opacity: 1, rotate: -8 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 600, damping: 18 }}
              className={`pointer-events-none absolute inset-0 flex items-center justify-center font-forge font-bold ${stamp.success ? 'glow text-7xl text-amber' : 'text-2xl text-data'}`}
            >
              {stamp.text}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative mt-3 text-center">
        <div className="font-forge text-6xl font-bold leading-none text-amber">+{item.plus}</div>
        <div className="mt-1 text-xs tracking-[0.2em] text-amber-dim">
          {tierName(item.tier).toUpperCase()}
          {kind === 'keyboard' ? ` · ${fmtLeverage(item.leverage, currentLang())}` : ''}
        </div>
        <div className="mt-1 text-[11px] text-amber">
          {step?.type === 'level' && step.to
            ? kind === 'keyboard'
              ? t('anvil.next.levelLeverage', { plus: step.to.plus, leverage: fmtLeverage(leverageOf(step.to.tier, step.to.plus), currentLang()) })
              : t('anvil.next.level', { plus: step.to.plus })
            : step?.type === 'transform' && step.to
              ? t('anvil.next.transform', { tier: tierName(step.to.tier) })
              : step?.type === 'max'
                ? t('anvil.next.max')
                : ''}
        </div>
      </div>

      <motion.button
        type="button"
        whileTap={{ y: 4 }}
        disabled={striking || !pre || pre.blocker != null || step?.type === 'max'}
        onPointerDown={() => void strike()}
        className="relative mt-4 flex items-center gap-3 rounded-lg border-2 border-amber bg-amber/10 px-8 py-3 font-forge text-xl font-bold tracking-[0.2em] text-amber shadow-[0_7px_0_var(--color-key-shadow)] disabled:opacity-40"
      >
        <HammerIcon />
        {step?.type === 'transform' ? t('anvil.transform') : t('anvil.strike')}
      </motion.button>
      {chance != null && (
        <p className="relative mt-2 text-[11px] text-amber-dim">
          {t('anvil.chance', { chance: fmtNum(chance / 100, currentLang(), chance % 100 ? 1 : 0), boost: boost ? t('anvil.boost.on') : t('anvil.boost.off') })}
        </p>
      )}

      <TransformCinematic cine={cine} onDone={() => setCine(null)} />
    </section>
  )
}
