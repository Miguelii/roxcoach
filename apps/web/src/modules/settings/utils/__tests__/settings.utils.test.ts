import { describe, expect, it } from 'vitest'
import { changesHeartRates, legacySettingsTabPath } from '@/modules/settings/utils/settings.utils'

describe('legacySettingsTabPath', () => {
    it('sends the old goals tab to /goals', () => {
        expect(legacySettingsTabPath('goals')).toBe('/goals')
    })

    it('sends the old integrations tab to /integrations', () => {
        expect(legacySettingsTabPath('integrations')).toBe('/integrations')
    })

    it.each(['profile', 'dashboard', 'nope', undefined])('keeps %s on /settings', (tab) => {
        expect(legacySettingsTabPath(tab)).toBeNull()
    })
})

describe('changesHeartRates', () => {
    const saved = { maxHr: 190, restingHr: 50 }

    it('is false when both heart rates stay the same', () => {
        expect(changesHeartRates(saved, { maxHr: 190, restingHr: 50 })).toBe(false)
    })

    it.each([
        ['maximum heart rate changes', { maxHr: 186, restingHr: 50 }],
        ['resting heart rate changes', { maxHr: 190, restingHr: 48 }],
        ['resting heart rate is cleared', { maxHr: 190, restingHr: null }],
    ])('is true when the %s', (_, next) => {
        expect(changesHeartRates(saved, next)).toBe(true)
    })
})
