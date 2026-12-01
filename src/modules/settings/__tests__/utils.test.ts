import { describe, expect, it } from 'vitest'
import { legacySettingsTabPath } from '@/modules/settings/utils'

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
