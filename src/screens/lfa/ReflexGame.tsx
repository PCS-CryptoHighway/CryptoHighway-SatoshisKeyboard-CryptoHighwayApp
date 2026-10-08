import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from '../../i18n'
import { useEffect, useRef, useState } from 'react'
import { RARITY_COLOR } from '../../components/cosmetics/CosmeticGlyph'
import { Info } from '../../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { clock } from '../../core/clock'
import { fmtInt, fmtMultiplier, fmtNum } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'
import { seedHash } from '@ch/sk-core/rules/hash'
import {
  LFA_AFFIXES,
  LFA_BASE_BY_ID,
  REFLEX,
  TARGET_CODES,
  comboMultiplier,
  dropChance,
  loadoutEffects,
  type LfaAffixId,
  type LfaBaseId,
  type LfaDrop,
} from '@ch/sk-core/rules/lfa'
import type { LaserLedger, LaserResult, LaserStart, LfkItem } from '../../api/m4'
import { finishLaser, startLaser, useLfkMe, useM4Own, whyKey, type M4Answer, type M4Fail } from '../../store/sunucu/m4'
import { lfaLoadout, useGame, type LfaRun } from '../../store/store'
import { LaserRun, type LaserLoadoutItem, type LaserSummary } from './laserRun'
import { itemName } from './LfaItems'
import { palette } from '../../theme/palette'
import { currentLang } from '../../i18n/lang'

type Hud = { left: number; score: number; combo: number; windowPct: number; hits: number; misses: number }
type Pop = { id: number; x: number; y: number; text: string; tone: 'hit' | 'drop' | 'bad' }
type Beam = { id: number; x: number; y: number }

// One item slot as the power keys show it, from a local item or one on the game account.
type Slot = { id: string; activeId: string; activeName: string; label: string }

// Where the run's numbers come from. A server run is replayed by the game server, which alone decides the result;
// a local run counts in this browser only (no session, or the server did not start one: `note` says why).
type Live = { run: LaserRun; t0: number; slots: (Slot | null)[]; server: LaserStart | null; note: M4Fail | null; localId: string }
type Outcome =
  | { kind: 'local'; run: LfaRun; note: M4Fail | null }
  | { kind: 'sending'; preview: LaserSummary }
  | { kind: 'server'; res: LaserResult }
  | { kind: 'void'; preview: LaserSummary; code: string }
  | { kind: 'unsent'; preview: LaserSummary; fail: M4Fail; runId: string; ledger: LaserLedger }

const IDLE_HUD: Hud = { left: REFLEX.runMs, score: 0, combo: 0, windowPct: 0, hits: 0, misses: 0 }
const DIGITS = ['Digit1', 'Digit2', 'Digit3']

function serverStats(it: LfkItem): LaserLoadoutItem | null {
  if (!(it.baseId in LFA_BASE_BY_ID) || !(it.affix in LFA_AFFIXES)) return null
  return { id: it.id, baseId: it.baseId as LfaBaseId, rarity: it.rarity, plus: it.plus, roll: it.roll, affix: it.affix as LfaAffixId, affixRoll: it.affixRoll }
}

const serverSlot = (it: LfkItem): Slot => ({ id: it.id, activeId: it.active.id, activeName: it.active.name, label: `${it.name}${it.plus > 0 ? ` +${it.plus}` : ''}` })

