import { useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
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
      title: `Day ${ping.days} streak · +${ping.gold} gold`,
      body: ping.milestone ? `Day ${ping.milestone} milestone: a streak cosmetic and a badge are in your inventory.` : 'Open one position tomorrow to keep it.',
    })
  }, [ping, pathname])

  return null
}
