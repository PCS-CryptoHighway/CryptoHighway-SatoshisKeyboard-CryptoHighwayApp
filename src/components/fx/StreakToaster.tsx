import { useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { msg } from '../../i18n/msg'
import { play } from '../../fx/audio'
import { useGame } from '../../store/store'
import { pushToast } from './toastStore'

// The first position of each day keeps the streak and pays its gold.
export function StreakToaster() {
  const ping = useGame((s) => s.streakPing)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const seen = useRef<number | null>(null)

  useEffect(() => {
    if (!ping || seen.current === ping.at) return
    seen.current = ping.at
    // The first minute lights its own Day 1 flame.
    if (pathname === '/') return
    play('fire', { gain: 0.45 })
    pushToast({
      tone: 'good',
      title: msg('fx:streak.title', { days: ping.days, gold: ping.gold }),
      body: ping.milestone ? msg('fx:streak.milestone', { day: ping.milestone }) : msg('fx:streak.keep'),
    })
  }, [ping, pathname])

  return null
}
