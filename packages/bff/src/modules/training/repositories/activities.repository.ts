/* oxlint-disable max-lines -- every query of the activities table lives in this one repository */
import 'server-only'

import type { PostgrestError } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { z } from 'zod'
import {
    RIDE_SPORT_NAMES,
    ENDURANCE_SPORTS,
    isEnduranceSport,
    type EnduranceSport,
} from '@roxcoach/bff/core/constants/progress.constants'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { ActivityQueryError, ActivityWriteError } from '@roxcoach/bff/lib/errors'
import type {
    ActivityDTO,
    ActivitySource,
    ClearableSource,
    LyftaActivityRow,
    NewActivityRow,
    NewCorosActivityRow,
    NewZeppActivityRow,
    RunOptionDTO,
    TrainingClient,
} from '@roxcoach/bff/modules/training/types'
import { parseBestEfforts } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { parseHrHistogram } from '@roxcoach/bff/modules/training/helpers/build-hr-histogram.helper'
import { parseHrSeries } from '@roxcoach/bff/modules/training/helpers/build-hr-series.helper'
import { parseTrack } from '@roxcoach/bff/modules/training/helpers/build-track.helper'
import type {
    BestEffortActivity,
    BestEfforts,
    HrHistogram,
    HrSeries,
    PaceHistogram,
    Track,
} from '@roxcoach/bff/modules/training/types/progress'
import { RUN_TYPES, type RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { BEST_EFFORTS } from '@roxcoach/bff/core/constants/best-efforts.constants'
import { selectColumns } from '@roxcoach/bff/core/db/columns'
import { DbTables } from '@roxcoach/bff/core/db/tables'

type ReturnedError = Pick<PostgrestError, 'code' | 'message'>

type DerivedColumnsUpdate = {
    hr_histogram?: HrHistogram
    pace_histogram?: PaceHistogram
    hr_series?: HrSeries
    track?: Track
    best_efforts?: BestEfforts | null
    category?: 'ride'
}

const RIDE_SPORT_FILTER = RIDE_SPORT_NAMES.map((name) => `sport_type.ilike.${name}`).join(',')

// A cycling file uploaded before rides existed: stored as `other` without a track.
const isStoredRide = (category: string, sportType: string | null, hasTrack: boolean) =>
    category === 'other' &&
    !hasTrack &&
    RIDE_SPORT_NAMES.some((name) => name === sportType?.toLowerCase())

const TRACK_ID_CHUNK_SIZE = 200

const RUNS_PAGE_SIZE = 500

const COLUMNS = selectColumns(DbTables.ACTIVITIES, [
    'id',
    'source',
    'category',
    'name',
    'started_at',
    'local_date',
    'distance_m',
    'moving_time_s',
    'elapsed_time_s',
    'elevation_gain_m',
    'avg_hr',
    'max_hr',
    'avg_speed_mps',
    'calories',
    'body_weight_kg',
    'lyfta_total_volume_kg_reps',
    'perceived_effort',
    'notes',
    'run_type',
    'run_type_manual',
])

// PostgREST serializes numeric and bigint as JSON numbers, but a string is accepted too.
const numeric = z
    .union([
        z.number(),
        z
            .string()
            .regex(/^-?\d+(\.\d+)?$/u)
            .transform(Number),
    ])
    .nullable()

const activityRowSchema = z.object({
    id: z.string(),
    source: z.enum(['strava', 'manual', 'lyfta', 'zepp', 'coros']),
    category: z.enum(['run', 'ride', 'strength', 'cross', 'other']),
    name: z.string(),
    started_at: z.string(),
    local_date: z.string(),
    distance_m: numeric,
    moving_time_s: numeric,
    elapsed_time_s: numeric,
    elevation_gain_m: numeric,
    avg_hr: numeric,
    max_hr: numeric,
    avg_speed_mps: numeric,
    calories: numeric,
    body_weight_kg: numeric,
    lyfta_total_volume_kg_reps: numeric,
    perceived_effort: numeric,
    notes: z.string().nullable(),
    run_type: z.enum(RUN_TYPES).nullable(),
    run_type_manual: z.boolean(),
})

// Postgres errors can echo the failing row in `details` or `hint`, so only the code and the
// message of a returned error are kept as the cause.
const queryError = (error: ReturnedError, error_hash: ErrorCode) =>
    new ActivityQueryError({ cause: `${error.code}: ${error.message}`, error_hash })

const toDTO = (row: z.infer<typeof activityRowSchema>): ActivityDTO => ({
    id: row.id,
    source: row.source,
    category: row.category,
    name: row.name,
    startedAt: row.started_at,
    localDate: row.local_date,
    distanceM: row.distance_m,
    movingTimeS: row.moving_time_s,
    elapsedTimeS: row.elapsed_time_s,
    elevationGainM: row.elevation_gain_m,
    avgHr: row.avg_hr,
    maxHr: row.max_hr,
    avgSpeedMps: row.avg_speed_mps,
    calories: row.calories,
    bodyWeightKg: row.body_weight_kg,
    lyftaTotalVolumeKgReps: row.lyfta_total_volume_kg_reps,
    perceivedEffort: row.perceived_effort,
    notes: row.notes,
    runType: row.run_type,
    runTypeManual: row.run_type_manual,
})

const parseError = (issues: z.core.$ZodIssue[], error_hash: ErrorCode) =>
    new ActivityQueryError({
        cause: `Row failed schema validation: ${issues.map((issue) => issue.path.join('.')).join(', ')}`,
        error_hash,
    })

// `from` and `to` are plain YYYY-MM-DD strings compared against the date column, never via Date.
export const selectActivitiesInRange = Effect.fn('selectActivitiesInRange')(function* (
    supabase: TrainingClient,
    userId: string,
    from: string,
    to: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(COLUMNS)
                .eq('user_id', userId)
                .is('deleted_at', null)
                .gte('local_date', from)
                .lte('local_date', to)
                .order('started_at', { ascending: true }),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ACTIVITY_RANGE,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ACTIVITY_RANGE_ERR)

    const parsed = z.array(activityRowSchema).safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_ACTIVITY_RANGE_PARSE)

    return parsed.data.map(toDTO)
})

