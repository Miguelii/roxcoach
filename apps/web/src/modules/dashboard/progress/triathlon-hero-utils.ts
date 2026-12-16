import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { formatKmNumber, formatSpeed } from '@roxcoach/bff/core/utils/formatters.utils'
import type { TriathlonBucketDTO } from '@roxcoach/bff/modules/training/types/progress'

export type Sport = 'run' | 'ride' | 'strength'

export const SPORTS: { value: Sport; label: string }[] = [
    { value: 'run', label: 'Run' },
    { value: 'ride', label: 'Bike' },
    { value: 'strength', label: 'Strength' },
]

export const asSport = (value: string) => SPORTS.find((sport) => sport.value === value)?.value

// Run and ride in km, strength in sessions, the unit the goal and the bars share.
export const valueOf = (bucket: TriathlonBucketDTO, sport: Sport) => {
    if (sport === 'run') return bucket.runDistanceM / 1000
    if (sport === 'ride') return bucket.rideDistanceM / 1000
    return bucket.strengthSessions
}

export const goalOf = (goals: WeeklyGoals | undefined, sport: Sport) => {
    if (goals === undefined) return null
    if (sport === 'run')
        return goals.weeklyRunDistanceM === null ? null : goals.weeklyRunDistanceM / 1000
    if (sport === 'ride')
        return goals.weeklyRideDistanceM === null ? null : goals.weeklyRideDistanceM / 1000
    return goals.strengthSessionsPerWeek
}

// Km compared at the one decimal shown, so a week that reads as the goal counts as reached.
export const shownValue = (sport: Sport, value: number) =>
    sport === 'strength' ? value : Math.round(value * 10) / 10

export const formatValue = (sport: Sport, value: number) =>
    sport === 'strength' ? String(value) : `${value.toFixed(1)} km`

export const formatGoal = (sport: Sport, goal: number) =>
    sport === 'strength'
        ? `${goal} session${goal === 1 ? '' : 's'}`
        : `${formatKmNumber(goal * 1000)} km`

export const averageSpeed = (bucket: TriathlonBucketDTO) =>
    bucket.rideMovingTimeS > 0 && bucket.rideDistanceM > 0
        ? formatSpeed(bucket.rideDistanceM / bucket.rideMovingTimeS)
        : null

const countOf = (bucket: TriathlonBucketDTO, sport: Sport) => {
    if (sport === 'run') return bucket.runs
    if (sport === 'ride') return bucket.rides
    return bucket.strengthSessions
}

export const isEmpty = (buckets: TriathlonBucketDTO[], sport: Sport) =>
    buckets.every((bucket) => countOf(bucket, sport) === 0)
