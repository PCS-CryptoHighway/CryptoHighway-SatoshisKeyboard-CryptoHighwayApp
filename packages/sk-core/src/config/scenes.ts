// Five one-click scenes for the presentation. The presenter panel sets the world up and opens the screen.

export type SceneId = 'wake' | 'floor' | 'ranked' | 'launch' | 'royale'

export type Scene = { id: SceneId; label: string; note: string }

export const SCENES: readonly Scene[] = [
  { id: 'wake', label: 'Wake the keyboard', note: 'Landing from black: the first 60 seconds, the First Strike, the in-game wallet.' },
  { id: 'floor', label: 'Trading floor', note: 'Play terminal alive: an AI reading, the chat talking, the Perps flow and a whale liquidation.' },
  { id: 'ranked', label: 'Craft and the cutoff', note: 'Craft goes quiet with your own keyboard; the cutoff lands in 10 seconds, top 3.' },
  { id: 'launch', label: 'Token launch', note: 'The launchpad, a whale, and a graduation.' },
  { id: 'royale', label: 'Battle royale', note: 'Twenty players on one market, one out every 10 seconds.' },
]
