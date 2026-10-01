import { useEffect, useRef } from 'react'
import { msg } from '../../i18n/msg'
import { play } from '../../fx/audio'
import { useIlerleme } from '../../store/sunucu/ilerleme'
import { pushToast } from './toastStore'

// The streak's one celebration: the game server took today's claim (POST /sk/streak/claim) and paid its gold, and with
// it any milestone that claim landed. Keeping the day is silent (D3); nothing here is counted in the browser.
export function StreakToaster() {
  const claimed = useIlerleme((s) => s.claimed)
  const seen = useRef<number | null>(null)

  useEffect(() => {
    if (!claimed || seen.current === claimed.at) return
    seen.current = claimed.at
    const milestone = claimed.milestones[claimed.milestones.length - 1]
    play('fire', { gain: 0.45 })
    pushToast({
      tone: 'good',
      title: msg('fx:streak.title', { days: claimed.currentStreak, gold: claimed.gold }),
      body: milestone ? msg('fx:streak.milestone', { day: milestone.day }) : msg('fx:streak.keep'),
    })
  }, [claimed])

  return null
}