export const selectActivityById = Effect.fn('selectActivityById')(function* (
    supabase: TrainingClient,
    userId: string,
    id: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(COLUMNS)
                .eq('id', id)
                .eq('user_id', userId)
                .is('deleted_at', null)
                .maybeSingle(),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ACTIVITY_BY_ID,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ACTIVITY_BY_ID_ERR)
    if (data === null) return null

    const parsed = activityRowSchema.safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_ACTIVITY_BY_ID_PARSE)

    return toDTO(parsed.data)
})

const DETAIL_COLUMNS = selectColumns(DbTables.ACTIVITIES, [
    'id',
    'source',
    'category',
    'name',
    'started_at',
    'local_date',
    'distance_m',
    'moving_time_s',
    'elapsed_time_s',
    'elevation_gain_m',
    'avg_hr',
    'max_hr',
    'avg_speed_mps',
    'calories',
    'body_weight_kg',
    'lyfta_total_volume_kg_reps',
    'perceived_effort',
    'notes',
    'run_type',
    'run_type_manual',
    'hr_series',
    'hr_histogram',
    'track',
])

// The jsonb columns are validated by their own parsers, so a corrupt value reads as not computed
// instead of failing the whole activity.
const activityDetailRowSchema = activityRowSchema.extend({
    hr_series: z.unknown().optional(),
    hr_histogram: z.unknown().optional(),
    track: z.unknown().optional(),
})

// The activity page reads the row with its heart rate series, histogram and track in one query, so
// the page needs one database round. Null when the activity is missing, deleted or someone else's.
export const selectActivityDetail = Effect.fn('selectActivityDetail')(function* (
    supabase: TrainingClient,
    userId: string,
    id: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(DETAIL_COLUMNS)
                .eq('id', id)
                .eq('user_id', userId)
                .is('deleted_at', null)
                .maybeSingle(),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ACTIVITY_DETAIL,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ACTIVITY_DETAIL_ERR)
    if (data === null) return null

    const parsed = activityDetailRowSchema.safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_ACTIVITY_DETAIL_PARSE)

    return {
        activity: toDTO(parsed.data),
        hrSeries: parseHrSeries(parsed.data.hr_series),
        hrHistogram: parseHrHistogram(parsed.data.hr_histogram),
        track: parseTrack(parsed.data.track),
    }
})

const writeError = (error: ReturnedError, error_hash: ErrorCode) =>
    new ActivityWriteError({ cause: `${error.code}: ${error.message}`, error_hash })

// Manual uploads only: the source is always 'manual'.
export const insertActivity = Effect.fn('insertActivity')(function* (
    supabase: TrainingClient,
    userId: string,
    row: NewActivityRow
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .insert({ ...row, source: 'manual', user_id: userId })
                .select(selectColumns(DbTables.ACTIVITIES, ['id']))
                .single(),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ACTIVITY_INSERT,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_ACTIVITY_INSERT_ERR)
    if (data === null)
        return yield* new ActivityWriteError({
            cause: 'insert returned no row',
            error_hash: ErrorCode.TRAINING_ACTIVITY_INSERT_ERR,
        })

    return data.id
})

const backfillTargetSchema = z.object({
    id: z.string(),
    category: z.string(),
    sport_type: z.string().nullable(),
    hr_histogram: z.unknown(),
    pace_histogram: z.unknown(),
    hr_series: z.unknown(),
    track: z.unknown(),
    // One activity has one file in practice, but PostgREST returns the one-to-many embed as an array.
    activity_files: z.array(z.object({ storage_path: z.string() })),
})

