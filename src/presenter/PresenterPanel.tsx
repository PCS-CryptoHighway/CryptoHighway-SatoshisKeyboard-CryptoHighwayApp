import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { BEATS, type BeatId } from '../config/onboarding-beats'
import { clock } from '../core/clock'
import { latencyStats } from '../core/input-latency'
import { audioLatencyMs, setMuted } from '../fx/audio'
import { jumpToBeat } from '../screens/onboarding/jump'
import { useOnboarding } from '../screens/onboarding/onboarding'
import { simWorkerStatus } from '../sim/bridge'
import { nextCutoffAt } from '../sim/competition'
import { runCutoff } from '../store/cutoff'
import { useGame } from '../store/store'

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
      className={`rounded-sm border px-2 py-1 text-[11px] uppercase tracking-wider transition-colors ${
        active ? 'border-amber bg-amber text-ink' : 'border-line text-amber hover:border-amber-dim'
      }`}
    >
      {children}
    </button>
  )
}

// Hidden presenter dock: Option+Shift+D or ?presenter=1. Never visible to viewers otherwise.
export function PresenterPanel() {
  const open = useGame((s) => s.presenterOpen)
  const audioOn = useGame((s) => s.audioOn)
  const infoMode = useGame((s) => s.infoMode)
  const forceRelic = useGame((s) => s.forceRelic)
  const forceTop = useGame((s) => s.forceCutoffTop)
  const beat = useOnboarding((s) => s.beat)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const [, setTick] = useState(0)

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
        <div className="text-amber-dim">Time · game {gameTime} UTC</div>
        <div className="flex flex-wrap gap-1">
          {[1, 10, 60, 600].map((s) => (
            <Btn key={s} active={speed === s} onClick={() => clock.setSpeed(s)}>
              {s}×
            </Btn>
          ))}
          <Btn onClick={() => clock.jump(60_000)}>+1m</Btn>
          <Btn onClick={() => clock.jump(600_000)}>+10m</Btn>
          <Btn onClick={() => clock.jump(3_600_000)}>+1h</Btn>
          <Btn onClick={() => clock.reset()}>Real</Btn>
        </div>
      </div>

      <div className="mb-3 space-y-1">
        <div className="text-amber-dim">Response</div>
        <div className="tabular-nums">
          input → next frame p50 {stats.p50.toFixed(1)} ms · p95 {stats.p95.toFixed(1)} ms ({stats.count})
        </div>
        <div className="tabular-nums">audio output ≈ {audioLatencyMs().toFixed(1)} ms</div>
        <div className="tabular-nums">
          sim worker {sim.ready ? 'ready' : 'starting'} · round trip {Number.isNaN(sim.rttMs) ? '—' : `${sim.rttMs.toFixed(1)} ms`}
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
        <Btn onClick={() => useGame.getState().resetDemo()}>Reset demo</Btn>
      </div>
    </aside>
  )
}
