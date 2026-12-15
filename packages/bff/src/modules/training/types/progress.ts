import type { RaceDistanceId } from '@roxcoach/bff/core/constants/race-distances.constants'
import type { RaceType } from '@roxcoach/bff/core/constants/race.constants'
import type { HrZoneBounds, ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'

export type RunZonePointDTO = { zone: ZoneNumber; paceSecPerKm: number | null; minutes: number }

export type RunBucketDTO = {
    start: string
    paceSecPerKm: number | null
    distanceKm: number
    movingTimeS: number
    runs: number
    // Average heart rate of the runs in the bucket, weighted by moving time.
    avgHrBpm: number | null
    zones: RunZonePointDTO[]
}

export type TriathlonCategory = 'run' | 'ride' | 'strength'

export type TriathlonBucketDTO = {
    start: string
    runDistanceM: number
    runMovingTimeS: number
    runs: number
    rideDistanceM: number
    rideMovingTimeS: number
    rides: number
    strengthSessions: number
}

export type TriathlonRaceDTO = {
    raceId: string
    name: string
    raceType: RaceType
    raceDate: string
    daysLeft: number
    targetTimeS: number
    priority: string
    racePaceSPerKm: number | null
}

export type TriathlonProgressDTO = {
    buckets: TriathlonBucketDTO[]
    nextRace: TriathlonRaceDTO | null
}

export type RunGoalDTO = {
    raceId: string
    name: string
    raceDate: string
    daysLeft: number
    distanceM: number
    targetTimeS: number
    paceSecPerKm: number
}

export type RunProgressDTO = {
    range: ProgressRange
    granularity: 'week' | 'month'
    buckets: RunBucketDTO[]
    zoneBounds: HrZoneBounds[] | null
    hasZoneData: boolean
    goal: RunGoalDTO | null
    readiness: RunReadinessDTO | null
    kpis: {
        avgPaceSecPerKm: number | null
        distanceKm: number
        runs: number
        recentPaceSecPerKm: number | null
        // Positive means slower than the goal.
        goalDeltaSecPerKm: number | null
    }
}

// The heaviest set of one workout date, with its reps (more reps wins a tie on load).
type ExercisePointDTO = { date: string; topSetKg: number; topSetReps: number }

export type TopExerciseDTO = {
    key: string
    name: string
    imageUrl: string | null
    workouts: number
    points: ExercisePointDTO[]
}

export type StrengthBucketDTO = {
    start: string
    volumeKg: number
    workouts: number
    sets: number
}

export type StrengthProgressDTO = {
    range: ProgressRange
    granularity: 'week' | 'month'
    buckets: StrengthBucketDTO[]
    exercises: TopExerciseDTO[]
}

export type LatLon = { lat: number; lon: number }

// `t` is epoch ms, `distanceM` is cumulative distance in meters, `position` is the GPS fix (when
// the source has one).
export type HrSample = {
    t: number
    hr: number | null
    distanceM: number | null
    speedMps: number | null
    position?: LatLon | null
}

export type HrBin = [bpm: number, timeS: number, distanceM: number]

export type HrHistogram = { v: 1; bins: HrBin[] }

// [offsetS, bpm]: offset from the activity start, a multiple of the series step
export type HrSeriesPoint = [offsetS: number, bpm: number]

export type HrSeries = { v: 1; step_s: number; points: HrSeriesPoint[] }

export type HrSeriesDTO = { stepS: number; points: HrSeriesPoint[] }

// Offset from the activity start (a multiple of the track step), cumulative distance, GPS fix, heart
// rate and speed of one track bucket.
export type TrackPoint = [
    offsetS: number,
    distanceM: number,
    lat: number | null,
    lon: number | null,
    hr: number | null,
    speedMps: number | null,
]

export type Track = { v: 1; step_s: number; points: TrackPoint[] }

export type BestEffort = { time_s: number; start_s: number }

export type BestEfforts = { v: number; efforts: Partial<Record<RaceDistanceId, BestEffort>> }

export type TrackDTO = { stepS: number; points: TrackPoint[] }

// [paceSPerKm, timeS, distanceM]: moving time and distance at a pace, in 5 s/km bins
export type PaceBin = [paceSPerKm: number, timeS: number, distanceM: number]

export type PaceHistogram = { v: 1; bins: PaceBin[] }

export type ReadinessState = 'on_track' | 'attention' | 'no_data' | 'taper'

export type RunReadinessDTO = {
    race: {
        raceId: string
        name: string
        raceType: string
        raceDate: string
        daysLeft: number
        targetTimeS: number
        priority: string
        racePaceSPerKm: number
    }
    load: {
        state: ReadinessState
        weeklyKm: number
        previousWeeklyKm: number | null
        ratio: number | null
        easySharePct: number | null
    }
    pace: {
        state: ReadinessState
        fastSessions: number
        hardLast7Days: number
        backToBack: boolean
        fastTimeS: number
    }
}

export type PersonalBestResultDTO = {
    timeS: number
    date: string
    kind: 'race' | 'segment'
    activityId: string | null
}

export type PersonalBestGoalDTO = {
    raceId: string
    name: string
    raceDate: string
    targetTimeS: number
    gapS: number | null
}

export type PersonalBestDTO = {
    distance: RaceDistanceId
    best: PersonalBestResultDTO | null
    goal: PersonalBestGoalDTO | null
    previousBestS: number | null
    points: (PersonalBestResultDTO & { isNewBest: boolean })[]
}

export type PersonalBestsDTO = { from: string; to: string; distances: PersonalBestDTO[] }

export type BestEffortRun = {
    activityId: string
    localDate: string
    distanceM: number | null
    bestEfforts: BestEfforts
}