// Activities of the user missing a histogram or the heart rate series, runs and rides missing the
// track, and cycling files stored as `other` before rides existed (their file is parsed again to
// become a ride), that still have a parsed file, with which of them is missing.
export const selectBackfillTargets = Effect.fn('selectBackfillTargets')(function* (
    supabase: TrainingClient,
    userId: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(
                    `${selectColumns(DbTables.ACTIVITIES, ['id', 'category', 'sport_type', 'hr_histogram', 'pace_histogram', 'hr_series', 'track'])}, activity_files!inner(storage_path)`
                )
                .eq('user_id', userId)
                .or(
                    `hr_histogram.is.null,pace_histogram.is.null,hr_series.is.null,and(category.in.(${ENDURANCE_SPORTS.join(',')}),track.is.null),and(category.eq.other,track.is.null,or(${RIDE_SPORT_FILTER}))`
                )
                .is('deleted_at', null)
                .eq('activity_files.status', 'parsed')
                .order('started_at', { ascending: true }),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_HR_BACKFILL_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_HR_BACKFILL_SELECT_ERR)

    const parsed = z.array(backfillTargetSchema).safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_HR_BACKFILL_SELECT_PARSE)

    return parsed.data.flatMap((row) => {
        const file = row.activity_files[0]
        if (file === undefined) return []
        const category = isStoredRide(row.category, row.sport_type, row.track !== null)
        const missing = {
            hrHistogram: row.hr_histogram === null,
            paceHistogram: row.pace_histogram === null,
            hrSeries: row.hr_series === null,
            track: (isEnduranceSport(row.category) && row.track === null) || category,
            category,
        }
        return [
            { activityId: row.id, category: row.category, storagePath: file.storage_path, missing },
        ]
    })
})

export const updateHistograms = Effect.fn('updateHistograms')(function* (
    supabase: TrainingClient,
    userId: string,
    activityId: string,
    values: {
        hrHistogram: HrHistogram | null
        paceHistogram: PaceHistogram | null
        hrSeries: HrSeries | null
        track: Track | null
        bestEfforts: BestEfforts | null
        category: 'ride' | null
    }
) {
    const update: DerivedColumnsUpdate = {}
    if (values.category !== null) update.category = values.category
    if (values.hrHistogram !== null) update.hr_histogram = values.hrHistogram
    if (values.paceHistogram !== null) update.pace_histogram = values.paceHistogram
    if (values.hrSeries !== null) update.hr_series = values.hrSeries
    if (values.track !== null) update.track = values.track
    if (values.bestEfforts !== null) update.best_efforts = values.bestEfforts

    const { error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .update(update)
                .eq('id', activityId)
                .eq('user_id', userId),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_HR_HISTOGRAM_UPDATE,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_HR_HISTOGRAM_UPDATE_ERR)
})

export const upsertLyftaActivities = Effect.fn('upsertLyftaActivities')(function* (
    supabase: TrainingClient,
    userId: string,
    rows: LyftaActivityRow[]
) {
    if (rows.length === 0) return new Map<string, string>()

    const writeRows = rows.map((row) => ({
        ...row,
        user_id: userId,
        source: 'lyfta' as const,
        distance_m: null,
        moving_time_s: null,
        elevation_gain_m: null,
        avg_hr: null,
        max_hr: null,
        avg_speed_mps: null,
        calories: null,
    }))

    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .upsert(writeRows, {
                    onConflict: 'user_id,source,source_id',
                    defaultToNull: false,
                })
                .select(selectColumns(DbTables.ACTIVITIES, ['id', 'source_id'])),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_LYFTA_ACTIVITY_UPSERT,
            }),
    })

    if (error)
        return yield* new ActivityWriteError({
            cause: `${error.code}: ${error.message}`,
            error_hash: ErrorCode.TRAINING_LYFTA_ACTIVITY_UPSERT_ERR,
        })

    const parsed = z.array(z.object({ id: z.string(), source_id: z.string() })).safeParse(data)
    if (!parsed.success || parsed.data.length !== rows.length)
        return yield* new ActivityWriteError({
            cause: 'Lyfta activity upsert returned unexpected rows',
            error_hash: ErrorCode.TRAINING_LYFTA_ACTIVITY_UPSERT_ERR,
        })

    return new Map(parsed.data.map((row) => [row.source_id, row.id]))
})

export const deleteActivity = Effect.fn('deleteActivity')(function* (
    supabase: TrainingClient,
    userId: string,
    id: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .delete()
                .eq('user_id', userId)
                .eq('id', id)
                .select(selectColumns(DbTables.ACTIVITIES, ['id'])),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ACTIVITY_DELETE,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_ACTIVITY_DELETE_ERR)
    // RLS or a mismatched id removes nothing without an error, so zero rows is a failure.
    if (!data || data.length === 0)
        return yield* new ActivityWriteError({
            cause: 'delete removed no row',
            error_hash: ErrorCode.TRAINING_ACTIVITY_DELETE_ERR,
        })
})

export const countActivitiesBySource = Effect.fn('countActivitiesBySource')(function* (
    supabase: TrainingClient,
    userId: string,
    source: ClearableSource
) {
    const { count, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select('id', { count: 'exact', head: true })
                .eq('user_id', userId)
                .eq('source', source),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_SOURCE_ACTIVITIES_COUNT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_SOURCE_ACTIVITIES_COUNT_ERR)
    return count ?? 0
})

