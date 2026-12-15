export type DashboardMode = (typeof DASHBOARD_MODES)[number]

export const DASHBOARD_MODES = ['triathlon', 'strength'] as const

export const DASHBOARD_MODE_CATEGORIES: Record<
    DashboardMode,
    readonly ('run' | 'ride' | 'strength')[]
> = {
    triathlon: ['run', 'ride', 'strength'],
    strength: ['strength'],
}

export const PROFILE_LIMITS = {
    nameMaxLength: 60,
    minMaxHr: 120,
    maxMaxHr: 230,
    minRestingHr: 30,
    maxRestingHr: 120,
    weeklyHoursCapMax: 40,
    notesMaxLength: 1000,
} as const
