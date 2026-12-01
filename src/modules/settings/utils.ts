// Goals and Integrations used to be tabs of /settings, so old `?tab=` links still reach them.
export const legacySettingsTabPath = (tab: string | undefined) => {
    if (tab === 'goals') return '/goals'
    if (tab === 'integrations') return '/integrations'
    return null
}