// Removes every activity the athlete imported from one source (strength sets, laps and the like go
// with them, on delete cascade). Zero rows is a normal answer: there was nothing to clear.
export const deleteActivitiesBySource = Effect.fn('deleteActivitiesBySource')(function* (
    supabase: TrainingClient,
    userId: string,
    source: ClearableSource
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .delete()
                .eq('user_id', userId)
                .eq('source', source)
                .select('id'),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_SOURCE_ACTIVITIES_DELETE_ERR)
    return data?.length ?? 0
})

const runRowSchema = z.object({
    id: z.string(),
    local_date: z.string(),
    distance_m: numeric,
    moving_time_s: numeric,
    avg_hr: numeric,
    // Validated by parseHrHistogram: a corrupt value must not fail the whole request.
    hr_histogram: z.unknown(),
    run_type: z.enum(RUN_TYPES).nullable(),
})

const rideRowSchema = z.object({
    local_date: z.string(),
    distance_m: numeric,
    moving_time_s: numeric,
    avg_hr: numeric,
})

const firstActivityRowSchema = z.object({ local_date: z.string() }).nullable()

export const selectFirstActivityDate = Effect.fn('selectFirstActivityDate')(function* (
    supabase: TrainingClient,
    userId: string,
    sport: EnduranceSport
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(selectColumns(DbTables.ACTIVITIES, ['local_date']))
                .eq('user_id', userId)
                .eq('category', sport)
                .is('deleted_at', null)
                .order('local_date', { ascending: true })
                .limit(1)
                .maybeSingle(),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_FIRST_ACTIVITY_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_FIRST_ACTIVITY_SELECT_ERR)

    const parsed = firstActivityRowSchema.safeParse(data)
    if (!parsed.success)
        return yield* parseError(
            parsed.error.issues,
            ErrorCode.TRAINING_FIRST_ACTIVITY_SELECT_PARSE
        )

    return parsed.data?.local_date ?? null
})

// Runs bounded by `from` and `to` (plain YYYY-MM-DD), oldest first.
export const selectRunsInRange = Effect.fn('selectRunsInRange')(function* (
    supabase: TrainingClient,
    userId: string,
    from: string,
    to: string
) {
    const runs = yield* Effect.gen(function* () {
        const { data, error } = yield* Effect.tryPromise({
            try: () =>
                supabase
                    .from(DbTables.ACTIVITIES)
                    .select(
                        selectColumns(DbTables.ACTIVITIES, [
                            'id',
                            'local_date',
                            'distance_m',
                            'moving_time_s',
                            'avg_hr',
                            'hr_histogram',
                            'run_type',
                        ])
                    )
                    .eq('user_id', userId)
                    .eq('category', 'run')
                    .is('deleted_at', null)
                    .gte('local_date', from)
                    .lte('local_date', to)
                    .order('started_at', { ascending: true }),
            catch: (cause) =>
                new ActivityQueryError({
                    cause: String(cause),
                    error_hash: ErrorCode.TRAINING_RUN_PROGRESS_SELECT,
                }),
        })

        if (error) return yield* queryError(error, ErrorCode.TRAINING_RUN_PROGRESS_SELECT_ERR)

        const parsed = z.array(runRowSchema).safeParse(data)
        if (!parsed.success)
            return yield* parseError(
                parsed.error.issues,
                ErrorCode.TRAINING_RUN_PROGRESS_SELECT_PARSE
            )
        return parsed.data
    })

    return runs.map((row) => ({
        localDate: row.local_date,
        distanceM: row.distance_m,
        movingTimeS: row.moving_time_s,
        avgHr: row.avg_hr,
        hrHistogram: parseHrHistogram(row.hr_histogram),
        runType: row.run_type,
    }))
})

const strengthWorkoutRowSchema = z.object({
    id: z.string(),
    local_date: z.string(),
})

const workoutWithSetsRowSchema = strengthWorkoutRowSchema.extend({
    strength_sets: z.array(
        z.object({
            exercise: z.string(),
            exercise_image_url: z.string().nullable(),
            source_exercise_id: z.string().nullable(),
            reps: z.number().int().nullable(),
            load_kg: numeric,
        })
    ),
})

const strengthHistoryRowSchema = strengthWorkoutRowSchema.extend({
    strength_sets: z.array(
        z.object({
            exercise: z.string(),
            source_exercise_id: z.string().nullable(),
            reps: z.number().int().nullable(),
            load_kg: numeric,
        })
    ),
})

