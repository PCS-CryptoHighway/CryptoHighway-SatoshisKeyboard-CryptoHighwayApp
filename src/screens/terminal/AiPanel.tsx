import { useEffect, useRef, useState } from 'react'
import { Info } from '../../components/info/Info'
import { play } from '../../fx/audio'
import { parseCommand, type AgentAction } from '../../sim/agent'
import { keyboardName, leverageOf } from '../../sim/keyboard'
import { useGame } from '../../store/store'

type Message = { id: number; from: 'ai' | 'you'; text: string }

const GREETING = 'Terminal is live. Leverage comes from the keyboard you equip. Try: long sol 250 · tp 210 · close.'

export function AiPanel({ onAction, defaultOpen = true }: { onAction: (action: AgentAction) => void; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const [messages, setMessages] = useState<Message[]>([{ id: 0, from: 'ai', text: GREETING }])
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const seq = useRef(1)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  const submit = () => {
    const text = input.trim()
    if (!text) return
    const s = useGame.getState()
    const kb = s.keyboards.find((k) => k.id === s.equippedId)
    const out = parseCommand(text, { leverage: kb ? leverageOf(kb.tier, kb.plus) : null, keyboardName: kb ? keyboardName(kb.tier, kb.plus) : null })
    setMessages((m) => [...m, { id: seq.current++, from: 'you' as const, text }, { id: seq.current++, from: 'ai' as const, text: out.reply }].slice(-40))
    setInput('')
    play('click', { gain: 0.3 })
    if (out.action) onAction(out.action)
  }

  if (!open) {
    return (
      <button type="button" onPointerDown={() => setOpen(true)} className="w-full rounded-md border border-data-dim bg-panel px-3 py-2 text-left text-[11px] tracking-[0.2em] text-data">
        SK·AI · OPEN
      </button>
    )
  }

  return (
    <section className="flex flex-col rounded-md border border-data-dim bg-panel p-3">
      <h2 className="mb-2 flex items-center justify-between text-[10px] tracking-[0.22em] text-data-dim">
        <span className="flex items-center gap-2">
          SK·AI <Info id="landing.ai" />
        </span>
        <button type="button" onPointerDown={() => setOpen(false)} aria-label="Close the AI panel" className="text-amber-dim hover:text-amber">
          ✕
        </button>
      </h2>
      <div ref={listRef} className="max-h-56 min-h-20 space-y-1.5 overflow-y-auto pr-1 text-xs">
        {messages.map((m) => (
          <p key={m.id} className={m.from === 'ai' ? 'text-data' : 'text-amber'}>
            <span className="text-amber-dim">{m.from === 'ai' ? '› ' : '» '}</span>
            {m.text}
          </p>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="mt-2 flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="long sol 250"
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