// The reflex half of LFA: laser targets burn on the keycaps; hit them before they fade.
export function ReflexGame({ onFocus }: { onFocus: () => void }) {
  const { t } = useTranslation('lfk')
  const tier = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId)?.tier ?? 'standard')
  const loadoutIds = useGame((s) => s.lfa.loadout)
  const items = useGame((s) => s.lfa.items)
  const own = useM4Own()
  const lfk = useLfkMe()
  const kbRef = useRef<KeyboardApi>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const liveRef = useRef<Live | null>(null)
  const timers = useRef(new Set<number>())
  const seq = useRef(0)
  const mounted = useRef(true)
  const [phase, setPhase] = useState<'idle' | 'countdown' | 'live' | 'done'>('idle')
  const [count, setCount] = useState(3)
  const [waiting, setWaiting] = useState(false)
  const [hud, setHud] = useState<Hud>(IDLE_HUD)
  const [rolls, setRolls] = useState(0)
  const [pops, setPops] = useState<Pop[]>([])
  const [beams, setBeams] = useState<Beam[]>([])
  const [banner, setBanner] = useState<{ id: number; text: string; color: string } | null>(null)
  const [used, setUsed] = useState<string[]>([])
  const [runSlots, setRunSlots] = useState<(Slot | null)[] | null>(null)
  const [runNote, setRunNote] = useState<{ server: LaserStart | null; note: M4Fail | null } | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  // With a game account the slots are the account's items; without one, this browser's.
  const localSlots: (Slot | null)[] = loadoutIds.map((id) => {
    const it = items.find((i) => i.id === id)
    if (!it) return null
    const active = LFA_BASE_BY_ID[it.baseId].active
    return { id: it.id, activeId: active.id, activeName: active.name, label: itemName(it) }
  })
  const accountSlots: (Slot | null)[] | null = own && lfk ? [0, 1, 2].map((k) => (lfk.loadout[k] ? serverSlot(lfk.loadout[k]!) : null)) : null
  const slots = runSlots ?? accountSlots ?? localSlots

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id)
      fn()
    }, ms)
    timers.current.add(id)
  }

  const keyCenter = (code: string): { x: number; y: number } | null => {
    const el = kbRef.current?.keyElement(code)
    const wrap = wrapRef.current
    if (!el || !wrap) return null
    const r = el.getBoundingClientRect()
    const w = wrap.getBoundingClientRect()
    return { x: r.left - w.left + r.width / 2, y: r.top - w.top + r.height / 2 }
  }

  const pop = (code: string, text: string, tone: Pop['tone']) => {
    const c = keyCenter(code)
    if (!c) return
    const id = ++seq.current
    setPops((p) => [...p.slice(-5), { id, x: c.x, y: c.y, text, tone }])
    later(() => setPops((p) => p.filter((x) => x.id !== id)), 700)
  }

  const say = (text: string, color = palette.accent) => {
    const id = ++seq.current
    setBanner({ id, text, color })
    later(() => setBanner((b) => (b?.id === id ? null : b)), 1_600)
  }

  const clearKeys = () => {
    for (const code of TARGET_CODES) kbRef.current?.keyElement(code)?.classList.remove('target', 'hit', 'faded')
  }

  const burst = (code: string, kind: 'keycap' | 'spark', count: number, scale: number) => {
    const c = keyCenter(code)
    const box = wrapRef.current?.getBoundingClientRect()
    if (c && box) emit(kind, box.left + c.x, box.top + c.y, count, scale)
  }

  // A drop roll as the run made it. Locally the item or gold is granted now; on a server run it is the preview of
  // what the server's replay will grant (the same seed, the same roll).
  const onDrop = (drop: LfaDrop, code: string | null, server: boolean): number => {
    if (drop.kind === 'none') {
      say(t('reflex.banner.noDrop', { combo: liveRef.current?.run.combo ?? 0, pct: Math.round(drop.chance * 100) }))
      return 0
    }
    if (code) burst(code, 'keycap', 40, 1.3)
    if (server) {
      if (drop.kind === 'item') {
        play('rarity', { gain: 0.7, rate: drop.rarity === 'relic' ? 1.35 : drop.rarity === 'epic' ? 1.2 : 1 })
        say(t('banner.drop', { item: LFA_BASE_BY_ID[drop.baseId].name, rarity: RARITY_LABEL[drop.rarity] }), RARITY_COLOR[drop.rarity])
      } else {
        play('chime', { gain: 0.5 })
        say(t('banner.dropGold', { gold: fmtInt(drop.gold, currentLang()) }))
      }
      return 1
    }
    const grant = useGame.getState().grantLfaDrop(drop, 'reflex', clock.now())
    if (grant.item) {
      play('rarity', { gain: 0.7, rate: grant.item.rarity === 'relic' ? 1.35 : grant.item.rarity === 'epic' ? 1.2 : 1 })
      say(t('banner.drop', { item: itemName(grant.item), rarity: RARITY_LABEL[grant.item.rarity] }), RARITY_COLOR[grant.item.rarity])
    } else {
      play('chime', { gain: 0.5 })
      say(t('banner.dropGold', { gold: fmtInt(grant.gold, currentLang()) }))
    }
    return 1
  }

  const send = async (runId: string, ledger: LaserLedger, preview: LaserSummary) => {
    setOutcome({ kind: 'sending', preview })
    const r: M4Answer<LaserResult> = await finishLaser(runId, ledger)
    if (!mounted.current) return
    if (r.ok) {
      setOutcome({ kind: 'server', res: r.data })
      if (r.data.grade === 'S' || r.data.grade === 'A') play('chime', { gain: 0.8 })
    } else if (r.code === 'LASER_REPLAY_MISMATCH') {
      setOutcome({ kind: 'void', preview, code: r.code })
      play('hiss', { gain: 0.5 })
    } else {
      setOutcome({ kind: 'unsent', preview, fail: r, runId, ledger })
    }
  }

  const finish = () => {
    const live = liveRef.current
    if (!live) return
    liveRef.current = null
    clearKeys()
    kbRef.current?.setHeat(0)
    const { ledger, summary } = live.run.finish()
    setPhase('done')
    setHud((h) => ({ ...h, left: 0, windowPct: 0 }))
    if (live.server) {
      play('thock', { gain: 0.6 })
      void send(live.server.runId, ledger, summary)
      return
    }
    const run = useGame.getState().finishReflexRun({
      id: live.localId,
      score: summary.points,
      maxCombo: summary.maxCombo,
      hits: summary.hits,
      misses: summary.misses,
      wrong: summary.wrong,
      avgReactionRatio: summary.avgReactionRatio,
      drops: summary.drops.filter((d) => d.kind !== 'none').length,
      pouchGold: summary.pouchGold,
      now: clock.now(),
    })
    setOutcome({ kind: 'local', run, note: live.note })
    if (run.grade === 'S' || run.grade === 'A') {
      play('chime', { gain: 0.8 })
      const box = kbRef.current?.element()?.getBoundingClientRect()
      if (box) emit('keycap', box.left + box.width / 2, box.top + box.height / 2, 70, 1.4)
    } else {
      play('thock', { gain: 0.6 })
    }
  }

  const activate = (slot: number) => {
    const live = liveRef.current
    const it = live?.slots[slot]
    if (!live || !it) return
    const r = live.run.power(it.id, performance.now() - live.t0)
    if (r === 'focus-only') {
      say(t('reflex.banner.focusOnly', { item: 'LOCK-ON' }), palette.accentDim)
      return
    }
    if (r !== 'fired') return
    setUsed([...live.run.used])
    play('whoosh', { gain: 0.55 })
    say(it.activeName.toUpperCase(), palette.data)
  }

  const press = (code: string) => {
    const live = liveRef.current
    if (!live) return
    if (live.run.press(code, performance.now() - live.t0) !== 'wrong') return
    pop(code, t('reflex.pop.wrongKey'), 'bad')
    play('clang', { gain: 0.2, rate: 1.9 })
    const wrap = wrapRef.current
    if (wrap) {
      wrap.classList.remove('animate-shake')
      void wrap.offsetWidth
      wrap.classList.add('animate-shake')
    }
  }

  // The run itself: on the game server's seed when it started one, else this browser's.
  const begin = async (ask: Promise<M4Answer<LaserStart>> | null) => {
    let server: LaserStart | null = null
    let note: M4Fail | null = null
    if (ask) {
      setWaiting(true)
      const r = await ask
      setWaiting(false)
      if (r.ok) server = r.data
      else note = r
    }
    if (!mounted.current) return
    const g = useGame.getState()
    const localId = `reflex-${Date.now()}`
    let loadout: LaserLoadoutItem[]
    let runSlotsNow: (Slot | null)[]
    if (server) {
      loadout = server.loadout.map(serverStats).filter((x): x is LaserLoadoutItem => x != null)
      runSlotsNow = [0, 1, 2].map((k) => (server!.loadout[k] ? serverSlot(server!.loadout[k]!) : null))
    } else {
      const gear = lfaLoadout(g.lfa)
      loadout = g.lfa.loadout.map((sid) => gear.find((x) => x.id === sid)).filter((x): x is (typeof gear)[number] => x != null)
      runSlotsNow = g.lfa.loadout.map((sid) => {
        const it = gear.find((x) => x.id === sid)
        if (!it) return null
        const active = LFA_BASE_BY_ID[it.baseId].active
        return { id: it.id, activeId: active.id, activeName: active.name, label: itemName(it) }
      })
    }
    let lastHit: string | null = null
    let tierSeen = 0
    const run = new LaserRun(
      server
        ? { seed: server.seed, runId: server.runId, targetSeed: server.targetSeed, loadout, forceFirstItem: (lfk?.items.length ?? 1) === 0 }
        : { seed: g.worldSeed, runId: localId, targetSeed: seedHash(`${g.worldSeed}:${localId}`), loadout, forceFirstItem: !g.lfa.firstDropDone, forceRelic: g.forceLfaRelic },
      {
        spawn: (tg) => {
          const el = kbRef.current?.keyElement(tg.code) as SVGElement | null
          if (el) {
            el.classList.remove('target', 'hit', 'faded')
            void el.getBoundingClientRect()
            el.style.setProperty('--life', `${Math.round(tg.life)}ms`)
            el.classList.add('target')
          }
          play('target', { gain: 0.2, rate: 0.9 + Math.random() * 0.2 })
          const c = keyCenter(tg.code)
          if (c) {
            const id = ++seq.current
            setBeams((b) => [...b.slice(-3), { id, x: c.x, y: c.y }])
            later(() => setBeams((b) => b.filter((x) => x.id !== id)), 260)
          }
        },
        fade: (tg) => {
          const el = kbRef.current?.keyElement(tg.code)
          el?.classList.remove('target')
          el?.classList.add('faded')
          later(() => el?.classList.remove('faded'), 260)
          play('hiss', { gain: 0.1, rate: 1.7 })
          pop(tg.code, t('reflex.pop.faded'), 'bad')
        },
        comboBreak: (lost, saved) => {
          if (saved) {
            say(t('reflex.banner.comboSaved', { item: 'COOL HEAD' }), palette.data)
            play('stamp', { gain: 0.5 })
            return
          }
          kbRef.current?.setHeat(0)
          if (lost >= 5) {
            say(t('reflex.banner.comboBroken', { n: fmtInt(lost, currentLang()) }), palette.ember)
            play('hiss', { gain: 0.35 })
          }
        },
        hit: (tg, points) => {
          lastHit = tg.code
          const combo = liveRef.current?.run.combo ?? 0
          const el = kbRef.current?.keyElement(tg.code)
          el?.classList.remove('target')
          el?.classList.add('hit')
          later(() => el?.classList.remove('hit'), 140)
          kbRef.current?.setHeat(Math.min(1, combo / 25))
          play('zap', { gain: 0.45, rate: 1 + Math.min(combo, REFLEX.comboCap) / 80 })
          burst(tg.code, 'spark', 8 + Math.min(30, combo), 0.7 + Math.min(combo, 40) / 60)
          pop(tg.code, `+${fmtInt(points, currentLang())}`, 'hit')
          // A new tier of 10: the keyboard pulses; the roll (if any is left) follows in drop().
          const tierNow = Math.floor(combo / REFLEX.dropEvery)
          if (tierNow > tierSeen) {
            tierSeen = tierNow
            kbRef.current?.pulse()
            if ((liveRef.current?.run.rolls ?? 0) >= REFLEX.maxRolls) say(t('reflex.banner.combo', { combo }))
          }
        },
        drop: (drop) => void onDrop(drop, lastHit, server != null),
      },
    )
    liveRef.current = { run, t0: performance.now(), slots: runSlotsNow, server, note, localId }
    setRunSlots(runSlotsNow)
    setRunNote({ server, note })
    play('wake', { gain: 0.5 })
    setPhase('live')
  }

  const start = () => {
    if (phase === 'countdown' || phase === 'live') return
    setOutcome(null)
    setUsed([])
    setRolls(0)
    setHud(IDLE_HUD)
    setRunSlots(null)
    setRunNote(null)
    setPhase('countdown')
    setCount(3)
    // The game server's seed is asked for while the countdown runs.
    const ask = own ? startLaser() : null
    play('tick', { gain: 0.5 })
    later(() => {
      setCount(2)
      play('tick', { gain: 0.5 })
    }, 600)
    later(() => {
      setCount(1)
      play('tick', { gain: 0.5, rate: 1.2 })
    }, 1_200)
    later(() => void begin(ask), 1_800)
  }

  // The run loop: the run advances to this frame's moment; the HUD follows.
  useEffect(() => {
    if (phase !== 'live') return
    let raf = 0
    let lastHud = 0
    const loop = (now: number) => {
      const live = liveRef.current
      if (!live) return
      const elapsed = now - live.t0
      if (!live.run.advance(elapsed)) {
        finish()
        return
      }
      if (now - lastHud > 50) {
        lastHud = now
        const r = live.run
        setRolls(r.rolls)
        setHud({ left: REFLEX.runMs - elapsed, score: r.score, combo: r.combo, windowPct: r.combo > 0 ? Math.max(0, Math.min(1, (r.windowEnd - elapsed) / r.windowMax)) : 0, hits: r.hits, misses: r.misses + r.wrong })
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      const slot = DIGITS.indexOf(e.code)
      if (slot >= 0) {
        e.preventDefault()
        activate(slot)
        return
      }
      if (!TARGET_CODES.includes(e.code)) return
      e.preventDefault()
      press(e.code)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
    }
  }, [phase])

  // Space or Enter starts a run from the start or result screen.
  useEffect(() => {
    if (phase !== 'idle' && phase !== 'done') return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.tagName === 'BUTTON')) return
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, own])

  useEffect(() => {
    const pending = timers.current
    mounted.current = true
    return () => {
      mounted.current = false
      liveRef.current = null
      for (const id of pending) window.clearTimeout(id)
      pending.clear()
      clearKeys()
    }
  }, [])

  // A run rolls the first time its combo reaches 10, 20, 30 and 40, so the next roll follows the rolls already made.
  const nextTier = (Math.min(REFLEX.maxRolls - 1, rolls) + 1) * REFLEX.dropEvery
  const rollsLeft = REFLEX.maxRolls - rolls
  const effects = liveRef.current?.run.effects ?? loadoutEffects((own && lfk ? lfk.loadout.map(serverStats) : lfaLoadout(useGame.getState().lfa)).filter((x): x is LaserLoadoutItem => x != null))

  const done = phase === 'done' && outcome
  const shown = done
    ? outcome.kind === 'local'
      ? { grade: outcome.run.grade, score: outcome.run.score, combo: outcome.run.maxCombo, hits: outcome.run.hits, misses: outcome.run.misses, gold: outcome.run.gold, drops: outcome.run.drops }
      : outcome.kind === 'server'
        ? { grade: outcome.res.grade, score: outcome.res.points, combo: outcome.res.maxCombo, hits: outcome.res.hits, misses: outcome.res.misses + outcome.res.wrong, gold: outcome.res.gold, drops: outcome.res.drops.filter((d) => d.kind !== 'none').length }
        : { grade: outcome.kind === 'void' ? '—' : outcome.preview.grade, score: outcome.preview.points, combo: outcome.preview.maxCombo, hits: outcome.preview.hits, misses: outcome.preview.misses + outcome.preview.wrong, gold: null, drops: 0 }
    : null

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div>
          <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('reflex.time')}</p>
          <p className={`text-2xl font-bold tabular-nums ${phase === 'live' && hud.left < 5_000 ? 'text-ember' : 'text-amber'}`}>{fmtNum(Math.max(0, hud.left) / 1000, currentLang(), 1)}</p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('reflex.score')} <Info id="lfa.reflex" />
          </p>
          <p className="text-2xl font-bold tabular-nums text-amber">{fmtInt(hud.score, currentLang())}</p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('reflex.combo')} <Info id="lfa.combo" />
          </p>
          <p className={`text-2xl font-bold tabular-nums ${hud.combo >= 10 ? 'glow text-amber' : 'text-amber'}`}>
            {fmtMultiplier(hud.combo, currentLang(), { min: 0, max: 0 })} <span className="text-xs text-amber-dim">{fmtMultiplier(comboMultiplier(hud.combo), currentLang(), { min: 1, max: 1 })}</span>
          </p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('reflex.nextRoll')} <Info id="lfa.drops" />
          </p>
          <p className="text-sm font-bold tabular-nums text-amber">
            {rollsLeft > 0 ? t('reflex.nextRollValue', { tier: nextTier, pct: Math.round(dropChance(nextTier, effects.dropPct) * 100) }) : t('reflex.rollsDone')}
          </p>
          <p className="text-[10px] tabular-nums text-amber-dim">
            {t('reflex.hitsMissed', { hits: hud.hits, misses: hud.misses })}
          </p>
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel-2" aria-hidden="true">
        <div className={`h-full rounded-full ${hud.windowPct < 0.3 ? 'bg-ember' : 'bg-amber'}`} style={{ width: `${hud.windowPct * 100}%` }} />
      </div>

      <div
        ref={wrapRef}
        data-no-info-press
        // On a phone the keyboard is shorter than the start and result cards: the box grows while one is shown.
        className={`relative mt-3 ${phase !== 'live' ? 'min-h-[360px] sm:min-h-0' : ''}`}
        onPointerDown={(e) => {
          if (phase !== 'live') return
          const code = kbRef.current?.codeFromTarget(e.target)
          if (!code) return
          const slot = DIGITS.indexOf(code)
          if (slot >= 0) activate(slot)
          else if (TARGET_CODES.includes(code)) press(code)
        }}
      >
        <KeyboardArt ref={kbRef} tier={tier} awake={phase === 'live'} alive={false} />
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {beams.map((b) => (
            <line key={b.id} x1="0" y1="0" x2={b.x} y2={b.y} stroke={palette.beam} strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          ))}
        </svg>
        <AnimatePresence>
          {pops.map((p) => (
            <motion.span
              key={p.id}
              initial={{ x: p.x, y: p.y - 10, opacity: 1 }}
              animate={{ y: p.y - 44, opacity: 0 }}
              transition={{ duration: 0.65, ease: 'easeOut' }}
              className={`pointer-events-none absolute left-0 top-0 -translate-x-1/2 whitespace-nowrap text-sm font-bold tabular-nums ${p.tone === 'bad' ? 'text-ember' : 'glow text-amber'}`}
            >
              {p.text}
            </motion.span>
          ))}
        </AnimatePresence>
        {banner && (
          <motion.p key={banner.id} initial={{ scale: 1.25, opacity: 0.5 }} animate={{ scale: 1, opacity: 1 }} className="pointer-events-none absolute inset-x-0 top-1 text-center text-sm font-bold tracking-[0.2em]" style={{ color: banner.color }}>
            {banner.text}
          </motion.p>
        )}
        {phase !== 'live' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl bg-ink/90 p-4 text-center">
            {phase === 'countdown' && (
              <>
                <motion.p key={count} initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="glow font-forge text-6xl font-bold text-amber">
                  {count}
                </motion.p>
                {waiting && <p className="text-[11px] text-amber-dim">{t('m4:connecting')}</p>}
              </>
            )}
            {phase === 'idle' && (
              <>
                <p className="font-forge text-2xl font-bold text-amber sm:text-3xl">{t('reflex.idle.title')}</p>
                <p className="max-w-[46ch] text-xs text-amber/85">{t('reflex.idle.body')}</p>
                <button type="button" onPointerDown={start} className="pressable mt-1 rounded-md bg-amber px-5 py-2 font-bold tracking-[0.15em] text-ink">
                  {t('reflex.start')}
                </button>
                <p className="flex items-center gap-1.5 text-[10px] text-amber-dim">
                  {t('reflex.orSpace')} <Info id="lfa.reflex" />
                </p>
              </>
            )}
            {done && shown && (
              <>
                <p className="text-[10px] tracking-[0.3em] text-amber-dim">{t('reflex.runOver')}</p>
                <motion.p initial={{ scale: 2, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }} className={`glow font-forge text-7xl font-bold ${outcome.kind === 'sending' || outcome.kind === 'void' || shown.grade === 'C' ? 'text-amber-dim' : 'text-amber'}`}>
                  {shown.grade}
                </motion.p>
                <p className="flex items-center gap-1.5 text-sm tabular-nums">
                  {t('reflex.resultLine', { score: fmtInt(shown.score, currentLang()), combo: shown.combo, hits: shown.hits, misses: shown.misses })} <Info id="lfa.grade" />
                </p>
                {shown.gold != null && (
                  <p className="text-sm tabular-nums text-amber">
                    {t('result.gold', { gold: shown.gold })}{shown.drops > 0 ? ` · ${t(shown.drops === 1 ? 'result.drop' : 'result.drops', { n: shown.drops })}` : ''}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  {outcome.kind === 'unsent' && (
                    <button type="button" onPointerDown={() => void send(outcome.runId, outcome.ledger, outcome.preview)} className="pressable rounded-md border border-amber px-4 py-2 font-bold tracking-[0.12em] text-amber">
                      {t('m4:retry')}
                    </button>
                  )}
                  {outcome.kind !== 'sending' && (
                    <button type="button" onPointerDown={start} className="pressable rounded-md bg-amber px-4 py-2 font-bold tracking-[0.12em] text-ink">
                      {t('reflex.again')}
                    </button>
                  )}
                  <button type="button" onPointerDown={onFocus} className="pressable rounded-md border border-amber px-4 py-2 font-bold tracking-[0.12em] text-amber">
                    {t('reflex.toFocus')}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {phase === 'idle' && <p className="mt-2 text-[10px] text-amber-faint">{own ? t('m4:preview') : t('m4:source.local')}</p>}
      {done && (
        <p className={`mt-2 text-[11px] ${outcome.kind === 'void' || outcome.kind === 'unsent' ? 'text-ember' : 'text-amber-dim'}`}>
          {outcome.kind === 'local'
            ? outcome.note
              ? t('m4:laser.notStarted', { why: t(whyKey(outcome.note)) })
              : t('m4:source.local')
            : outcome.kind === 'sending'
              ? t('m4:laser.sending')
              : outcome.kind === 'server'
                ? t('m4:laser.counted')
                : outcome.kind === 'void'
                  ? t('m4:laser.void', { reason: outcome.code })
                  : t('m4:laser.notSent', { why: t(whyKey(outcome.fail)) })}
        </p>
      )}
      {phase === 'live' && runNote?.server?.resumed && <p className="mt-2 text-[10px] text-amber-dim">{t('m4:laser.resumed')}</p>}
      <p className="mt-3 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
        {t('reflex.powers')} <Info id="lfa.powers" />
      </p>
      <div className="mt-1 grid grid-cols-3 gap-2 text-[11px]">
        {[0, 1, 2].map((slot) => {
          const it = slots[slot] ?? null
          const spent = it != null && used.includes(it.id)
          return (
            <button
              key={slot}
              type="button"
              disabled={!it || phase !== 'live' || spent}
              onPointerDown={() => activate(slot)}
              className={`rounded-md border px-2 py-1.5 text-left disabled:cursor-default ${spent ? 'border-line opacity-40' : it ? 'border-amber-dim' : 'border-dashed border-line'}`}
            >
              <span className="flex items-center gap-1.5">
                <kbd className="rounded-sm border border-amber-dim px-1 font-mono text-[10px] text-amber">{slot + 1}</kbd>
                <b className="truncate text-amber">{it ? it.activeName : t('items.emptySlot')}</b>
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-amber-dim">{it ? it.label : t('reflex.itemsDrop')}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