// The `limit` strength workouts that started before `startedAt`, most recent first, with their sets
// embedded in the same read (one round-trip instead of two). `exerciseIds` keeps only those
// exercises plus the sets with no exercise id (older imports are matched by name); null keeps every
// set. A workout without a kept set still counts toward `limit`, so the window is the same as
// before. PostgREST's max rows only counts the workouts, never the embedded sets.
export const selectStrengthHistoryBefore = Effect.fn('selectStrengthHistoryBefore')(function* (
    supabase: TrainingClient,
    userId: string,
    startedAt: string,
    limit: number,
    exerciseIds: string[] | null
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () => {
            const query = supabase
                .from(DbTables.ACTIVITIES)
                .select(
                    'id, local_date, strength_sets(exercise, source_exercise_id, reps, load_kg)'
                )
                .eq('user_id', userId)
                .eq('strength_sets.user_id', userId)
                .eq('category', 'strength')
                .is('deleted_at', null)
                .lt('started_at', startedAt)
            const filtered =
                exerciseIds === null
                    ? query
                    : query.or(
                          `source_exercise_id.in.(${exerciseIds.join(',')}),source_exercise_id.is.null`,
                          { referencedTable: 'strength_sets' }
                      )
            return filtered.order('started_at', { ascending: false }).limit(limit)
        },
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_STRENGTH_WORKOUTS_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_STRENGTH_WORKOUTS_SELECT_ERR)

    const parsed = z.array(strengthHistoryRowSchema).safeParse(data)
    if (!parsed.success)
        return yield* parseError(
            parsed.error.issues,
            ErrorCode.TRAINING_STRENGTH_WORKOUTS_SELECT_PARSE
        )

    return {
        history: parsed.data.map((row) => ({ activityId: row.id, localDate: row.local_date })),
        sets: parsed.data.flatMap((row) =>
            row.strength_sets.map((set) => ({
                activityId: row.id,
                exercise: set.exercise,
                sourceExerciseId: set.source_exercise_id,
                reps: set.reps,
                loadKg: set.load_kg,
            }))
        ),
    }
})

export const selectRidesInRange = Effect.fn('selectRidesInRange')(function* (
    supabase: TrainingClient,
    userId: string,
    from: string,
    to: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(
                    selectColumns(DbTables.ACTIVITIES, [
                        'local_date',
                        'distance_m',
                        'moving_time_s',
                        'avg_hr',
                    ])
                )
                .eq('user_id', userId)
                .eq('category', 'ride')
                .is('deleted_at', null)
                .gte('local_date', from)
                .lte('local_date', to),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_RIDES_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_RIDES_SELECT_ERR)

    const parsed = z.array(rideRowSchema).safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_RIDES_SELECT_PARSE)

    return parsed.data.map((row) => ({
        localDate: row.local_date,
        distanceM: row.distance_m,
        movingTimeS: row.moving_time_s,
        avgHr: row.avg_hr,
    }))
})

// Strength workouts bounded by `from` and `to` (plain YYYY-MM-DD), oldest first, each with its sets.
// The sets are embedded: PostgREST's max rows counts only the workouts of the top level, so a long
// range cannot be cut short the way a separate read of thousands of set rows would be.
export const selectStrengthWorkoutsInRange = Effect.fn('selectStrengthWorkoutsInRange')(function* (
    supabase: TrainingClient,
    userId: string,
    from: string,
    to: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(
                    'id, local_date, strength_sets(exercise, exercise_image_url, source_exercise_id, reps, load_kg)'
                )
                .eq('user_id', userId)
                .eq('strength_sets.user_id', userId)
                .eq('category', 'strength')
                .is('deleted_at', null)
                .gte('local_date', from)
                .lte('local_date', to)
                .order('started_at', { ascending: true }),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_STRENGTH_WORKOUTS_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_STRENGTH_WORKOUTS_SELECT_ERR)

    const parsed = z.array(workoutWithSetsRowSchema).safeParse(data)
    if (!parsed.success)
        return yield* parseError(
            parsed.error.issues,
            ErrorCode.TRAINING_STRENGTH_WORKOUTS_SELECT_PARSE
        )

    return parsed.data.map((row) => ({
        activityId: row.id,
        localDate: row.local_date,
        sets: row.strength_sets.map((set) => ({
            activityId: row.id,
            exercise: set.exercise,
            exerciseImageUrl: set.exercise_image_url,
            sourceExerciseId: set.source_exercise_id,
            reps: set.reps,
            loadKg: set.load_kg,
        })),
    }))
})

const UNIQUE_VIOLATION = '23505'

// Inserts an activity imported from a provider. The unique (user, source, source_id) index makes a
// repeated import (two presses of Sync) a no-op: that case reports `created: false`.
const insertProviderActivity = Effect.fn('insertProviderActivity')(function* (
    supabase: TrainingClient,
    userId: string,
    row: (NewZeppActivityRow & { source: 'zepp' }) | (NewCorosActivityRow & { source: 'coros' }),
    codes: { call: ErrorCode; returned: ErrorCode }
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .insert({ ...row, user_id: userId })
                .select(selectColumns(DbTables.ACTIVITIES, ['id']))
                .single(),
        catch: (cause) => new ActivityWriteError({ cause: String(cause), error_hash: codes.call }),
    })

    if (error?.code === UNIQUE_VIOLATION) return { created: false as const }
    if (error) return yield* writeError(error, codes.returned)
    if (data === null)
        return yield* new ActivityWriteError({
            cause: 'insert returned no row',
            error_hash: codes.returned,
        })
    return { created: true as const, id: data.id }
})

