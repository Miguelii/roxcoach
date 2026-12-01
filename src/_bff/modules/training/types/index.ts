import type { createDBAdminClient, createDBServerClient } from '@/_bff/core/db'
import type { RunType } from '@/_bff/core/constants/weekly-goals.constants'
import type { HyroxStation } from '@/_bff/core/constants/hyrox.constants'
import type { RaceDTO } from '@/_bff/modules/races/types'
import type {
    HrHistogram,
    HrSeries,
    PaceHistogram,
    Track,
} from '@/_bff/modules/training/types/progress'

export type ActivityCategory = 'run' | 'ride' | 'hyrox' | 'strength' | 'cross' | 'other'
export type ActivitySource = 'strava' | 'manual' | 'lyfta' | 'zepp'

// The sources an integration imports: the only ones an athlete can clear in one go.
export type ClearableSource = Extract<ActivitySource, 'lyfta' | 'zepp'>

export type LyftaActivityRow = {
    source_id: string
    category: 'strength'
    sport_type: 'strength'
    name: string
    started_at: string
    local_date: string
    elapsed_time_s: number | null
    body_weight_kg: number | null
    lyfta_total_volume_kg_reps: number | null
}

// Insert shape of an activity imported from Zepp: the manual shape plus the Zepp track id.
// Zepp imports come from the API, not a file, so they store no heart rate series.
export type NewZeppActivityRow = Omit<NewActivityRow, 'hr_series'> & { source_id: string }

// A record Lyfta flagged on a set: `type` 1 is the estimated 1RM, 3 the volume of the set.
type StrengthSetRecord = {
    type: number
    level: number | null
    value: number | null
}

export type NewStrengthSetRow = {
    exercise: string
    exercise_index: number
    exercise_image_url: string | null
    source_exercise_id?: string | null
    set_index: number
    reps: number | null
    load_kg: number | null
    rir?: number | null
    rpe: null
    lyfta_records?: StrengthSetRecord[] | null
}

export type StrengthSetDTO = {
    exercise: string
    exerciseIndex: number | null
    exerciseImageUrl: string | null
    sourceExerciseId: string | null
    setIndex: number
    reps: number | null
    loadKg: number | null
    rir: number | null
    rpe: number | null
    // Records Lyfta flagged on this set; empty for manual sets and sets without a record.
    lyftaRecords: StrengthSetRecord[]
}

// How one exercise of a strength workout compares with the athlete's earlier workouts.
export type ExerciseComparisonDTO = {
    // `exerciseKeyOf` of the exercise.
    key: string
    // The most recent earlier workout with this exercise, or null the first time.
    previous: {
        localDate: string
        topSetKg: number | null
        topSetReps: number | null
        volumeKg: number
    } | null
    // The best of each measure over every earlier workout. A record needs a strictly higher value,
    // and a null (never measured before) can never be beaten, so a first time is no record.
    bestPriorTopSetKg: number | null
    // Best estimated one-rep max.
    bestPriorE1rmKg: number | null
    // Best volume of the exercise in a single workout.
    bestPriorVolumeKg: number | null
}

export type LapRow = {
    lap_index: number
    name: string | null
    distance_m: number | null
    elapsed_time_s: number | null
    moving_time_s: number | null
    avg_hr: number | null
    avg_speed_mps: number | null
    station: HyroxStation | null
}

export type ActivityFormat = 'fit' | 'tcx' | 'gpx'

export type ParsedLap = {
    lapIndex: number
    name: string | null
    startedAt: string
    elapsedTimeS: number | null
    movingTimeS: number | null
    distanceM: number | null
    avgHr: number | null
    avgSpeedMps: number | null
    calories: number | null
}

export type ParsedActivity = {
    format: ActivityFormat
    startedAt: string
    sportType: string | null
    category: ActivityCategory
    name: string
    distanceM: number | null
    movingTimeS: number | null
    elapsedTimeS: number | null
    elevationGainM: number | null
    avgHr: number | null
    maxHr: number | null
    avgSpeedMps: number | null
    calories: number | null
    // TCX Notes, used for Hyrox hinting
    noteText: string | null
    laps: ParsedLap[]
    hrHistogram: HrHistogram
    paceHistogram: PaceHistogram
    hrSeries: HrSeries
    track: Track
}

// The service-role client (server-side admin work) or the signed-in user's client (queries).
export type TrainingClient =
    | ReturnType<typeof createDBAdminClient>
    | Awaited<ReturnType<typeof createDBServerClient>>

// Insert shape of a manually uploaded activity (source is always 'manual').
export type NewActivityRow = {
    sport_type: string | null
    category: ActivityCategory
    name: string
    started_at: string
    local_date: string
    distance_m: number | null
    moving_time_s: number | null
    elapsed_time_s: number | null
    elevation_gain_m: number | null
    avg_hr: number | null
    max_hr: number | null
    avg_speed_mps: number | null
    calories: number | null
    hr_histogram: HrHistogram
    pace_histogram: PaceHistogram
    hr_series: HrSeries
    track: Track | null
    run_type: RunType | null
}

export type NewActivityFileRow = {
    id: string
    activity_id: string
    format: ActivityFormat
    storage_path: string
    sha256: string
    size_bytes: number
    original_name: string
    status: 'parsed' | 'failed'
    error_code: string | null
}

// The part of the Supabase client the storage repository touches.
export type StorageClient = {
    storage: {
        from(bucket: string): {
            upload(
                path: string,
                body: Uint8Array,
                options: { contentType: string; upsert: boolean }
            ): PromiseLike<{ error: { message: string } | null }>
            remove(paths: string[]): PromiseLike<{ error: { message: string } | null }>
        }
    }
}

// The part of the Supabase client the storage read touches.
export type StorageReadClient = {
    storage: {
        from(bucket: string): {
            download(
                path: string
            ): PromiseLike<{ data: Blob | null; error: { message: string } | null }>
        }
    }
}

export type ActivityDTO = {
    id: string
    source: ActivitySource
    category: ActivityCategory
    name: string
    startedAt: string
    localDate: string
    distanceM: number | null
    movingTimeS: number | null
    elapsedTimeS: number | null
    elevationGainM: number | null
    avgHr: number | null
    maxHr: number | null
    avgSpeedMps: number | null
    calories: number | null
    bodyWeightKg: number | null
    lyftaTotalVolumeKgReps: number | null
    perceivedEffort: number | null
    notes: string | null
    runType: RunType | null
    runTypeManual: boolean
}

export type LapDTO = {
    lapIndex: number
    name: string | null
    distanceM: number | null
    elapsedTimeS: number | null
    movingTimeS: number | null
    avgHr: number | null
    avgSpeedMps: number | null
    station: HyroxStation | null
}

export type RaceSummaryDTO = Pick<
    RaceDTO,
    'id' | 'name' | 'raceType' | 'raceDate' | 'targetTimeS' | 'priority' | 'status'
>

export type CalendarItem =
    | { type: 'activity'; date: string; activity: ActivityDTO }
    | { type: 'race'; date: string; race: RaceSummaryDTO }
