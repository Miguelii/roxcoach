export type DashboardMode = (typeof DASHBOARD_MODES)[number]

export const DASHBOARD_MODES = ['run', 'strength', 'ironman'] as const

export const DASHBOARD_MODE_CATEGORIES: Record<
    DashboardMode,
    readonly ('run' | 'ride' | 'strength')[]
> = {
    run: ['run'],
    strength: ['strength'],
    ironman: ['run', 'ride', 'strength'],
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