export const insertZeppActivity = (
    supabase: TrainingClient,
    userId: string,
    row: NewZeppActivityRow
) =>
    insertProviderActivity(
        supabase,
        userId,
        { ...row, source: 'zepp' },
        {
            call: ErrorCode.TRAINING_ZEPP_ACTIVITY_INSERT,
            returned: ErrorCode.TRAINING_ZEPP_ACTIVITY_INSERT_ERR,
        }
    )

export const insertCorosActivity = (
    supabase: TrainingClient,
    userId: string,
    row: NewCorosActivityRow
) =>
    insertProviderActivity(
        supabase,
        userId,
        { ...row, source: 'coros' },
        {
            call: ErrorCode.TRAINING_COROS_ACTIVITY_INSERT,
            returned: ErrorCode.TRAINING_COROS_ACTIVITY_INSERT_ERR,
        }
    )

export const selectZeppActivityIds = Effect.fn('selectZeppActivityIds')(function* (
    supabase: TrainingClient,
    userId: string,
    sourceIds: string[]
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(selectColumns(DbTables.ACTIVITIES, ['id', 'source_id']))
                .eq('user_id', userId)
                .eq('source', 'zepp')
                .in('source_id', sourceIds),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR)
    const parsed = z.array(z.object({ id: z.string(), source_id: z.string() })).safeParse(data)
    if (!parsed.success)
        return yield* new ActivityQueryError({
            cause: 'zepp activity rows failed schema validation',
            error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR,
        })
    return parsed.data.map((row) => ({ id: row.id, sourceId: row.source_id }))
})

export const selectActivityIdsWithoutTrack = Effect.fn('selectActivityIdsWithoutTrack')(function* (
    supabase: TrainingClient,
    userId: string,
    activityIds: string[]
) {
    const withoutTrack = new Set<string>()
    for (let start = 0; start < activityIds.length; start += TRACK_ID_CHUNK_SIZE) {
        const chunk = activityIds.slice(start, start + TRACK_ID_CHUNK_SIZE)
        const { data, error } = yield* Effect.tryPromise({
            try: () =>
                supabase
                    .from(DbTables.ACTIVITIES)
                    .select(selectColumns(DbTables.ACTIVITIES, ['id']))
                    .eq('user_id', userId)
                    .in('id', chunk)
                    .is('track', null),
            catch: (cause) =>
                new ActivityQueryError({
                    cause: String(cause),
                    error_hash: ErrorCode.TRAINING_TRACK_SELECT,
                }),
        })

        if (error) return yield* queryError(error, ErrorCode.TRAINING_TRACK_SELECT_ERR)
        const parsed = z.array(z.object({ id: z.string() })).safeParse(data)
        if (!parsed.success)
            return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_TRACK_SELECT_PARSE)
        parsed.data.forEach((row) => withoutTrack.add(row.id))
    }
    return withoutTrack
})

export const updateTrack = Effect.fn('updateTrack')(function* (
    supabase: TrainingClient,
    userId: string,
    activityId: string,
    { track, bestEfforts }: { track: Track; bestEfforts: BestEfforts | null }
) {
    const update: DerivedColumnsUpdate = { track, best_efforts: bestEfforts }
    const { error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .update(update)
                .eq('id', activityId)
                .eq('user_id', userId),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_TRACK_UPDATE,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_TRACK_UPDATE_ERR)
})

export const selectBestEffortTargets = Effect.fn('selectBestEffortTargets')(function* (
    supabase: TrainingClient,
    userId: string,
    sport: EnduranceSport,
    afterId: string | null,
    limit: number
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () => {
            const query = supabase
                .from(DbTables.ACTIVITIES)
                .select(selectColumns(DbTables.ACTIVITIES, ['id', 'track']))
                .eq('user_id', userId)
                .eq('category', sport)
                .is('deleted_at', null)
                .not('track', 'is', null)
                .or(`best_efforts.is.null,best_efforts->>v.neq.${BEST_EFFORTS[sport].version}`)
                .order('id', { ascending: true })
                .limit(limit)
            return afterId === null ? query : query.gt('id', afterId)
        },
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_BEST_EFFORTS_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_BEST_EFFORTS_SELECT_ERR)

    const parsed = z.array(z.object({ id: z.string(), track: z.unknown() })).safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_BEST_EFFORTS_SELECT_PARSE)
    return parsed.data.map((row) => ({ activityId: row.id, track: parseTrack(row.track) }))
})

export const updateBestEfforts = Effect.fn('updateBestEfforts')(function* (
    supabase: TrainingClient,
    userId: string,
    activityId: string,
    bestEfforts: BestEfforts
) {
    const update: DerivedColumnsUpdate = { best_efforts: bestEfforts }
    const { error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .update(update)
                .eq('id', activityId)
                .eq('user_id', userId),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_BEST_EFFORTS_UPDATE,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_BEST_EFFORTS_UPDATE_ERR)
})

