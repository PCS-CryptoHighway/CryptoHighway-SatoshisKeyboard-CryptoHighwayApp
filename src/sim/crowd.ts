// KARAR 21: no generated crowd reaches a player. The crowd generators in sim/* stay as rules (tests exercise them),
// but in every build and dev server __SK_SIM_CROWD__ is false: each generator returns its empty shape before it makes
// a single handle or number, and the bundler drops the rest. Other players come from the game server (store/crowd.ts)
// or nowhere. Only the test runner's "rules" project turns it on (vitest.config.ts).
declare const __SK_SIM_CROWD__: boolean

export const SIM_CROWD: boolean = __SK_SIM_CROWD__
