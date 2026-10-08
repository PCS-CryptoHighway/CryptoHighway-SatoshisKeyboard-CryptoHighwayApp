import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '../../i18n'
import { msg } from '../../i18n/msg'
import { fmtInt } from '@ch/sk-core/core/format'
import { useClockNow } from '../../core/useTicker'
import { CHAT, type Reaction } from '@ch/sk-core/rules/chat'
import { tierName } from '@ch/sk-core/rules/keyboard'
import { isServerMessage, markChatRead, reactToMessage, sendChat, useCanChat, useChat, useChatRoom } from '../../store/chatRuntime'
import { useCrowdCount } from '../../store/crowd'
import { pushToast } from '../fx/toastStore'
import { Info } from '../info/Info'
import { KeyboardIcon } from '../keyboard/KeyboardIcon'
import { currentLang } from '../../i18n/lang'
import { fmtAgoT } from '../../i18n/ago'

// Play's open room. Emoji reactions, slow mode, and the keeper's title. Craft has no chat.
export function ChatPanel({ tall = false }: { tall?: boolean }) {
  const { t } = useTranslation('social')
  useChatRoom()
  const messages = useChat((s) => s.messages)
  const canChat = useCanChat()
  // KARAR 21: how many are here is the game server's number; without it, none is shown.
  const online = useCrowdCount()
  const now = useClockNow(5_000)
  const [text, setText] = useState('')
  const [picker, setPicker] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const stick = useRef(true)

  useEffect(() => {
    markChatRead()
    const el = listRef.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [messages])

  const submit = () => {
    const result = sendChat(text)
    if (result === 'ok') {
      setText('')
      stick.current = true
    } else if (result === 'slow') {
      pushToast({ tone: 'info', title: msg('social:chat.toast.slow') })
    } else if (result === 'no-wallet') {
      pushToast({ tone: 'risk', title: msg('social:chat.connect') })
    }
  }

  return (
    <section className="rounded-md border border-line bg-panel p-3">
      <h2 className="mb-1.5 flex items-center justify-between gap-2 text-[10px] tracking-[0.22em] text-amber-dim">
        <span>{t('chat.title')}</span>
        <span className="flex items-center gap-1.5 tracking-normal">
          {online != null && (
            <>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-data" />
              {t('chat.online', { players: fmtInt(online, currentLang()) })}
            </>
          )}{' '}
          <Info id="social.chat" />
        </span>
      </h2>
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className={`${tall ? 'h-80' : 'h-64'} space-y-0.5 overflow-y-auto pr-1`}
      >
        {messages.length === 0 && <p className="px-1.5 py-1 text-[11px] text-amber-dim">{t('chat.empty')}</p>}
        {messages.map((m) => {
          const reactions = Object.entries(m.reactions) as Array<[Reaction, number]>
          return (
            <div key={m.id} className={`group rounded-sm px-1.5 py-1 text-[11px] ${m.mentionsYou ? 'bg-amber/10' : m.kind === 'you' ? 'bg-panel-2' : ''}`}>
              <div className="flex items-center gap-1.5">
                {m.tier && (
                  <span title={tierName(m.tier)} className="shrink-0">
                    <KeyboardIcon tier={m.tier} size={16} />
                  </span>
                )}
                <span className={`min-w-0 truncate font-bold ${m.kind === 'you' ? 'text-amber' : 'text-data'}`}>{m.handle}</span>
                {m.keeperNo != null && <span className="shrink-0 rounded-sm bg-amber px-1 text-[8px] font-bold tracking-[0.1em] text-ink">{t('chat.keeper', { no: m.keeperNo })}</span>}
                <span className="ml-auto shrink-0 text-[9px] text-amber-faint">{fmtAgoT(now - m.at)}</span>
              </div>
              <p className="break-words text-amber/90">{m.text}</p>
              {/* The server's room has no reactions yet (S6): no button that would only change this screen. */}
              {!isServerMessage(m) && <div className="mt-0.5 flex flex-wrap items-center gap-1">
                {reactions.map(([r, n]) => (
                  <button
                    key={r}
                    type="button"
                    aria-label={`${r} ${n}`}
                    onPointerDown={() => reactToMessage(m.id, r)}
                    className={`rounded-full border px-1.5 text-[10px] leading-4 tabular-nums ${m.mine.includes(r) ? 'border-amber bg-amber/15 text-amber' : 'border-line text-amber-dim'}`}
                  >
                    {r} {n}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label={t('chat.addReaction')}
                  onPointerDown={() => setPicker(picker === m.id ? null : m.id)}
                  className="rounded-full border border-line px-1.5 text-[10px] leading-4 text-amber-faint group-hover:opacity-100 focus:opacity-100 lg:opacity-0"
                >
                  +
                </button>
                {picker === m.id &&
                  CHAT.reactions.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-label={t('chat.react', { reaction: r })}
                      onPointerDown={() => {
                        reactToMessage(m.id, r)
                        setPicker(null)
                      }}
                      className="rounded-full px-1 text-sm leading-5 hover:bg-amber/10"
                    >
                      {r}
                    </button>
                  ))}
              </div>}
            </div>
          )
        })}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="mt-2 flex gap-2"
      >
        <input
          value={text}
          maxLength={CHAT.maxLength}
          onChange={(e) => setText(e.target.value)}
          disabled={!canChat}
          placeholder={canChat ? t('chat.placeholder') : t('chat.connect')}
          aria-label={t('chat.message')}
          className="min-w-0 flex-1 rounded-sm border border-line bg-ink px-2 py-1.5 text-xs text-amber placeholder:text-amber-faint focus:border-amber-dim focus:outline-none disabled:opacity-50"
        />
        <button type="submit" disabled={!canChat} className="rounded-sm border border-amber-dim px-2 text-xs text-amber disabled:opacity-40">
          {t('chat.send')}
        </button>
      </form>
      <p className="mt-1 text-right text-[9px] tabular-nums text-amber-faint">
        {text.length}/{CHAT.maxLength} · {t('chat.slowMode')}
      </p>
    </section>
  )
}