export const selectSourceIds = Effect.fn('selectSourceIds')(function* (
    supabase: TrainingClient,
    userId: string,
    source: ActivitySource,
    sourceIds: string[]
) {
    if (sourceIds.length === 0) return new Set<string>()

    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(selectColumns(DbTables.ACTIVITIES, ['source_id']))
                .eq('user_id', userId)
                .eq('source', source)
                .in('source_id', sourceIds),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR)
    const parsed = z.array(z.object({ source_id: z.string().nullable() })).safeParse(data)
    if (!parsed.success)
        return yield* new ActivityQueryError({
            cause: 'source_id rows failed schema validation',
            error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR,
        })
    return new Set(parsed.data.flatMap((row) => row.source_id ?? []))
})

const isoAround = (centre: string, windowSeconds: number) => {
    const middle = Date.parse(centre)
    return {
        from: new Date(middle - windowSeconds * 1000).toISOString(),
        to: new Date(middle + windowSeconds * 1000).toISOString(),
    }
}

export const selectIdNearStartedAt = Effect.fn('selectIdNearStartedAt')(function* (
    supabase: TrainingClient,
    userId: string,
    startedAt: string,
    windowSeconds: number,
    excludeSource?: ActivitySource
) {
    const { from, to } = isoAround(startedAt, windowSeconds)

    const { data, error } = yield* Effect.tryPromise({
        try: () => {
            const query = supabase
                .from(DbTables.ACTIVITIES)
                .select(selectColumns(DbTables.ACTIVITIES, ['id']))
                .eq('user_id', userId)
                .gte('started_at', from)
                .lte('started_at', to)
                .is('deleted_at', null)
            return (excludeSource === undefined ? query : query.neq('source', excludeSource))
                .limit(1)
                .maybeSingle()
        },
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR)
    return data === null ? null : data.id
})

export const selectStartedAtsBetween = Effect.fn('selectStartedAtsBetween')(function* (
    supabase: TrainingClient,
    userId: string,
    from: string,
    to: string,
    excludeSource?: ActivitySource
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () => {
            const query = supabase
                .from(DbTables.ACTIVITIES)
                .select(selectColumns(DbTables.ACTIVITIES, ['started_at']))
                .eq('user_id', userId)
                .gte('started_at', from)
                .lte('started_at', to)
                .is('deleted_at', null)
            return excludeSource === undefined ? query : query.neq('source', excludeSource)
        },
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR)
    const parsed = z.array(z.object({ started_at: z.string() })).safeParse(data)
    if (!parsed.success)
        return yield* new ActivityQueryError({
            cause: 'started_at rows failed schema validation',
            error_hash: ErrorCode.TRAINING_ZEPP_ACTIVITY_SELECT_ERR,
        })
    return parsed.data.map((row) => row.started_at)
})

const reclassifyRowSchema = z.object({
    id: z.string(),
    distance_m: numeric,
    moving_time_s: numeric,
    elapsed_time_s: numeric,
    run_type: z.enum(RUN_TYPES).nullable(),
})

// The live runs of the user whose type was not set by hand, the ones a rules change reclassifies.
export const selectRunsForReclassify = Effect.fn('selectRunsForReclassify')(function* (
    supabase: TrainingClient,
    userId: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .select(
                    selectColumns(DbTables.ACTIVITIES, [
                        'id',
                        'distance_m',
                        'moving_time_s',
                        'elapsed_time_s',
                        'run_type',
                    ])
                )
                .eq('user_id', userId)
                .eq('category', 'run')
                .eq('run_type_manual', false)
                .is('deleted_at', null),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_RUN_TYPE_SELECT,
            }),
    })

    if (error) return yield* queryError(error, ErrorCode.TRAINING_RUN_TYPE_SELECT_ERR)

    const parsed = z.array(reclassifyRowSchema).safeParse(data)
    if (!parsed.success)
        return yield* parseError(parsed.error.issues, ErrorCode.TRAINING_RUN_TYPE_SELECT_PARSE)

    return parsed.data.map((row) => ({
        id: row.id,
        distanceM: row.distance_m,
        movingTimeS: row.moving_time_s,
        elapsedTimeS: row.elapsed_time_s,
        runType: row.run_type,
    }))
})

// PostgREST sends in() filters in the URL, so long id lists are split to keep it short.
const RUN_TYPE_UPDATE_CHUNK = 100

export const updateRunTypes = Effect.fn('updateRunTypes')(function* (
    supabase: TrainingClient,
    userId: string,
    ids: string[],
    runType: RunType | null
) {
    for (let start = 0; start < ids.length; start += RUN_TYPE_UPDATE_CHUNK) {
        const chunk = ids.slice(start, start + RUN_TYPE_UPDATE_CHUNK)
        const { error } = yield* Effect.tryPromise({
            try: () =>
                supabase
                    .from(DbTables.ACTIVITIES)
                    .update({ run_type: runType })
                    .eq('user_id', userId)
                    .in('id', chunk),
            catch: (cause) =>
                new ActivityWriteError({
                    cause: String(cause),
                    error_hash: ErrorCode.TRAINING_RUN_TYPE_UPDATE,
                }),
        })

        if (error) return yield* writeError(error, ErrorCode.TRAINING_RUN_TYPE_UPDATE_ERR)
    }
})

