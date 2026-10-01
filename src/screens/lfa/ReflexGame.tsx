import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from '../../i18n'
import { useEffect, useRef, useState } from 'react'
import { RARITY_COLOR } from '../../components/cosmetics/CosmeticGlyph'
import { Info } from '../../components/info/Info'
import { KeyboardArt, type KeyboardApi } from '../../components/keyboard/KeyboardArt'
import { clock } from '../../core/clock'
import { fmtInt } from '@ch/sk-core/core/format'
import { play } from '../../fx/audio'
import { emit } from '../../fx/particles'
import { RARITY_LABEL } from '@ch/sk-core/rules/cosmetics'
import { seedHash } from '@ch/sk-core/rules/hash'
import {
  LFA_BASE_BY_ID,
  REFLEX,
  TARGET_CODES,
  comboMultiplier,
  comboWindowMs,
  dropChance,
  hitPoints,
  loadoutEffects,
  maxTargetsAt,
  rollDrop,
  targetCode,
  targetLifeMs,
  type LfaEffects,
} from '@ch/sk-core/rules/lfa'
import { lfaLoadout, useGame, type LfaItem, type LfaRun } from '../../store/store'
import { itemName } from './LfaItems'
import { palette } from '../../theme/palette'

type Target = { code: string; bornAt: number; life: number }

type Run = {
  id: string
  seed: number
  startedAt: number
  targets: Target[]
  nextSpawnAt: number
  spawnIndex: number
  combo: number
  maxCombo: number
  windowMax: number
  windowEnd: number
  score: number
  hits: number
  misses: number
  wrong: number
  reactionSum: number
  rolls: number
  drops: number
  pouchGold: number
  dropTier: number
  slowUntil: number
  overcharge: number
  lucky: boolean
  shield: boolean
  used: string[]
  effects: LfaEffects
  loadout: LfaItem[]
}

type Hud = { left: number; score: number; combo: number; windowPct: number; hits: number; misses: number }
type Pop = { id: number; x: number; y: number; text: string; tone: 'hit' | 'drop' | 'bad' }
type Beam = { id: number; x: number; y: number }

const IDLE_HUD: Hud = { left: REFLEX.runMs, score: 0, combo: 0, windowPct: 0, hits: 0, misses: 0 }
const DIGITS = ['Digit1', 'Digit2', 'Digit3']

