import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Sparkline } from '../../components/fx/Sparkline'
import { Info } from '../../components/info/Info'
import { fmtPrice } from '../../core/format'
import { play } from '../../fx/audio'
import { scopeOf, type AgentRoute } from '../../sim/agent'
import { tierName } from '../../sim/keyboard'
import { agentSay, askAgent, markAgentRead, useAgentFeed } from '../../store/agentRuntime'
import { useGame, type TerminalMode } from '../../store/store'
import { useTerminal } from './terminalStore'

// Tapping a chip and typing its words do the same thing.
const CHIPS: ReadonlyArray<{ label: string; command: (market: string) => string }> = [
  { label: 'Brief', command: (m) => `brief ${m}` },
  { label: 'My position', command: () => 'my position' },
  { label: 'Gold', command: () => 'gold' },
  { label: 'Quests', command: () => 'quests' },
  { label: 'Watch', command: (m) => `watch ${m}` },
  { label: 'Help', command: () => 'help' },
]

function greeting(tier: string, watches: number, conditions: number): string {
  const watching = watches >= 4 ? 'every market' : `${watches} ${watches === 1 ? 'market' : 'markets'}`
  const waiting = conditions === 0 ? 'no conditions yet' : `${conditions} ${conditions === 1 ? 'condition' : 'conditions'}`
  return `SK·AI awake. My ${tier} scope watches ${watching} and holds ${waiting}. Try "brief sol", "long sol 250" or "help". I never pull the trigger.`
}

// The keyboard's AI beside the chart. It fills orders, reads markets and runs errands; it never trades.
export function AiPanel({ mode }: { mode: TerminalMode }) {
  const open = useGame((s) => s.agent.panel[mode])
  const tier = useGame((s) => s.keyboards.find((k) => k.id === s.equippedId)?.tier ?? null)
  const watches = useGame((s) => s.agent.watches)
  const conditions = useGame((s) => s.agent.conditions)
  const messages = useAgentFeed((s) => s.messages)
  const typing = useAgentFeed((s) => s.typing)
  const unread = useAgentFeed((s) => s.unread)
  const marketId = useTerminal((s) => s.marketId)
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const scope = scopeOf(tier)
  const tierLabel = tierName(tier ?? 'standard')

  useEffect(() => {
    if (useAgentFeed.getState().messages.length === 0) agentSay(greeting(tierLabel, scope.watches, scope.conditions))
  }, [])

  useEffect(() => {
    if (!open) return
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
    markAgentRead()
  }, [messages, typing, open])

  const go = (to: AgentRoute) => {
    void navigate({ to })
  }

  const send = (text: string) => {
    if (!text.trim()) return
    askAgent(text, go)
    setInput('')
    play('click', { gain: 0.3 })
  }

  const setOpen = (next: boolean) => useGame.getState().setAgentPanel(mode, next)

  if (!open) {
    return (
      <button
        type="button"
        onPointerDown={() => setOpen(true)}
        className="flex w-full items-center justify-between rounded-md border border-data-dim bg-panel px-3 py-2 text-left text-[11px] tracking-[0.2em] text-data"
      >
        <span>SK·AI · OPEN</span>
        {unread > 0 && <span className="rounded-full bg-data px-1.5 text-[10px] font-bold tracking-normal text-ink">{unread}</span>}
      </button>
    )
  }

  return (
    <section className={`flex flex-col rounded-md border bg-panel p-3 ${mode === 'ranked' ? 'border-line' : 'border-data-dim'}`}>
      <h2 className="mb-1 flex items-center justify-between text-[10px] tracking-[0.22em] text-data-dim">
        <span className="flex items-center gap-2">
          SK·AI <Info id="agent.panel" />
        </span>
        <button type="button" onPointerDown={() => setOpen(false)} aria-label="Close the AI panel" className="text-amber-dim hover:text-amber">
          ✕
        </button>
      </h2>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] tabular-nums text-amber-dim">
        <span className="text-amber">{tierLabel} scope</span>
        <span>watching {watches.length}/{scope.watches}</span>
        <span>conditions {conditions.length}/{scope.conditions}</span>
        <span>{scope.deep ? 'deep readings' : 'brief readings'}</span>
        <Info id="agent.scope" />
      </div>
      {(watches.length > 0 || conditions.length > 0) && (
        <div className="mb-2 flex flex-wrap items-center gap-1 text-[10px]">
          {watches.map((m) => (
            <button
              key={m}
              type="button"
              title="Stop watching"
              onPointerDown={() => useGame.getState().setWatches(watches.filter((w) => w !== m))}
              className="rounded-sm border border-data-dim px-1.5 py-0.5 text-data hover:border-data"
            >
              WATCH {m} ✕
            </button>
          ))}
          {watches.length > 0 && <Info id="agent.watch" />}
          {conditions.map((c) => (
            <button
              key={c.id}
              type="button"
              title="Remove this condition"
              onPointerDown={() => useGame.getState().removeCondition(c.id)}
              className="rounded-sm border border-amber-dim px-1.5 py-0.5 tabular-nums text-amber hover:border-amber"
            >
              {c.market} {c.op} ${fmtPrice(c.price)}
              {c.then ? ` → ${c.then.toUpperCase()}` : ''} ✕
            </button>
          ))}
          {conditions.length > 0 && <Info id="agent.conditions" />}
        </div>
      )}
      <div ref={listRef} className="max-h-64 min-h-24 space-y-1.5 overflow-y-auto pr-1 text-xs">
        {messages.map((m) => {
          const suggest = m.suggest
          const tone = m.from === 'you' || m.kind === 'alert' ? 'text-amber' : m.kind === 'tx' ? 'text-ember' : 'text-data'
          return (
            <div key={m.id} className={tone}>
              <p className="whitespace-pre-line">
                <span className="text-amber-dim">{m.from === 'you' ? '» ' : m.kind === 'alert' ? '! ' : '› '}</span>
                {m.text}
              </p>
              {m.spark && m.spark.length > 1 && <Sparkline points={m.spark} height={36} className="mt-1" />}
              {suggest && (
                <button type="button" onPointerDown={() => go(suggest.to)} className="mt-1 rounded-sm border border-line px-1.5 py-0.5 text-[10px] text-amber-dim hover:border-amber-dim hover:text-amber">
                  {suggest.label} →
                </button>
              )}
            </div>
          )
        })}
        {typing && <p className="animate-pulse text-data-dim">› reading the tape…</p>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1">
        {CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onPointerDown={() => send(chip.command(marketId.toLowerCase()))}
            className="rounded-sm border border-line px-1.5 py-0.5 text-[10px] text-amber-dim hover:border-amber-dim hover:text-amber"
          >
            {chip.label}
          </button>
        ))}
        <Info id="agent.reading" />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="mt-2 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="long sol 250 · brief btc · help"
          aria-label="Command for the keyboard's AI"
          className="min-w-0 flex-1 rounded-sm border border-line bg-ink px-2 py-1.5 text-xs text-amber placeholder:text-amber-faint focus:border-amber-dim focus:outline-none"
        />
        <button type="submit" className="rounded-sm border border-data-dim px-2 text-xs text-data">
          Send
        </button>
      </form>
    </section>
  )
}
