import type { ProfileHeartRates } from '@roxcoach/bff/core/constants/hr-zones.constants'

// Goals and Integrations used to be tabs of /settings, so old `?tab=` links still reach them.
export const legacySettingsTabPath = (tab: string | undefined) => {
    if (tab === 'goals') return '/goals'
    if (tab === 'integrations') return '/integrations'
    return null
}

export const changesHeartRates = (saved: ProfileHeartRates, next: ProfileHeartRates): boolean =>
    saved.maxHr !== next.maxHr || saved.restingHr !== next.restingHr
