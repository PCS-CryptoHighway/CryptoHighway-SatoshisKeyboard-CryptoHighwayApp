import type { ServerGuide, ServerStreak, StreakDay, WeekRow } from '../api/ilerleme'

// LAST 28 DAYS and THE FIRST WEEK as the Streak screen draws them: only what the game server sent
// (GET /sk/streak `days`, GET /sk/path `week`). No day is counted from this browser's clock and no first-week row is
// worked out from the quest counters here; a day the server did not measure stays unknown ("—"), never "missed".

export type CalendarCell = StreakDay & { today: boolean }

// 'answer': the server has not answered (no session, closed, offline) · 'notCounted': it answered without the days
// (an older server) · 'days': its 28 days, oldest first, the last one today (`claimDay`).
export type Calendar = { state: 'answer' } | { state: 'notCounted' } | { state: 'days'; cells: CalendarCell[]; unknown: boolean }

export function calendarCells(streak: ServerStreak | null): Calendar {
  if (!streak) return { state: 'answer' }
  if (!streak.days) return { state: 'notCounted' }
  const cells = streak.days.map((d) => ({ ...d, today: d.day === streak.claimDay }))
  return { state: 'days', cells, unknown: cells.some((c) => c.kept === null) }
}

export type FirstWeek = { state: 'answer' } | { state: 'notCounted' } | { state: 'rows'; rows: WeekRow[] }

export function weekRows(guide: ServerGuide | null): FirstWeek {
  if (!guide) return { state: 'answer' }
  if (!guide.week) return { state: 'notCounted' }
  return { state: 'rows', rows: guide.week }
}
