import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { MARKET_BY_ID } from '@ch/sk-core/config/markets'
import { BEATS, type BeatId } from '@ch/sk-core/config/onboarding-beats'
import { SCENES, type SceneId } from '@ch/sk-core/config/scenes'
import { fmtDuration } from '@ch/sk-core/core/format'
import { markPosition } from '@ch/sk-core/rules/perps'
import { closeWithFeedback } from '../store/engine'
import { clock } from '../core/clock'
import { latencyStats } from '../core/input-latency'
import { audioLatencyMs, setMuted } from '../fx/audio'
import { jumpToBeat } from '../screens/onboarding/jump'
import { useOnboarding } from '../screens/onboarding/onboarding'
import { simWorkerStatus } from '../sim/bridge'
import { nextCutoffAt } from '@ch/sk-core/rules/competition'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { rivalHandle } from '@ch/sk-core/rules/legend'
import { MANIP_BY_ID } from '@ch/sk-core/rules/manip-market'
import { askAgent, demoWatchAlert } from '../store/agentRuntime'
import { chatBurst } from '../store/chatRuntime'
import { runCutoff } from '../store/cutoff'
import { forceWhaleLiquidation } from '../store/perpsFlow'
import { getQuote } from '../store/prices'
import { useRealTx } from '../store/realTx'
import { useGame } from '../store/store'
import { feedTokens, findTokenDef, tokenStateAt } from '../store/tokens'

