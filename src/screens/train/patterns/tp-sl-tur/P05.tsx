import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from '../../../../i18n'
import { upper } from '../../../../i18n/caps'
import type { Campaign, Round, TrainFailure } from '../../../../api/train'
import type { TpSlGorunurDurum } from '../../../../api/train-sozlesme'
import { readMeterRow } from '../../../../api/train/tp-sl-tur'
import { palette } from '../../../../theme/palette'
import { TrainChart, type TrainLine, type Vertical } from '../../chart/TrainChart'
import { intervalOf } from '../../chart/sunum'
import { Countdown } from '../../LessonPlayer'
import { Badge, Card, FailureLine, Row, lessonInfoId, useTrainWords } from '../../parts'
import { EMPTY_LAYERS } from '../../chart/layers'
import { CharacterLine, sentenceRows } from '../../scorecard/TeacherLine'
import type { PatternProps } from '..'
import { priceText } from './P01Parts'
import { EntryDelayRows, MoveTrail, P05BadgeView, P05LockedKey, P05Meters, P05Replay, P05ReplayEmpty, liveTrail, meters, offlineOf, p05Badge, p05Key, phaseOf, type MeterRow, type Phase } from './P05Parts'
import { OpenRound, SideBadge, chartLines, count, flagOf, num, runningRound, tpSlLevels, visibleOf } from './shared'

// P05 `tp-sl-tur` (kip by the constant `FLAG_MS`, kip.ts) — the web twin of iOS SKKalipTpSlTur's P05 kip (TI-3a · Brif 546;
// pilot P05-T030 «late entry»). The SERVER opens the round: a live flag (BEKLIYOR) when one of the three symbols moved `TH`
// ATR on a closed candle. The player's one decision is inside the window: `{secim: 'gir' | 'birak'}` (`POST /tur/:id/karar`).
// The window's end is `gorunurDurum.pencereBitisMs` (Server 528; the client adds no time to the flag moment).
// NO MATH (§3.11 · KARAR 61): the stop, size, fee, R and «if you entered now» are the server's (`canli.simdiGirersen`);
// the meters are the server's ratio (`SeferDto.p05Olcer`, the last CLOSED candle); the trail places the server's prices.
// SEEN (KARAR 42 d): `GET /sefer/:id` stamps the flag seen during its window; the player's read rhythm does it (15 s while
// a round runs). No preview here. Sound: GO / PASS are the player's action sound (store/sunucu/train.ts, one sound point).

const SKIP = 'birak'
const GO = 'gir'

// The server's meter rows (`p05Olcer`): null / absent → OFFLINE (one symbol's stale tick nulls them all, Server 542).
export function meterRows(c: Campaign): MeterRow[] | null {
  const raw = c.watch?.p05Olcer
  if (!Array.isArray(raw)) return null
  return raw.flatMap((v) => {
    const r = readMeterRow(v)
    return r ? [{ symbol: r.sembol, moveAtr: r.hareketAtr, ratio: r.oran, atThreshold: r.esikteMi, top: r.ust }] : []
  })
}

// The phase (iOS p05Hali): the server's `faz`; an older server without it → the round's state (BEKLIYOR = the flag window).
export const phaseOfRound = (r: Round | null, g: TpSlGorunurDurum | null): Phase | null => (r ? (phaseOf(g?.faz) ?? (r.state === 'BEKLIYOR' ? 'isaret' : 'pozisyon')) : null)
// The last closed P05 round with a replay (its `sonuc` carries originT and exitT).
export const lastReplay = (c: Campaign): Round | null =>
  [...c.rounds].reverse().find((r) => r.pattern === 'tp-sl-tur' && r.state !== 'ACIK' && r.state !== 'BEKLIYOR' && r.result?.ders === 'P05' && num(r.result.originT) != null && num(r.result.exitT) != null) ?? null

