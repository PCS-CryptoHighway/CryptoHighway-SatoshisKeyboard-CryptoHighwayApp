import { useEffect } from 'react'
import { create } from 'zustand'
import type { ApiFailure, ApiResult } from '../api/client'
import { CROWD_SERVER } from '../api/config'
import { holdPoll } from '../api/poll'
import { subscribeSession } from '../api/session'
import { fetchFunBoard, fetchLaneBoard, parseOnlineCount, type BoardReward, type FunBoard, type LaneBoard, type ServerLane } from '../api/sk'
import { onFrame, useSocket, wantTopic } from '../api/ws'

// KARAR 21: the one crowd source for the whole game. Every other player a screen shows (how many are here, who is
// on a board, who is talking) comes from here and nowhere else.
//   'server' — the game server's own numbers and rows (online count, boards, chat), for a signed-in player.
//   'none'   — nobody but you. No count, no generated names; each card shows its empty line.
// The build switch VITE_SK_CROWD=server opens 'server' (api/config.ts); it is born closed and opens with the web's
// sign-in (W3). Open or closed, nothing is generated (sim/crowd.ts): without a session the server answers 401 and every
// card keeps its empty line.
export type CrowdSource = 'server' | 'none'

export const CROWD_SOURCE: CrowdSource = CROWD_SERVER ? 'server' : 'none'

// What the server has said about the crowd. null = the server has not said, so nothing is shown.
// A board is `{ data }` once asked: data null = no board to show (no session, surface closed, no answer);
// undefined = not answered yet.
// `failure` keeps why there is none (DERSLER KARAR 93 a): an unanswered board is not an empty board.
export type Said<T> = { data: T | null; failure?: ApiFailure }
type CrowdState = {
  // WS `onlineCount` (presence), only while the socket is live.
  online: number | null
  // GET /sk/terminal/board: today's Fun board.
  funBoard?: Said<FunBoard>
  // GET /sk/boards?lane=…&window=today, by server lane.
  laneBoards: Partial<Record<ServerLane, Said<LaneBoard>>>
}

export const useCrowd = create<CrowdState>()(() => ({ online: null, laneBoards: {} }))

// The number of players to show, or null when there is no real number to show.
export function crowdCount(state: CrowdState = useCrowd.getState()): number | null {
  if (CROWD_SOURCE !== 'server') return null
  return state.online != null && state.online > 0 ? state.online : null
}

export function useCrowdCount(): number | null {
  return useCrowd(crowdCount)
}

// The online count, for as long as the game runs (main.tsx → api/sync.ts). Held on the game socket, which opens only
// with a session; a socket that is not live has no count.
export function startCrowdPresence(): () => void {
  if (CROWD_SOURCE !== 'server') return () => {}
  const stopTopic = wantTopic('presence')
  const stopFrames = onFrame('onlineCount', (payload) => useCrowd.setState({ online: parseOnlineCount(payload) }))
  const stopSocket = useSocket.subscribe((s) => {
    if (s.status !== 'live' && useCrowd.getState().online != null) useCrowd.setState({ online: null })
  })
  // Another player's session saw other rows: nothing carries over.
  const stopSession = subscribeSession(() => useCrowd.setState({ online: null, funBoard: undefined, laneBoards: {} }))
  return () => {
    stopTopic()
    stopFrames()
    stopSocket()
    stopSession()
  }
}

export const FUN_BOARD_MS = 5_000
export const LANE_BOARD_MS = 10_000

const saidOf = <T,>(r: ApiResult<T>): Said<T> => (r.ok ? { data: r.data } : { data: null, failure: r.reason })

// The line for a board with no rows: null = the server answered (or the build doesn't ask), so the screen's empty line
// is true; otherwise the words for what really happened, in the Apple/Google account and OFFLINE lines (KARAR 93 a).
export function boardFailureKey(failure: ApiFailure | undefined): string | null {
  if (failure === undefined) return null
  if (failure === 'signed-out') return 'account:server.signedOut'
  if (failure === 'closed') return 'account:server.closed'
  return 'account:server.offline'
}

export const useFunBoardFailure = () => useCrowd((s) => (CROWD_SOURCE === 'server' ? s.funBoard?.failure : undefined))
export const useLaneBoardFailure = (lane: ServerLane | null) => useCrowd((s) => (CROWD_SOURCE === 'server' && lane ? s.laneBoards[lane]?.failure : undefined))

// Today's Fun board while a screen shows it: undefined until the server first answers, then the board, or null when
// there is none to show (no session, SK_TERMINAL_ENABLED off, no answer — never stale rows).
export function useServerFunBoard(): FunBoard | null | undefined {
  useEffect(() => {
    if (CROWD_SOURCE !== 'server') return
    return holdPoll('sk/terminal/board', FUN_BOARD_MS, fetchFunBoard, (r) => useCrowd.setState({ funBoard: saidOf(r) }), true)
  }, [])
  return useCrowd((s) => (CROWD_SOURCE === 'server' ? s.funBoard?.data : null))
}

// One lane's board for today while a screen shows it, the same way; null at once for a lane the server does not have.
export function useServerLaneBoard(lane: ServerLane | null): LaneBoard | null | undefined {
  useEffect(() => {
    if (CROWD_SOURCE !== 'server' || !lane) return
    return holdPoll(
      `sk/boards:${lane}`,
      LANE_BOARD_MS,
      (signal) => fetchLaneBoard(lane, 'today', signal),
      (r) => useCrowd.setState((s) => ({ laneBoards: { ...s.laneBoards, [lane]: saidOf(r) } })),
      true,
    )
  }, [lane])
  return useCrowd((s) => (CROWD_SOURCE === 'server' && lane ? s.laneBoards[lane]?.data : null))
}

// A board in the shape the screens draw. The server knows each player's name, rank and score, not their keyboard:
// no tier is given, so none is drawn. A board with no player is no board (total null → the card's empty line).
// `id` is the server's player id: two players without a name are still two rows.
// `reward`: the server's own for that row (GET /sk/boards); absent on a board that does not carry one.
export type CrowdRow = { id: string; rank: number; handle: string; value: number; you: boolean; reward?: BoardReward | null }
export type CrowdBoard = { rows: CrowdRow[]; you: CrowdRow | null; total: number | null }

export function funBoardView(board: FunBoard | null, uid: string | null): CrowdBoard {
  if (!board || board.players === 0) return { rows: [], you: null, total: null }
  const row = (r: FunBoard['rows'][number]): CrowdRow => ({ id: r.id, rank: r.rank, handle: r.handle, value: r.pnlPct, you: r.id === uid })
  return { rows: board.rows.map(row), you: board.me ? row(board.me) : null, total: board.players }
}

export function laneBoardView(board: LaneBoard | null): CrowdBoard {
  if (!board || board.players === 0) return { rows: [], you: null, total: null }
  const row = (r: LaneBoard['rows'][number]): CrowdRow => ({ id: r.userId, rank: r.rank, handle: r.handle, value: r.score, you: r.you, reward: r.reward })
  return { rows: board.rows.map(row), you: board.me ? row(board.me) : null, total: board.players }
}
