// Web Blok 135 (w-saat-test): the test clock, faketime-style. With SK_TEST_NOW=<ISO instant> every `Date` in the run
// (Date.now(), new Date() without arguments) starts at that instant and keeps ticking, so a suite can be run "at"
// UTC 23:59:30, just after midnight, a month or year end, or days later — without touching product code.
// Without SK_TEST_NOW this file does nothing. Tests that fake timers themselves (vi.useFakeTimers) still win.
const at = process.env.SK_TEST_NOW
const MARK = Symbol.for('sk.saat.kaydirildi')
const g = globalThis as typeof globalThis & { [MARK]?: number }
if (at && g[MARK] === undefined) {
  const Real = Date
  const target = Real.parse(at)
  if (Number.isNaN(target)) throw new Error(`SK_TEST_NOW is not an instant: ${at}`)
  const offset = target - Real.now()
  class Shifted extends Real {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(Real.now() + offset)
      else super(...(args as [string | number | Date]))
    }
    static override now(): number {
      return Real.now() + offset
    }
  }
  g[MARK] = offset
  globalThis.Date = Shifted as DateConstructor
}