export function P05({ lesson, campaign, player }: PatternProps) {
  const { t } = useTranslation('train')
  const w = useTrainWords()
  const [decisionFailure, setDecisionFailure] = useState<TrainFailure | null>(null)
  useEffect(() => setDecisionFailure(null), [campaign.id])

  const running = runningRound(campaign)
  const g = visibleOf(running)
  const flag = flagOf(running)
  const phase = phaseOfRound(running, g)
  const rows = meterRows(campaign)
  const offline = offlineOf(phase, rows != null, g?.canli != null)
  const open = campaign.state === 'ACIK'
  // I-P09c d1 (D2): an unknown side is not «long» — it falls to the flag's side.
  const long = g && (g.yon === 'LONG' || g.yon === 'SHORT') ? g.yon === 'LONG' : flag ? (num(flag.dir) ?? 0) > 0 : true
  const badge = p05Badge(open, phase, offline, long, running?.symbol ?? '')
  const key = p05Key(open, phase, offline, g?.bitisMs ?? null)
  const iv = intervalOf(typeof lesson.constants.IV?.value === 'string' ? lesson.constants.IV.value : null)
  const syms = typeof lesson.constants.SYMS?.value === 'string' ? lesson.constants.SYMS.value.split(',').map((s) => s.trim()) : (rows ?? []).map((r) => r.symbol)
  const atrN = num(lesson.constants.ATRN?.value)
  const need = num(lesson.constants.NEED?.value)

  // Only the server's prices: the running round's `gorunurDurum` (an older server: the entry fill, else the flag close).
  const lines: TrainLine[] = running
    ? chartLines(
        g
          ? tpSlLevels({ faz: g.faz, giris: g.giris, tp: g.tp, sl: g.sl, birak: g.iz?.decP ?? null, flag: num(flag?.flagP), start: g.baslangic })
          : running.fills[0]
            ? tpSlLevels({ faz: null, giris: Number(running.fills[0].price), tp: null, sl: null, birak: null, flag: null, start: null })
            : tpSlLevels({ faz: 'isaret', giris: null, tp: null, sl: null, birak: null, flag: num(flag?.flagP), start: null }),
        t,
      )
    : []
  // 5.3 · the flag moment gold · the decision moment data + its price point (pilot P05-T030:493-494).
  const [flagT, decT, decP] = [g?.iz?.flagT ?? null, g?.iz?.decT ?? null, g?.iz?.decP ?? null]
  // One layer object per change (the chart redraws its primitives on a new object, not on every read).
  const layers = useMemo(() => {
    const verticals: Vertical[] = flagT == null ? [] : [{ id: 'p05.isaret', timeSec: flagT / 1000, color: palette.gold }, ...(decT != null ? [{ id: 'p05.karar', timeSec: decT / 1000, color: palette.data, pointPrice: decP }] : [])]
    return verticals.length ? { ...EMPTY_LAYERS, verticals } : EMPTY_LAYERS
  }, [flagT, decT, decP])
  // 5.4 · the running round's trail: the server's `iz` points + the live price; ATR labels from `simdiGirersen`.
  const trail = g?.iz && (g.yon === 'LONG' || g.yon === 'SHORT')
    ? liveTrail({ long: g.yon === 'LONG', origin: g.iz.origin, flagP: g.iz.flagP, now: g.canli?.fiyat ?? null, decP: g.iz.decP, bestP: g.iz.enIyiP, flagAtr: g.canli?.simdiGirersen?.stopIsaretteAtr ?? null, nowAtr: g.canli?.simdiGirersen?.stopATR ?? null })
    : null

  const decide = async (r: Round, choice: string) => {
    setDecisionFailure(null)
    setDecisionFailure(await player.decide(r.id, { secim: choice }))
  }
  const sentences = sentenceRows(campaign.scorecard ?? campaign.interimScorecard, lesson.pattern)
  const replay = lastReplay(campaign)

  return (
    <div className="flex flex-col gap-3" data-train-p05>
      {running && <TrainChart symbol={running.symbol} interval={iv} lines={lines} layers={layers} />}
      <Card info={lessonInfoId(lesson.id)} badge={<P05BadgeView badge={badge} />} label={<span aria-hidden />}>
        <div className="flex flex-col gap-3">
          {running && running.state === 'BEKLIYOR' && flag ? (
            <FlagWindow round={running} flag={flag} visible={g} atrN={atrN} locked={offline} busy={player.busy} long={long} onDecide={(c) => void decide(running, c)} />
          ) : running ? (
            <OpenRound round={running} visible={g} atrN={atrN} />
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Badge>{t('durum.bekliyor')}</Badge>
                <span className="flex-1" />
                {campaign.nextRoundAt && <Countdown until={campaign.nextRoundAt} />}
              </div>
              <P05Meters meters={meters(syms, rows)} interval={iv} />
            </>
          )}
          {trail && <MoveTrail trail={trail} />}
          {/* 554 · role 5: the decision's answer sits ABOVE the key. */}
          {decisionFailure && <FailureLine failure={decisionFailure} tone={decisionFailure === 'INVALID_DECISION' ? 'loss' : 'dim'}>{w.failure(decisionFailure)}</FailureLine>}
          {key && key.kind !== 'karar' && <P05LockedKey state={key} />}
        </div>
      </Card>
      {/* Pilot P05-T030:693: the waiting character line until the server's sentence (KARAR 141 one component). */}
      {open && sentences.length === 0 && need != null && <CharacterLine>{t(need === 1 ? 'p05.karakter.bekliyorBir' : 'p05.karakter.bekliyor', { p1: count(need) })}</CharacterLine>}
      {replay ? <P05Replay round={replay} interval={iv} /> : open ? <P05ReplayEmpty /> : null}
    </div>
  )
}

