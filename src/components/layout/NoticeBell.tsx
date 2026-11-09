import { Popover } from 'radix-ui'
import { useTranslation } from '../../i18n'
import { renderMsg } from '../../i18n/msg'
import { noticeKindLabel } from '../../store/noticeText'
import { useGame, type Notice } from '../../store/store'
import { Info } from '../info/Info'

const KIND_COLOR: Record<Notice['kind'], string> = { liquidation: 'text-ember', reward: 'text-data', dropped: 'text-amber' }

// The three notifications: liquidation getting close, rewards distributed, dropping out of the top 100.
export function NoticeBell() {
  const { t } = useTranslation()
  const notices = useGame((s) => s.notices)
  const unread = notices.filter((n) => !n.read).length
  return (
    <Popover.Root
      onOpenChange={(open) => {
        if (open) useGame.getState().markNoticesRead()
      }}
    >
      <Popover.Trigger aria-label={t('growth:notify.bell.aria', { count: unread })} className="relative shrink-0 rounded-sm px-1.5 py-1 text-amber-dim hover:text-amber">
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zm-2 15a2 2 0 0 0 4 0z" fill="currentColor" />
        </svg>
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[14px] rounded-full bg-ember px-1 text-center text-[9px] font-bold leading-[14px] text-ink">{unread}</span>}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} sticky="always" className="z-[62] w-[min(340px,calc(100vw-24px))] rounded-lg border border-line bg-panel p-2 font-mono text-xs text-amber shadow-2xl">
          <p className="flex items-center justify-between gap-2 px-1 pb-1.5 text-[10px] tracking-[0.25em] text-amber-dim">
            {t('growth:notify.bell.title')} <Info id="notify.page" />
          </p>
          {notices.length === 0 ? (
            <p className="px-1 py-2 text-amber-dim">{t('growth:notify.bell.empty')}</p>
          ) : (
            <ul className="max-h-80 space-y-1 overflow-y-auto">
              {notices.slice(0, 12).map((n) => (
                <li key={n.id} className="rounded-sm border border-line/60 px-2 py-1.5">
                  <div className={`text-[9px] tracking-[0.2em] ${KIND_COLOR[n.kind]}`}>{noticeKindLabel(n.kind)}</div>
                  <div className="font-bold">{renderMsg(t, n.title)}</div>
                  <div className="text-amber/80">{renderMsg(t, n.body)}</div>
                </li>
              ))}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
