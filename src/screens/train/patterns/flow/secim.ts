// X210 (iOS sk-x211 `SKP18SecimKaydi`): the ONE place that touches the NEXT choice's local record; the rule is
// `flow/sunum.ts` (savedChoice · choiceRecordCleared). The screen reads and writes it; the run's end removes it both on the
// screen and on the P18 scorecard (a finished run shows the scorecard, not the pattern). Storage that throws (a private
// window, blocked site data) leaves today's behaviour: no choice read, nothing written.
import { CHOICE_KEY, choiceRecord, choiceRecordCleared, savedChoice } from './sunum'

const get = (): string | null => {
  try {
    return localStorage.getItem(CHOICE_KEY)
  } catch {
    return null
  }
}

export const readChoice = (runId: string, runOpen: boolean, symbols: readonly string[]) => savedChoice(get(), runId, runOpen, symbols)

export function writeChoice(runId: string, symbol: string): void {
  try {
    localStorage.setItem(CHOICE_KEY, choiceRecord(runId, symbol))
  } catch {
    // storage unavailable: the choice lives for this page only
  }
}

export function clearChoice(runId: string, runOpen: boolean): void {
  try {
    if (choiceRecordCleared(localStorage.getItem(CHOICE_KEY), runId, runOpen)) localStorage.removeItem(CHOICE_KEY)
  } catch {
    // storage unavailable: nothing to remove
  }
}