// The flag window (iOS isaretSatirlari): side · symbol · ENTRY LIMIT and its countdown (the server's `pencereBitisMs`) ·
// SIGNAL CLOSE · ATR · if you entered now · GO (OPEN LONG / SHORT) and SKIP. No fresh price → the keys give way to the
// locked «OFFLINE · PAUSED» (pilot `kilitHTML`, 5.6).
export function FlagWindow({ round, flag, visible: g, atrN, locked, busy, long, onDecide }: { round: Round; flag: Record<string, unknown>; visible: TpSlGorunurDurum | null; atrN: number | null; locked: boolean; busy: boolean; long: boolean; onDecide: (choice: string) => void }) {
  const { t } = useTranslation('train')
  const end = g?.pencereBitisMs != null ? new Date(g.pencereBitisMs).toISOString() : null
  const [flagP, atr] = [num(flag.flagP), num(flag.atr)]
  const key = 'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md border px-3 text-xs font-bold tracking-[0.2em] shadow-[0_4px_0_var(--color-key-shadow)] disabled:border-line disabled:bg-transparent disabled:text-amber-dim disabled:shadow-none'
  return (
    <div className="flex flex-col gap-2" data-p05-flag>
      <div className="flex items-center gap-2">
        <SideBadge long={long} />
        <span className="truncate text-xs text-fg">{round.symbol}</span>
        <span className="flex-1" />
        {end && (
          <>
            <span className="shrink-0 text-[10px] tracking-[0.15em] text-amber-dim">{t('p02.kesme')}</span>
            <Countdown until={end} className="text-lg font-bold" />
          </>
        )}
      </div>
      {flagP != null && <Row label={t('p02.kural.kapanis')} value={priceText(flagP)} />}
      {atr != null && atrN != null && <Row label={t('p02.kural.atr', { p1: count(atrN) })} value={priceText(atr)} />}
      {/* Blok 534-c · if you entered now (the server's measure); no fresh price → OFFLINE. */}
      {g && (g.canli == null || g.canli.simdiGirersen != null) && <EntryDelayRows now={g.canli?.simdiGirersen ?? null} />}
      {!locked && (
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => onDecide(GO)} className={`${key} ${long ? 'border-data bg-data/10 text-data enabled:hover:bg-data/20' : 'border-ember bg-ember/10 text-ember enabled:hover:bg-ember/20'}`} data-p05-go>
            <svg aria-hidden viewBox="0 0 12 12" className="h-3 w-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none">
              <path d={long ? 'M6 10V2M2.5 5.5 6 2l3.5 3.5' : 'M6 2v8M2.5 6.5 6 10l3.5-3.5'} />
            </svg>
            <span className="truncate">{long ? t('trainScreen:openLong') : t('trainScreen:openShort')}</span>
          </button>
          <button type="button" disabled={busy} onClick={() => onDecide(SKIP)} className={`${key} border-line text-amber-dim enabled:hover:text-amber`} data-p05-skip>
            <span className="truncate">{upper(t('common:skip'))}</span>
          </button>
        </div>
      )}
    </div>
  )
}
