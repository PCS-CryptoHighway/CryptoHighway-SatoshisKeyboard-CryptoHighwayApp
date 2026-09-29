// Art and sound copied from the Unity project (Sprites/MergeFall, SoundEffects). Logos are the
// coin identity; they are drawn at the Unity sprite size and never named in copy.

import boxUrl from './assets/box.png'
import boxTopLineUrl from './assets/box-top-line.png'
import btc from './assets/logos/btc.png'
import doge from './assets/logos/doge.png'
import eth from './assets/logos/eth.png'
import neo from './assets/logos/neo.png'
import pepe from './assets/logos/pepe.png'
import pix from './assets/logos/pix.png'
import sol from './assets/logos/sol.png'
import usdt from './assets/logos/usdt.png'
import xrp from './assets/logos/xrp.png'
import collision1 from './assets/sfx/Collision-1.mp3'
import collision2 from './assets/sfx/Collision-2.mp3'
import collision3 from './assets/sfx/Collision-3.mp3'
import drop from './assets/sfx/Drop.mp3'
import merge1 from './assets/sfx/Merge-1.m4a'
import merge2 from './assets/sfx/Merge-2.mp3'
import scoreCounter from './assets/sfx/ScoreCounter.mp3'
import scoreCounter2 from './assets/sfx/ScoreCounter-2.m4a'
import spawn from './assets/sfx/Spawn.mp3'

export const LOGO_URL = { pepe, doge, usdt, xrp, neo, sol, eth, btc, pix } as const

export const ART_URL = { box: boxUrl, boxTopLine: boxTopLineUrl } as const

export const SFX_URL = {
  collision: [collision1, collision2, collision3],
  drop: [drop],
  merge: [merge1, merge2],
  score: [scoreCounter, scoreCounter2],
  spawn: [spawn],
} as const

export type SfxName = keyof typeof SFX_URL
