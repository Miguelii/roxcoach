export type DashboardMode = (typeof DASHBOARD_MODES)[number]

// What the dashboard shows: running, strength, or run, ride and strength volume (Ironman).
export const DASHBOARD_MODES = ['run', 'strength', 'ironman'] as const

// The activity categories each mode counts in its week stats and load.
export const DASHBOARD_MODE_CATEGORIES: Record<
    DashboardMode,
    readonly ('run' | 'ride' | 'strength')[]
> = {
    run: ['run'],
    strength: ['strength'],
    ironman: ['run', 'ride', 'strength'],
}

// Profile field limits shared by the validation helper, the controller input and the form.
export const PROFILE_LIMITS = {
    nameMaxLength: 60,
    minMaxHr: 120,
    maxMaxHr: 230,
    minRestingHr: 30,
    maxRestingHr: 120,
    weeklyHoursCapMax: 40,
    notesMaxLength: 1000,
} as const
