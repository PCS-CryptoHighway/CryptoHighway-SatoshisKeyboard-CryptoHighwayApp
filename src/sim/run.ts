import { craftBoards, periodBoard } from './craft-field'
import { playBoard, strikeField } from './field'
import type { SimRequest } from './protocol'

export function runSim(req: SimRequest): unknown {
  switch (req.kind) {
    case 'strikeField':
      return strikeField(req)
    case 'playBoard':
      return playBoard(req)
    case 'craftBoards':
      return craftBoards(req)
    case 'periodBoard':
      return periodBoard(req)
  }
}