// The reflex half of LFA: laser targets burn on the keycaps; hit them before they fade.
export function ReflexGame({ onFocus }: { onFocus: () => void }) {
  const { t } = useTranslation('lfk')
  const tier = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId)?.tier ?? 'standard')
  const loadoutIds = useGame((s) => s.lfa.loadout)
  const items = useGame((s) => s.lfa.items)
  const kbRef = useRef<KeyboardApi>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const runRef = useRef<Run | null>(null)
  const timers = useRef(new Set<number>())
  const seq = useRef(0)
  const [phase, setPhase] = useState<'idle' | 'countdown' | 'live' | 'done'>('idle')
  const [count, setCount] = useState(3)
  const [hud, setHud] = useState<Hud>(IDLE_HUD)
  const [rolls, setRolls] = useState(0)
  const [pops, setPops] = useState<Pop[]>([])
  const [beams, setBeams] = useState<Beam[]>([])
  const [banner, setBanner] = useState<{ id: number; text: string; color: string } | null>(null)
  const [used, setUsed] = useState<string[]>([])
  const [result, setResult] = useState<LfaRun | null>(null)

  const loadout = loadoutIds.map((id) => items.find((i) => i.id === id) ?? null)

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

  const breakCombo = (r: Run, t: number) => {
    if (r.combo === 0) return
    if (r.shield) {
      r.shield = false
      r.windowEnd = t + r.windowMax
      say('COOL HEAD · COMBO SAVED', palette.data)
      play('stamp', { gain: 0.5 })
      return
    }
    const lost = r.combo
    r.combo = 0
    r.windowMax = comboWindowMs(0, r.effects.windowMs)
    kbRef.current?.setHeat(0)
    if (lost >= 5) {
      say(`COMBO ${lost} BROKEN`, palette.ember)
      play('hiss', { gain: 0.35 })
    }
  }

  const rollForDrop = (r: Run, code: string) => {
    const g = useGame.getState()
    const force = g.forceLfaRelic ? 'relic' : g.lfa.firstDropDone ? null : 'item'
    const drop = rollDrop({ seed: g.worldSeed, runId: r.id, index: r.rolls++, combo: r.combo, bonusPct: r.effects.dropPct + (r.lucky ? 100 : 0), force })
    r.lucky = false
    if (drop.kind === 'none') {
      say(t('reflex.banner.noDrop', { combo: r.combo, pct: Math.round(drop.chance * 100) }))
      return
    }
    const grant = g.grantLfaDrop(drop, 'reflex', clock.now())
    r.drops += 1
    const c = keyCenter(code)
    const box = wrapRef.current?.getBoundingClientRect()
    if (c && box) emit('keycap', box.left + c.x, box.top + c.y, 40, 1.3)
    if (grant.item) {
      play('rarity', { gain: 0.7, rate: grant.item.rarity === 'relic' ? 1.35 : grant.item.rarity === 'epic' ? 1.2 : 1 })
      say(t('banner.drop', { item: itemName(grant.item), rarity: RARITY_LABEL[grant.item.rarity] }), RARITY_COLOR[grant.item.rarity])
    } else {
      r.pouchGold += grant.gold
      play('chime', { gain: 0.5 })
      say(t('banner.dropGold', { gold: fmtInt(grant.gold) }))
    }
  }

  const hit = (r: Run, code: string, at: number): boolean => {
    const i = r.targets.findIndex((x) => x.code === code)
    if (i < 0) return false
    const tg = r.targets[i]!
    r.targets.splice(i, 1)
    const reaction = at - tg.bornAt
    r.combo += r.overcharge > 0 ? 2 : 1
    if (r.overcharge > 0) r.overcharge -= 1
    r.maxCombo = Math.max(r.maxCombo, r.combo)
    r.hits += 1
    r.reactionSum += Math.min(1, reaction / tg.life)
    const points = hitPoints(r.combo, reaction, tg.life, r.effects.pointsPct)
    r.score += points
    r.windowMax = comboWindowMs(r.combo, r.effects.windowMs)
    r.windowEnd = at + r.windowMax / (1 - r.effects.drainPct / 100)
    const el = kbRef.current?.keyElement(code)
    el?.classList.remove('target')
    el?.classList.add('hit')
    later(() => el?.classList.remove('hit'), 140)
    kbRef.current?.setHeat(Math.min(1, r.combo / 25))
    play('zap', { gain: 0.45, rate: 1 + Math.min(r.combo, REFLEX.comboCap) / 80 })
    const c = keyCenter(code)
    const box = wrapRef.current?.getBoundingClientRect()
    if (c && box) emit('spark', box.left + c.x, box.top + c.y, 8 + Math.min(30, r.combo), 0.7 + Math.min(r.combo, 40) / 60)
    pop(code, `+${fmtInt(points)}`, 'hit')
    const tier = Math.floor(r.combo / REFLEX.dropEvery)
    if (tier > r.dropTier) {
      r.dropTier = tier
      kbRef.current?.pulse()
      if (r.rolls < REFLEX.maxRolls) rollForDrop(r, code)
      else say(t('reflex.banner.combo', { combo: r.combo }))
    }
    return true
  }

  const spawn = (r: Run, t: number) => {
    const code = targetCode(r.seed, r.spawnIndex++, r.targets.map((x) => x.code))
    const life = targetLifeMs(t - r.startedAt, r.effects.lifePct) * (t < r.slowUntil ? 2 : 1)
    r.targets.push({ code, bornAt: t, life })
    r.nextSpawnAt = t + REFLEX.gapMs
    const el = kbRef.current?.keyElement(code) as SVGElement | null
    if (el) {
      el.classList.remove('target', 'hit', 'faded')
      void el.getBoundingClientRect()
      el.style.setProperty('--life', `${Math.round(life)}ms`)
      el.classList.add('target')
    }
    play('target', { gain: 0.2, rate: 0.9 + Math.random() * 0.2 })
    const c = keyCenter(code)
    if (c) {
      const id = ++seq.current
      setBeams((b) => [...b.slice(-3), { id, x: c.x, y: c.y }])
      later(() => setBeams((b) => b.filter((x) => x.id !== id)), 260)
    }
  }

  const fade = (r: Run, tg: Target) => {
    r.targets = r.targets.filter((x) => x !== tg)
    r.misses += 1
    r.windowEnd -= REFLEX.missPenaltyMs
    const el = kbRef.current?.keyElement(tg.code)
    el?.classList.remove('target')
    el?.classList.add('faded')
    later(() => el?.classList.remove('faded'), 260)
    play('hiss', { gain: 0.1, rate: 1.7 })
    pop(tg.code, t('reflex.pop.faded'), 'bad')
  }

  const finish = () => {
    const r = runRef.current
    if (!r) return
    runRef.current = null
    clearKeys()
    kbRef.current?.setHeat(0)
    const run = useGame.getState().finishReflexRun({
      id: r.id,
      score: r.score,
      maxCombo: r.maxCombo,
      hits: r.hits,
      misses: r.misses,
      wrong: r.wrong,
      avgReactionRatio: r.hits > 0 ? r.reactionSum / r.hits : 1,
      drops: r.drops,
      pouchGold: r.pouchGold,
      now: clock.now(),
    })
    setResult(run)
    setPhase('done')
    setHud((h) => ({ ...h, left: 0, windowPct: 0 }))
    if (run.grade === 'S' || run.grade === 'A') {
      play('chime', { gain: 0.8 })
      const box = kbRef.current?.element()?.getBoundingClientRect()
      if (box) emit('keycap', box.left + box.width / 2, box.top + box.height / 2, 70, 1.4)
    } else {
      play('thock', { gain: 0.6 })
    }
  }

  const activate = (slot: number) => {
    const r = runRef.current
    const it = r?.loadout[slot]
    if (!r || !it || r.used.includes(it.id)) return
    const active = LFA_BASE_BY_ID[it.baseId].active
    if (active.id === 'lock-on') {
      say('LOCK-ON WORKS IN FOCUS SESSIONS', palette.accentDim)
      return
    }
    const t = performance.now()
    r.used.push(it.id)
    setUsed([...r.used])
    if (active.id === 'slow-glow') r.slowUntil = t + active.durationMs
    else if (active.id === 'overcharge') r.overcharge = 8
    else if (active.id === 'lucky-strike') r.lucky = true
    else r.shield = true
    play('whoosh', { gain: 0.55 })
    say(active.name.toUpperCase(), palette.data)
  }

  const press = (code: string) => {
    const r = runRef.current
    if (!r) return
    const at = performance.now()
    if (hit(r, code, at)) return
    r.wrong += 1
    breakCombo(r, at)
    pop(code, t('reflex.pop.wrongKey'), 'bad')
    play('clang', { gain: 0.2, rate: 1.9 })
    const wrap = wrapRef.current
    if (wrap) {
      wrap.classList.remove('animate-shake')
      void wrap.offsetWidth
      wrap.classList.add('animate-shake')
    }
  }

  const start = () => {
    if (phase === 'countdown' || phase === 'live') return
    setResult(null)
    setUsed([])
    setRolls(0)
    setHud(IDLE_HUD)
    setPhase('countdown')
    setCount(3)
    play('tick', { gain: 0.5 })
    later(() => {
      setCount(2)
      play('tick', { gain: 0.5 })
    }, 600)
    later(() => {
      setCount(1)
      play('tick', { gain: 0.5, rate: 1.2 })
    }, 1_200)
    later(() => {
      const g = useGame.getState()
      const gear = lfaLoadout(g.lfa)
      const effects = loadoutEffects(gear)
      const id = `reflex-${Date.now()}`
      const t = performance.now()
      runRef.current = {
        id,
        seed: seedHash(`${g.worldSeed}:${id}`),
        startedAt: t,
        targets: [],
        nextSpawnAt: t + 250,
        spawnIndex: 0,
        combo: 0,
        maxCombo: 0,
        windowMax: comboWindowMs(0, effects.windowMs),
        windowEnd: t,
        score: 0,
        hits: 0,
        misses: 0,
        wrong: 0,
        reactionSum: 0,
        rolls: 0,
        drops: 0,
        pouchGold: 0,
        dropTier: 0,
        slowUntil: 0,
        overcharge: 0,
        lucky: false,
        shield: false,
        used: [],
        effects,
        loadout: g.lfa.loadout.map((sid) => gear.find((x) => x.id === sid)).filter((x): x is LfaItem => x != null),
      }
      play('wake', { gain: 0.5 })
      setPhase('live')
    }, 1_800)
  }

  // The run loop: fades, the combo window, new targets and the HUD, once a frame.
  useEffect(() => {
    if (phase !== 'live') return
    let raf = 0
    let lastHud = 0
    const loop = (t: number) => {
      const r = runRef.current
      if (!r) return
      const elapsed = t - r.startedAt
      if (elapsed >= REFLEX.runMs) {
        finish()
        return
      }
      for (const tg of [...r.targets]) if (t - tg.bornAt >= tg.life) fade(r, tg)
      if (r.combo > 0 && t >= r.windowEnd) breakCombo(r, t)
      if (r.targets.length < maxTargetsAt(elapsed) && t >= r.nextSpawnAt) spawn(r, t)
      if (t - lastHud > 50) {
        lastHud = t
        setRolls(r.rolls)
        setHud({ left: REFLEX.runMs - elapsed, score: r.score, combo: r.combo, windowPct: r.combo > 0 ? Math.max(0, Math.min(1, (r.windowEnd - t) / r.windowMax)) : 0, hits: r.hits, misses: r.misses + r.wrong })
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
  }, [phase])

  useEffect(() => {
    const pending = timers.current
    return () => {
      runRef.current = null
      for (const id of pending) window.clearTimeout(id)
      pending.clear()
      clearKeys()
    }
  }, [])

  // A run rolls the first time its combo reaches 10, 20, 30 and 40, so the next roll follows the rolls already made.
  const nextTier = (Math.min(REFLEX.maxRolls - 1, rolls) + 1) * REFLEX.dropEvery
  const rollsLeft = REFLEX.maxRolls - rolls
  const effects = loadoutEffects(loadout.filter((x): x is LfaItem => x != null))

  return (
    <section className="rounded-lg border border-line bg-panel p-3">
      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div>
          <p className="text-[10px] tracking-[0.2em] text-amber-dim">{t('reflex.time')}</p>
          <p className={`text-2xl font-bold tabular-nums ${phase === 'live' && hud.left < 5_000 ? 'text-ember' : 'text-amber'}`}>{(Math.max(0, hud.left) / 1000).toFixed(1)}</p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('reflex.score')} <Info id="lfa.reflex" />
          </p>
          <p className="text-2xl font-bold tabular-nums text-amber">{fmtInt(hud.score)}</p>
        </div>
        <div>
          <p className="flex items-center gap-1 text-[10px] tracking-[0.2em] text-amber-dim">
            {t('reflex.combo')} <Info id="lfa.combo" />
          </p>
          <p className={`text-2xl font-bold tabular-nums ${hud.combo >= 10 ? 'glow text-amber' : 'text-amber'}`}>
            ×{hud.combo} <span className="text-xs text-amber-dim">{comboMultiplier(hud.combo).toFixed(1)}x</span>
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
        className="relative mt-3"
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
              <motion.p key={count} initial={{ scale: 1.8, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} className="glow font-forge text-6xl font-bold text-amber">
                {count}
              </motion.p>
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
            {phase === 'done' && result && (
              <>
                <p className="text-[10px] tracking-[0.3em] text-amber-dim">{t('reflex.runOver')}</p>
                <motion.p initial={{ scale: 2, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }} className={`glow font-forge text-7xl font-bold ${result.grade === 'S' ? 'text-amber' : result.grade === 'C' ? 'text-amber-dim' : 'text-amber'}`}>
                  {result.grade}
                </motion.p>
                <p className="flex items-center gap-1.5 text-sm tabular-nums">
                  {t('reflex.resultLine', { score: fmtInt(result.score), combo: result.maxCombo, hits: result.hits, misses: result.misses })} <Info id="lfa.grade" />
                </p>
                <p className="text-sm tabular-nums text-amber">
                  {t('result.gold', { gold: result.gold })}{result.drops > 0 ? ` · ${t(result.drops === 1 ? 'result.drop' : 'result.drops', { n: result.drops })}` : ''}
                </p>
                <div className="mt-1 flex flex-wrap justify-center gap-2">
                  <button type="button" onPointerDown={start} className="pressable rounded-md bg-amber px-4 py-2 font-bold tracking-[0.12em] text-ink">
                    {t('reflex.again')}
                  </button>
                  <button type="button" onPointerDown={onFocus} className="pressable rounded-md border border-amber px-4 py-2 font-bold tracking-[0.12em] text-amber">
                    {t('reflex.toFocus')}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[10px] tracking-[0.2em] text-amber-dim">
        {t('reflex.powers')} <Info id="lfa.powers" />
      </p>
      <div className="mt-1 grid grid-cols-3 gap-2 text-[11px]">
        {loadout.map((it, slot) => {
          const active = it ? LFA_BASE_BY_ID[it.baseId].active : null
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
                <b className="truncate text-amber">{active ? active.name : t('items.emptySlot')}</b>
              </span>
              <span className="mt-0.5 block truncate text-[10px] text-amber-dim">{it ? itemName(it) : t('reflex.itemsDrop')}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