function Btn({ onClick, children, active = false }: { onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      onPointerDown={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      // The presenter panel is written in English only (scene names, speeds, jumps).
      lang="en"
      className={`rounded-sm border px-2 py-1 text-[11px] uppercase tracking-wider transition-colors ${
        active ? 'border-amber bg-amber text-ink' : 'border-line text-amber hover:border-amber-dim'
      }`}
    >
      {children}
    </button>
  )
}

// Rows of the first 30 minutes the presenter can jump to.
const TRIAL_JUMPS = [
  { id: 'm0', min: 0, label: '0:00 · Trial Paragon', to: '/terminal' },
  { id: 'm2', min: 2, label: '2:00 · First forge', to: '/forge' },
  { id: 'm4', min: 4, label: '4:00 · Starter pack', to: '/packs' },
  { id: 'm6', min: 6, label: '6:00 · Terminal with trial Paragon', to: '/terminal' },
  { id: 'm9', min: 9, label: '9:00 · A quick Merge Fall', to: '/merge-fall' },
  { id: 'm10', min: 9 + 55 / 60, label: '9:55 · Trial Ancient unlocks', to: '/terminal' },
  { id: 'm11', min: 10.5, label: '10:30 · PvP duel', to: '/arena/duel' },
  { id: 'm14', min: 14, label: '14:00 · Laser Focus Again', to: '/lfk' },
  { id: 'm17', min: 17, label: '17:00 · Taste Craft', to: '/terminal' },
  { id: 'm20', min: 19 + 55 / 60, label: '19:55 · Trial Legendary unlocks', to: '/terminal' },
  { id: 'm21', min: 21, label: '21:00 · Manipulation mode', to: '/launch' },
  { id: 'm24', min: 24, label: '24:00 · Countdown to the cutoff', to: '/leaderboards' },
  { id: 'm25', min: 25, label: '25:00 · Battle royale lobby', to: '/arena/royale' },
  { id: 'm27', min: 27, label: '27:00 · Satoshi’s Keyboard', to: '/legend' },
  { id: 'm29', min: 29.5, label: '29:30 · Trial ends in 0:30', to: '/terminal' },
] as const

// Hidden presenter dock: Option+Shift+D or ?presenter=1. Never visible to viewers otherwise.
export function PresenterPanel() {
  const open = useGame((s) => s.presenterOpen)
  const audioOn = useGame((s) => s.audioOn)
  const infoMode = useGame((s) => s.infoMode)
  const forceRelic = useGame((s) => s.forceRelic)
  const forceTop = useGame((s) => s.forceCutoffTop)
  const botProtected = useGame((s) => s.legend.botProtected)
  const usForced = useGame((s) => s.usMarketForced)
  const jackpotNext = useGame((s) => s.forceArcadeJackpot)
  const manipSelected = useGame((s) => s.manipSelected)
  const lfaRelic = useGame((s) => s.forceLfaRelic)
  const primalNext = useGame((s) => s.forceMergePrimal)
  const spikeUntil = useGame((s) => s.mergeVolSpikeUntil)
  const royaleFast = useGame((s) => s.arena.royale?.intervalMs === 10_000)
  const beat = useOnboarding((s) => s.beat)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const [, setTick] = useState(0)
  const [scene, setScene] = useState<SceneId | null>(null)

  useEffect(() => {
    if (!open) return
    const timer = window.setInterval(() => setTick((n) => n + 1), 500)
    return () => window.clearInterval(timer)
  }, [open])

  useEffect(() => {
    setMuted(!audioOn)
  }, [audioOn])

  if (!open) return null

  const stats = latencyStats()
  const sim = simWorkerStatus()
  const speed = clock.speed()
  const gameTime = new Date(clock.now()).toISOString().slice(11, 19)
  const trialStart = useGame.getState().trialStartedAt
  const trialMinute = trialStart == null ? 'not started' : `minute ${Math.max(0, Math.floor((clock.now() - trialStart) / 60_000))}`

  const jump = async (target: BeatId) => {
    if (pathname !== '/') {
      useOnboarding.getState().patch({ replay: true })
      await navigate({ to: '/' })
    }
    window.setTimeout(() => jumpToBeat(target), 80)
  }

  const replayMinute = () => {
    useOnboarding.getState().reset()
    useOnboarding.getState().patch({ replay: true })
    void navigate({ to: '/' })
  }

  const jumpTrial = (id: string) => {
    const row = TRIAL_JUMPS.find((j) => j.id === id)
    if (!row) return
    const now = clock.now()
    const game = useGame.getState()
    if (!game.wallet) game.connectWallet('passkey', now)
    game.setOnboardingDone(true)
    game.setTrialStart(now - row.min * 60_000, now)
    void navigate({ to: row.to })
  }

  const resolveEvents = () => {
    const now = clock.now()
    const game = useGame.getState()
    for (const m of game.eventMarkets) {
      if (m.resolved) continue
      if (m.line) {
        const q = getQuote(m.line.symbol)
        if (q) game.resolveEventMarket(m.id, q.price > m.line.price, q.price, now)
      } else if (m.simulatedYes != null) {
        game.resolveEventMarket(m.id, m.simulatedYes, null, now)
      }
    }
  }

  // The launch to push: the one open on the launchpad, or the newest crowd launch that still can be.
  const launchTarget = (kind: 'rug' | 'whale'): string | null => {
    const g = useGame.getState()
    const now = clock.now()
    const handle = g.wallet?.handle ?? 'you'
    const usable = (id: string | null): string | null => {
      const def = id ? findTokenDef(g.worldSeed, id, g.manip.launches) : null
      if (!def || def.launchedAt > now || (kind === 'rug' && def.you)) return null
      const st = tokenStateAt(g.worldSeed, def, now, g.manip.tokenTrades, handle, g.manip.forced)
      if (kind === 'rug') return st.ruggedAt == null && st.devTokens > 0 ? def.id : null
      return st.graduatedAt == null ? def.id : null
    }
    return usable(g.launchSelected) ?? feedTokens(g.worldSeed, now, g.manip.launches).map((d) => usable(d.id)).find((id) => id != null) ?? null
  }

  const pushLaunch = (kind: 'rug' | 'whale') => {
    const id = launchTarget(kind)
    if (!id) return
    // Put it on screen, so the graduation or the rug gets its moment.
    useGame.getState().selectLaunch(id)
    useGame.getState().forceTokenFlow(kind, id, clock.now())
    if (pathname !== '/launch') void navigate({ to: '/launch' })
  }

  // The player's open position hits its liquidation price right now.
  const forceLiquidation = () => {
    const pos = useGame.getState().positions[0]
    if (!pos) return
    const now = clock.now()
    const q = getQuote(MARKET_BY_ID[pos.marketId].symbol)
    const mark = markPosition(pos, q?.price ?? pos.entryPrice, now)
    closeWithFeedback(pos, mark.liqPrice, now, 'liquidation')
  }

  // One click sets the world up and opens the right screen.
  const runScene = async (id: SceneId) => {
    setScene(id)
    const now = clock.now()
    // A scene starts on a clean screen: whatever cinematic is open gets dismissed first.
    const open = useGame.getState()
    open.dismissCutoffShow()
    open.dismissTrialUnlock()
    open.dismissTrialEnd()
    open.dismissThroneShow()
    open.showManip(null)
    if (id === 'wake') {
      replayMinute()
      return
    }
    if (!useGame.getState().wallet) useGame.getState().connectWallet('passkey', now)
    useGame.getState().setOnboardingDone(true)
    if (id === 'floor') {
      const g = useGame.getState()
      if (g.trialStartedAt == null) g.setTrialStart(now - 6 * 60_000, now)
      if (g.balances.gold < 50) g.buyDemoGold(500)
      g.setTerminalMode('fun')
      g.setAgentPanel('fun', true)
      g.setWatches(['SOL'])
      await navigate({ to: '/terminal' })
      window.setTimeout(() => {
        askAgent('brief sol', (to) => void navigate({ to }))
        chatBurst()
        forceWhaleLiquidation('SOL')
      }, 900)
      return
    }
    if (id === 'ranked') {
      const g = useGame.getState()
      const own = g.keyboards.find((k) => k.trialEndsAt == null)
      if (own) g.equip(own.id)
      g.setTerminalMode('ranked')
      g.markCraftIntroSeen()
      g.setForceCutoffTop(true)
      await navigate({ to: '/terminal' })
      clock.jump(Math.max(0, nextCutoffAt(useGame.getState().competition.windowStart) - clock.now() - 10_000))
      return
    }
    if (id === 'launch') {
      await navigate({ to: '/launch' })
      window.setTimeout(() => pushLaunch('whale'), 700)
      return
    }
    const game = useGame.getState()
    if (!game.arena.royale || game.arena.royale.finished) game.joinRoyale(clock.now())
    useGame.getState().startRoyaleNow(clock.now())
    useGame.getState().setRoyaleFast(true, clock.now())
    await navigate({ to: '/arena/royale' })
  }

  const rivalClaims = () => {
    const now = clock.now()
    const rival = rivalHandle(useGame.getState().worldSeed, now)
    if (rival) useGame.getState().loseThrone(rival, 1 + Math.floor(Math.random() * 400), now)
  }

  return (
    <aside
      data-presenter
      className="fixed right-3 top-14 z-[70] max-h-[calc(100vh-4rem)] w-[290px] overflow-y-auto rounded-md border border-line bg-panel/95 p-3 font-mono text-[11px] text-amber shadow-2xl backdrop-blur"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="tracking-[0.25em] text-amber-dim">PRESENTER</span>
        <button type="button" onPointerDown={() => useGame.getState().togglePresenter()} className="text-amber-dim hover:text-amber">
          ✕
        </button>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Scenes</div>
        <div className="flex flex-wrap gap-1">
          {SCENES.map((s) => (
            <Btn key={s.id} active={scene === s.id} onClick={() => void runScene(s.id)}>
              {s.label}
            </Btn>
          ))}
        </div>
        {scene != null && <div className="text-[10px] leading-snug text-amber-faint">{SCENES.find((s) => s.id === scene)?.note}</div>}
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">First minute · now {beat}</div>
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) void jump(e.target.value as BeatId)
          }}
          className="w-full rounded-sm border border-line bg-panel-2 px-2 py-1 text-amber"
        >
          <option value="">Jump to beat…</option>
          {BEATS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-1 pt-1">
          <Btn onClick={replayMinute}>Replay first minute</Btn>
          <Btn onClick={() => void navigate({ to: '/terminal' })}>Terminal</Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">First 30 minutes · {trialMinute}</div>
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) jumpTrial(e.target.value)
          }}
          className="w-full rounded-sm border border-line bg-panel-2 px-2 py-1 text-amber"
        >
          <option value="">Jump to minute…</option>
          {TRIAL_JUMPS.map((j) => (
            <option key={j.id} value={j.id}>
              {j.label}
            </option>
          ))}
        </select>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Time · game {gameTime} UTC</div>
        <div className="flex flex-wrap gap-1">
          {[1, 10, 60, 600].map((s) => (
            <Btn key={s} active={speed === s} onClick={() => clock.setSpeed(s)}>
              {s}x
            </Btn>
          ))}
          <Btn onClick={() => clock.jump(60_000)}>+1m</Btn>
          <Btn onClick={() => clock.jump(600_000)}>+10m</Btn>
          <Btn onClick={() => clock.jump(3_600_000)}>+1h</Btn>
          <Btn onClick={() => clock.reset()}>Real</Btn>
        </div>
        <div className="text-[10px] tabular-nums text-amber-faint">
          a day passes in {fmtDuration(86_400_000 / speed)} · cutoff in {fmtDuration(nextCutoffAt(useGame.getState().competition.windowStart) - clock.now())}
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Response</div>
        <div className="tabular-nums">
          input → next frame p50 {stats.p50.toFixed(1)} ms · p95 {stats.p95.toFixed(1)} ms ({stats.count})
        </div>
        <div className="tabular-nums">audio output ≈ {audioLatencyMs().toFixed(1)} ms</div>
        <div className="tabular-nums">
          engine worker {sim.ready ? 'ready' : 'starting'} · round trip {Number.isNaN(sim.rttMs) ? '—' : `${sim.rttMs.toFixed(1)} ms`}
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Arcade and events</div>
        <div className="flex flex-wrap gap-1">
          <Btn active={usForced} onClick={() => useGame.getState().setUsMarketForced(!usForced)}>
            US exchange open
          </Btn>
          <Btn active={jackpotNext} onClick={() => useGame.getState().setForceArcadeJackpot(!jackpotNext)}>
            Next round: jackpot
          </Btn>
          <Btn onClick={resolveEvents}>Resolve events now</Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Manipulation mode · {MANIP_BY_ID[manipSelected].short}</div>
        <div className="flex flex-wrap gap-1">
          <Btn onClick={() => useGame.getState().pushManipImpact('pump', clock.now())}>Pump</Btn>
          <Btn onClick={() => useGame.getState().pushManipImpact('dump', clock.now())}>Dump</Btn>
          <Btn onClick={() => useGame.getState().pushManipImpact('whale-buy', clock.now())}>Whale buys</Btn>
          <Btn onClick={() => useGame.getState().pushManipImpact('whale-sell', clock.now())}>Whale sells</Btn>
          <Btn onClick={() => pushLaunch('whale')}>Whale graduates a launch</Btn>
          <Btn onClick={() => pushLaunch('rug')}>Creator rugs a launch</Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Laser Focus Again</div>
        <div className="flex flex-wrap gap-1">
          <Btn active={lfaRelic} onClick={() => useGame.getState().setForceLfaRelic(!lfaRelic)}>
            Next LFK drop: relic
          </Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Merge Fall</div>
        <div className="flex flex-wrap gap-1">
          <Btn active={primalNext > 0} onClick={() => useGame.getState().setForceMergePrimal(primalNext > 0 ? 0 : 2)}>
            Next 2 keycaps: Primal
          </Btn>
          <Btn active={spikeUntil > clock.now()} onClick={() => useGame.getState().setMergeVolSpike(spikeUntil > clock.now() ? 0 : clock.now() + 30_000)}>
            BTC volatility spike
          </Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">PvP Arena</div>
        <div className="flex flex-wrap gap-1">
          <Btn
            onClick={() => {
              const game = useGame.getState()
              const now = clock.now()
              if (!game.arena.royale || game.arena.royale.finished) game.joinRoyale(now)
              useGame.getState().startRoyaleNow(now)
              void navigate({ to: '/arena/royale' })
            }}
          >
            Start royale now
          </Btn>
          <Btn active={royaleFast} onClick={() => useGame.getState().setRoyaleFast(!royaleFast, clock.now())}>
            Fast eliminations
          </Btn>
          <Btn
            onClick={() => {
              const duel = useGame.getState().arena.duel
              const q = duel ? getQuote(MARKET_BY_ID[duel.market].symbol) : undefined
              if (!duel || (duel.position && !q)) return
              useGame.getState().finishDuel(q?.price ?? 0, clock.now())
              void navigate({ to: '/arena/duel' })
            }}
          >
            End duel now
          </Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">AI agent and social</div>
        <div className="flex flex-wrap gap-1">
          <Btn onClick={() => forceWhaleLiquidation('SOL')}>Whale liquidation</Btn>
          <Btn onClick={() => chatBurst()}>Chat burst</Btn>
          <Btn onClick={() => demoWatchAlert('SOL', 1.24)}>AI watch alert</Btn>
          <Btn onClick={() => useRealTx.getState().open({ from: 'SOL', to: 'H2O', amount: 10, amountIn: 'to' })}>Real swap screen</Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Satoshi’s Keyboard</div>
        <div className="flex flex-wrap gap-1">
          <Btn onClick={() => useGame.getState().grantPalKeyboard(clock.now())}>+PAL keyboard</Btn>
          <Btn active={botProtected} onClick={() => useGame.getState().setBotProtected(!botProtected)}>
            Keeper shielded
          </Btn>
          <Btn onClick={rivalClaims}>Rival claims it</Btn>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        <Btn active={infoMode} onClick={() => useGame.getState().toggleInfoMode()}>
          Info mode
        </Btn>
        <Btn active={!audioOn} onClick={() => useGame.getState().setAudioOn(!audioOn)}>
          Mute
        </Btn>
        <Btn onClick={() => useGame.getState().buyDemoGold(500)}>+500 gold</Btn>
        <Btn onClick={() => useGame.getState().grantKeys(10)}>+10 KEYS</Btn>
        <Btn onClick={() => useGame.getState().grantScrolls(5, 5)}>+5 scrolls</Btn>
        <Btn active={forceRelic} onClick={() => useGame.getState().setForceRelic(!forceRelic)}>
          Next pack: relic
        </Btn>
        <Btn onClick={() => useGame.getState().maxStandardItems()}>Standard items +10</Btn>
        <Btn active={forceTop} onClick={() => useGame.getState().setForceCutoffTop(!forceTop)}>
          Next cutoff: top 3
        </Btn>
        <Btn onClick={() => void runCutoff(clock.now(), false)}>Cutoff now</Btn>
        <Btn onClick={() => clock.jump(Math.max(0, nextCutoffAt(useGame.getState().competition.windowStart) - clock.now() - 10_000))}>10 s to cutoff</Btn>
        <Btn onClick={forceLiquidation}>Liquidate my position</Btn>
        <Btn
          onClick={() => {
            const g = useGame.getState()
            if (g.trialStartedAt != null) g.setTrialStart(g.trialStartedAt + 5 * 60_000, clock.now())
          }}
        >
          Trial +5 min
        </Btn>
        <Btn onClick={() => useGame.getState().endTrial(clock.now(), true)}>End trial</Btn>
        {(['paragon', 'ancient', 'legendary'] as const).map((tier) => (
          <Btn key={tier} onClick={() => useGame.getState().replayTrial(tier, clock.now(), true)}>
            Replay trial: {tierName(tier)}
          </Btn>
        ))}
        <Btn onClick={() => useGame.getState().resetDemo()}>Reset session</Btn>
      </div>
    </aside>
  )
}
