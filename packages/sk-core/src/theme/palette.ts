// The raw colours of every theme: the one place they live (the web's tests/theme-lint.test.ts holds the rest of the
// source to zero and its tokens.css equal to these). 'ch' comes from the site tokens (Server src/features/app/site.shell.ts:
// --bg --panel --line --cyan --amber --text --muted, button text, fail red); 'amber' is the prototype, byte for byte.
// Canvas, SVG attributes and chart options read these values; which theme a page wears is the client's choice.

export type ThemeId = 'ch' | 'amber'

export const THEME_IDS: readonly ThemeId[] = ['ch', 'amber']

export type Palette = {
  ink: string
  panel: string
  panel2: string
  fg: string
  accent: string
  accentDim: string
  accentFaint: string
  accentRule: string
  data: string
  dataDim: string
  ember: string
  fire: string
  gold: string
  // The comparison role (iOS `rdlMenekse` = brandPurple, SKTema `menekse`): P06's ALL NOW plan, the plan the spread is
  // measured against (P06-PLAN §4 S3). ch = iOS Default · amber = iOS V (the prototype), byte for byte.
  compare: string
  line: string
  onAccent: string
  white: string
  clear: string
  flame: { outer: string; core: string }
  rocket: { body: string; window: string; fin: string }
  crack: string
  beam: string
  rarity: { common: string; rare: string; epic: string; relic: string }
  particle: { emberHot: string; emberCool: string; emberGlow: string; spark: string; sparkGlow: string; steam: string }
  chart: {
    text: string
    grid: string
    border: string
    crosshair: string
    up: string
    down: string
    wickUp: string
    wickDown: string
    priceLine: string
    trail: string
  }
  keyboard: { sweep: string; ember: string; seam: string; crackCore: string; flash: string }
}

export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1, 7), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

const CH_ACCENT = '#2DD4A8'
const AMBER_ACCENT = '#ffb000'

export const PALETTES: Record<ThemeId, Palette> = {
  ch: {
    ink: '#031822',
    panel: '#0a2230',
    panel2: '#0f2d3c',
    fg: '#dbe7ee',
    accent: CH_ACCENT,
    accentDim: '#7d95a3',
    accentFaint: '#4fa28d',
    accentRule: '#175347',
    data: '#53EAFD',
    dataDim: '#2a8fa0',
    ember: '#ff7a6b',
    fire: '#ff8a3d',
    gold: '#FFC24B',
    compare: '#A78BFA',
    line: 'rgba(45,212,168,.25)',
    onAccent: '#03231a',
    white: '#ffffff',
    clear: '#00000000',
    flame: { outer: '#ff8a3d', core: '#FFC24B' },
    rocket: { body: '#0f2d3c', window: '#031822', fin: '#7d95a3' },
    crack: '#ff7a6b',
    beam: '#ff8a3d',
    rarity: { common: '#7d95a3', rare: '#53EAFD', epic: '#ff8a3d', relic: '#FFC24B' },
    particle: { emberHot: '#FFC24B', emberCool: '#ff8a3d', emberGlow: '#ffa15c', spark: '#8ce7cf', sparkGlow: CH_ACCENT, steam: '#c9d6de' },
    chart: {
      text: '#7d95a3',
      grid: alpha(CH_ACCENT, 0.05),
      border: 'rgba(45,212,168,.25)',
      crosshair: alpha(CH_ACCENT, 0.35),
      up: '#53EAFD',
      down: '#ff7a6b',
      wickUp: '#2a8fa0',
      wickDown: '#b3554b',
      priceLine: CH_ACCENT,
      trail: '#7d95a3',
    },
    keyboard: { sweep: '#e6fff7', ember: '#ff8a3d', seam: '#ff9a55', crackCore: '#ffe3a3', flash: '#8ce7cf' },
  },
  amber: {
    ink: '#0a0806',
    panel: '#120e09',
    panel2: '#1a140c',
    fg: AMBER_ACCENT,
    accent: AMBER_ACCENT,
    accentDim: '#b57a00',
    accentFaint: '#a07a1c',
    accentRule: '#5c3e00',
    data: '#8cc6d9',
    dataDim: '#4f7f8f',
    ember: '#ff5a1f',
    fire: '#ff5a1f',
    gold: '#ffc233',
    compare: '#c9a0ff',
    line: 'rgb(255 176 0 / 0.14)',
    onAccent: '#0a0806',
    white: '#ffffff',
    clear: '#00000000',
    flame: { outer: '#ff5a1f', core: AMBER_ACCENT },
    rocket: { body: '#1a140c', window: '#0a0806', fin: '#b57a00' },
    crack: '#ff5a1f',
    beam: '#ff5a1f',
    rarity: { common: '#b57a00', rare: '#8cc6d9', epic: '#ff5a1f', relic: '#ffd27a' },
    particle: { emberHot: AMBER_ACCENT, emberCool: '#ff5a1f', emberGlow: '#ff8a00', spark: '#ffd27a', sparkGlow: AMBER_ACCENT, steam: '#d9d2c5' },
    chart: {
      text: '#b57a00',
      grid: 'rgba(255,176,0,0.05)',
      border: 'rgba(255,176,0,0.14)',
      crosshair: 'rgba(255,176,0,0.35)',
      up: '#8cc6d9',
      down: '#ff5a1f',
      wickUp: '#4f7f8f',
      wickDown: '#b8461a',
      priceLine: AMBER_ACCENT,
      trail: '#b57a00',
    },
    keyboard: { sweep: '#fff1c9', ember: '#ff5a1f', seam: '#ff6a1f', crackCore: '#ffd27a', flash: '#ffd27a' },
  },
}
