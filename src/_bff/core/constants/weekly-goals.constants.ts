export type RunType = (typeof RUN_TYPES)[number]
export type RunTypeRules = { shortRunMaxM: number; longRunMinM: number; fastPaceSPerKm: number }
export type WeeklyGoals = {
    weeklyRunDistanceM: number | null
    weeklyRideDistanceM: number | null
    longRunsPerWeek: number | null
    fastRunsPerWeek: number | null
    chillRunsPerWeek: number | null
    strengthSessionsPerWeek: number | null
    runTypeRules: RunTypeRules
}

export const RUN_TYPES = ['long', 'fast', 'chill'] as const

export const DEFAULT_RUN_TYPE_RULES: RunTypeRules = {
    shortRunMaxM: 1000,
    longRunMinM: 7000,
    fastPaceSPerKm: 300,
}

export const DEFAULT_WEEKLY_GOALS: WeeklyGoals = {
    weeklyRunDistanceM: null,
    weeklyRideDistanceM: null,
    longRunsPerWeek: null,
    fastRunsPerWeek: null,
    chillRunsPerWeek: null,
    strengthSessionsPerWeek: null,
    runTypeRules: DEFAULT_RUN_TYPE_RULES,
}

// Mirrors the checks on roxcoach.weekly_goals (migrations 0025, 0030 and 0034).
export const WEEKLY_GOAL_LIMITS = {
    runTypeDistanceMaxM: 100000,
    fastPaceMinSPerKm: 120,
    fastPaceMaxSPerKm: 600,
    weeklyRunDistanceMinM: 1000,
    weeklyRunDistanceMaxM: 500000,
    weeklyRideDistanceMinM: 1000,
    weeklyRideDistanceMaxM: 1000000,
    runsPerWeekMin: 1,
    runsPerWeekMax: 7,
    strengthSessionsPerWeekMin: 1,
    strengthSessionsPerWeekMax: 14,
} as const
