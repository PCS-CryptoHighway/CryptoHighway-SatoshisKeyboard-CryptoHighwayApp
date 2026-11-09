import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// X108 (X76-W C5, C7).
const read = (p: string) => readFileSync(p, 'utf8')

describe('X108', () => {
  it('C5 the Terminal says "no keyboard" once, and offers the trial only while the first minute is ahead', () => {
    const order = read('src/screens/terminal/OrderPanel.tsx')
    expect(order).toMatch(/const trialAhead = useGame\(\(s\) => !s\.onboardingDone\)/)
    expect(order).toMatch(/const noKeyboardLine = trialAhead \? t\('order\.noKeyboard'\) : t\('dock\.noKeyboard'\)/)
    const dock = read('src/screens/terminal/KeyboardDock.tsx')
    expect(dock).toMatch(/if \(!equipped\) return null/)
    expect(dock).not.toMatch(/dock\.noKeyboard/)
    // The trial is granted by the first minute only.
    expect(read('src/screens/onboarding/StrikeStage.tsx')).toMatch(/grantTrial\(clock\.now\(\)\)/)
  })

  it('C7 a guest name is the identity word as a name, both places, no new byte', () => {
    const p = read('src/screens/Profile.tsx')
    expect(p.match(/wallet\?\.handle \?\? <GuestName \/>/g)).toHaveLength(2)
    expect(p).toMatch(/first-letter:uppercase/)
    expect(JSON.parse(read('src/i18n/tr/account.json'))['profile.guest']).toBe('misafir')
  })
})