export const setActivityRunType = Effect.fn('setActivityRunType')(function* (
    supabase: TrainingClient,
    userId: string,
    activityId: string,
    value: { runType: RunType | null; manual: boolean }
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITIES)
                .update({ run_type: value.runType, run_type_manual: value.manual })
                .eq('id', activityId)
                .eq('user_id', userId)
                .eq('category', 'run')
                .is('deleted_at', null)
                .select(selectColumns(DbTables.ACTIVITIES, ['id'])),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_RUN_TYPE_SET,
            }),
    })

    if (error) return yield* writeError(error, ErrorCode.TRAINING_RUN_TYPE_SET_ERR)
    return (data?.length ?? 0) > 0
})

const bestEffortActivityRowSchema = z.object({
    id: z.string(),
    local_date: z.string(),
    distance_m: numeric,
    best_efforts: z.unknown(),
})

export const selectBestEffortActivities = Effect.fn('selectBestEffortActivities')(function* (
    supabase: TrainingClient,
    userId: string,
    sport: EnduranceSport
) {
    const activities: BestEffortActivity[] = []
    for (let offset = 0; ; offset += RUNS_PAGE_SIZE) {
        const { data, error } = yield* Effect.tryPromise({
            try: () =>
                supabase
                    .from(DbTables.ACTIVITIES)
                    .select(
                        selectColumns(DbTables.ACTIVITIES, [
                            'id',
                            'local_date',
                            'distance_m',
                            'best_efforts',
                        ])
                    )
                    .eq('user_id', userId)
                    .eq('category', sport)
                    .is('deleted_at', null)
                    .not('best_efforts', 'is', null)
                    .order('started_at', { ascending: true })
                    .order('id', { ascending: true })
                    .range(offset, offset + RUNS_PAGE_SIZE - 1),
            catch: (cause) =>
                new ActivityQueryError({
                    cause: String(cause),
                    error_hash: ErrorCode.TRAINING_BEST_EFFORT_RUNS_SELECT,
                }),
        })

        if (error) return yield* queryError(error, ErrorCode.TRAINING_BEST_EFFORT_RUNS_SELECT_ERR)

        const parsed = z.array(bestEffortActivityRowSchema).safeParse(data)
        if (!parsed.success)
            return yield* parseError(
                parsed.error.issues,
                ErrorCode.TRAINING_BEST_EFFORT_RUNS_SELECT_PARSE
            )

        for (const row of parsed.data) {
            const bestEfforts = parseBestEfforts(row.best_efforts)
            if (!bestEfforts) continue
            activities.push({
                activityId: row.id,
                localDate: row.local_date,
                distanceM: row.distance_m,
                bestEfforts,
            })
        }
        if (parsed.data.length < RUNS_PAGE_SIZE) return activities
    }
})

const runOptionRowSchema = activityRowSchema.pick({
    id: true,
    name: true,
    local_date: true,
    distance_m: true,
    moving_time_s: true,
    elapsed_time_s: true,
    avg_speed_mps: true,
    avg_hr: true,
})

export const selectRunOptions = Effect.fn('selectRunOptions')(function* (
    supabase: TrainingClient,
    userId: string
) {
    const runs: RunOptionDTO[] = []
    for (let offset = 0; ; offset += RUNS_PAGE_SIZE) {
        const { data, error } = yield* Effect.tryPromise({
            try: () =>
                supabase
                    .from(DbTables.ACTIVITIES)
                    .select(
                        selectColumns(DbTables.ACTIVITIES, [
                            'id',
                            'name',
                            'local_date',
                            'distance_m',
                            'moving_time_s',
                            'elapsed_time_s',
                            'avg_speed_mps',
                            'avg_hr',
                        ])
                    )
                    .eq('user_id', userId)
                    .eq('category', 'run')
                    .is('deleted_at', null)
                    .order('started_at', { ascending: false })
                    .order('id', { ascending: false })
                    .range(offset, offset + RUNS_PAGE_SIZE - 1),
            catch: (cause) =>
                new ActivityQueryError({
                    cause: String(cause),
                    error_hash: ErrorCode.TRAINING_RUN_OPTIONS_SELECT,
                }),
        })

        if (error) return yield* queryError(error, ErrorCode.TRAINING_RUN_OPTIONS_SELECT_ERR)

        const parsed = z.array(runOptionRowSchema).safeParse(data)
        if (!parsed.success)
            return yield* parseError(
                parsed.error.issues,
                ErrorCode.TRAINING_RUN_OPTIONS_SELECT_PARSE
            )

        for (const row of parsed.data) {
            runs.push({
                id: row.id,
                name: row.name,
                localDate: row.local_date,
                distanceM: row.distance_m,
                movingTimeS: row.moving_time_s,
                elapsedTimeS: row.elapsed_time_s,
                avgSpeedMps: row.avg_speed_mps,
                avgHr: row.avg_hr,
            })
        }
        if (parsed.data.length < RUNS_PAGE_SIZE) return runs
    }
})
