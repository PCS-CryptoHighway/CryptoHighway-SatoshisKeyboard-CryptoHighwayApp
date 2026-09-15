// Which modules exist in this build. The first 30 minutes only lists steps whose module is playable,
// so nothing on screen ever points at something that isn't there.
export const MODULE_BUILT = {
  arcade: true,
  forge: true,
  packs: true,
  terminal: true,
  craft: true,
  boards: true,
  legend: true,
  mergeFall: false,
  duel: false,
  lfa: false,
  manipulation: false,
  royale: false,
} satisfies Record<string, boolean>

export type ModuleId = keyof typeof MODULE_BUILT
