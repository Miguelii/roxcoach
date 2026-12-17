import type { BestEffortDistanceId } from '@roxcoach/bff/core/constants/best-efforts.constants'
import type { RaceType } from '@roxcoach/bff/core/constants/race.constants'
import type { HrZoneBounds, ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'

export type RunZonePointDTO = { zone: ZoneNumber; paceSecPerKm: number | null; minutes: number }

export type VolumeTotalsDTO = { distanceKm: number; movingTimeS: number; sessions: number }

export type SportPeriodDTO = VolumeTotalsDTO & {
    from: string
    to: string
    activeWeeks: number
    avgHrBpm: number | null
}

export type RunPeriodDTO = SportPeriodDTO & { runsWithHeartRate: number }

type VolumeDTO<Period extends SportPeriodDTO> = {
    recent: Period
    previous: Period
    // Date of the first activity when it leaves part of the eight weeks without history, otherwise null.
    historyStartsOn: string | null
}

export type SportVolumeDTO = VolumeDTO<SportPeriodDTO>

export type RunVolumeDTO = VolumeDTO<RunPeriodDTO>

export type SportBucketDTO = VolumeTotalsDTO & {
    start: string
    // Average heart rate of the activities in the bucket, weighted by moving time.
    avgHrBpm: number | null
    // This week and the three before it. Null in the week under way and without four weeks of history.
    fourWeekAverage: VolumeTotalsDTO | null
}

export type RunBucketDTO = SportBucketDTO & {
    paceSecPerKm: number | null
    zones: RunZonePointDTO[]
}

export type SportProgressDTO = {
    range: ProgressRange
    granularity: 'week' | 'month'
    hasSessions: boolean
    buckets: SportBucketDTO[]
    volume: SportVolumeDTO
    totals: VolumeTotalsDTO
}

export type NextRaceDTO = {
    raceId: string
    name: string
    raceType: RaceType
    raceDate: string
    daysLeft: number
    targetTimeS: number
    priority: string
    racePaceSPerKm: number | null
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

export type ZoneEffortPeriodDTO = { paceSecPerKm: number | null; minutes: number; runs: number }

export type ZoneEffortDTO = {
    zone: ZoneNumber
    recent: ZoneEffortPeriodDTO
    previous: ZoneEffortPeriodDTO
    isComparable: boolean
}

export type ZoneComparisonDTO = {
    recent: { from: string; to: string }
    previous: { from: string; to: string }
    maxHr: number
    restingHr: number
    zones: ZoneEffortDTO[]
}

// Whole percentages of the running time that add up to 100.
export type ZoneSharesDTO = Record<ZoneNumber, number>

// The shares of a week and the three before it, null with too little heart rate data.
export type IntensityWeekDTO = {
    start: string
    from: string
    to: string
    shares: ZoneSharesDTO | null
}

export type IntensityDTO = {
    recent: ZoneSharesDTO | null
    previous: ZoneSharesDTO | null
    weeks: IntensityWeekDTO[]
}

export type RunTypeEffortPeriodDTO = { paceSecPerKm: number | null; runs: number }

export type RunTypeEffortDTO = {
    runType: RunType | null
    recent: RunTypeEffortPeriodDTO
    previous: RunTypeEffortPeriodDTO
    isComparable: boolean
}

export type RunTypePaceDTO = RunTypeEffortDTO &
    RunTypeEffortPeriodDTO & {
        points: (RunTypeEffortPeriodDTO & { start: string })[]
    }

export type RunProgressDTO = {
    range: ProgressRange
    granularity: 'week' | 'month'
    hasSessions: boolean
    buckets: RunBucketDTO[]
    zoneBounds: HrZoneBounds[] | null
    hasZoneData: boolean
    zoneComparison: ZoneComparisonDTO | null
    intensity: IntensityDTO | null
    runTypePaces: RunTypePaceDTO[]
    volume: RunVolumeDTO
    goal: RunGoalDTO | null
    kpis: {
        avgPaceSecPerKm: number | null
        distanceKm: number
        runs: number
        recentPaceSecPerKm: number | null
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

export type BestEfforts = { v: number; efforts: Partial<Record<BestEffortDistanceId, BestEffort>> }

export type TrackDTO = { stepS: number; points: TrackPoint[] }

// [paceSPerKm, timeS, distanceM]: moving time and distance at a pace, in 5 s/km bins
export type PaceBin = [paceSPerKm: number, timeS: number, distanceM: number]

export type PaceHistogram = { v: 1; bins: PaceBin[] }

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
    distance: BestEffortDistanceId
    best: PersonalBestResultDTO | null
    goal: PersonalBestGoalDTO | null
    points: (PersonalBestResultDTO & { isNewBest: boolean })[]
}

export type PersonalBestsDTO = { from: string; to: string; distances: PersonalBestDTO[] }

export type BestEffortActivity = {
    activityId: string
    localDate: string
    distanceM: number | null
    bestEfforts: BestEfforts
}
