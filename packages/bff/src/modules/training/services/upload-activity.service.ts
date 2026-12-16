import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { bestEffortsForCategory } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { isEnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import {
    DEFAULT_RUN_TYPE_RULES,
    type RunTypeRules,
} from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { localDateIn } from '@roxcoach/bff/core/utils/date.utils'
import { DUPLICATE_WINDOW_SECONDS } from '@roxcoach/bff/core/constants/import.constants'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    ActivityFileTooLargeError,
    CreateSbClientError,
    DuplicateActivityFileError,
    type ProfileQueryError,
    type WeeklyGoalsQueryError,
} from '@roxcoach/bff/lib/errors'
import { getWeeklyGoals } from '@roxcoach/bff/modules/athlete/services/get-weekly-goals.service'
import { getAthleteTimezone } from '@roxcoach/bff/modules/athlete/services/get-athlete-timezone.service'
import { classifyRun } from '@roxcoach/bff/modules/training/helpers/classify-run.helper'
import { labelHyroxLaps } from '@roxcoach/bff/modules/training/helpers/label-hyrox-laps.helper'
import { parseActivityFile } from '@roxcoach/bff/modules/training/helpers/parse-activity-file.helper'
import {
    deleteActivity,
    insertActivity,
    selectIdNearStartedAt,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { insertLaps } from '@roxcoach/bff/modules/training/repositories/activity-laps.repository'
import {
    insertActivityFile,
    selectFileIdBySha256,
} from '@roxcoach/bff/modules/training/repositories/activity-files.repository'
import {
    putActivityFile,
    removeActivityFile,
} from '@roxcoach/bff/modules/training/repositories/activity-files-storage.repository'
import type {
    LapRow,
    ParsedActivity,
    StorageClient,
    TrainingClient,
} from '@roxcoach/bff/modules/training/types'

type UploadInput = { bytes: Uint8Array; originalName: string; isHyrox: boolean }

type UploadClient = { supabase: TrainingClient; storage: StorageClient }

type UploadDeps = {
    getTimezone: (user: User) => Effect.Effect<string, ProfileQueryError | CreateSbClientError>
    getRunTypeRules: (
        user: User
    ) => Effect.Effect<RunTypeRules, WeeklyGoalsQueryError | CreateSbClientError>
    createClient: () => Effect.Effect<UploadClient, CreateSbClientError>
}

const MAX_FILE_BYTES = 10 * 1024 * 1024

const defaultDeps: UploadDeps = {
    getTimezone: getAthleteTimezone,
    getRunTypeRules: (user) => getWeeklyGoals(user).pipe(Effect.map((goals) => goals.runTypeRules)),
    createClient: () =>
        Effect.tryPromise({
            try: async () => {
                const client = await createDBServerClient()
                return { supabase: client, storage: client }
            },
            catch: (cause) =>
                new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
        }),
}

const duplicate = () =>
    new DuplicateActivityFileError({
        cause: 'the file or its activity already exists',
        error_hash: ErrorCode.TRAINING_FILE_DUPLICATE,
    })

const sha256Hex = (bytes: Uint8Array) =>
    Effect.promise(async () => {
        const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
        return Array.from(new Uint8Array(digest), (byte) =>
            byte.toString(16).padStart(2, '0')
        ).join('')
    })

const toLapRows = (parsed: ParsedActivity, isHyrox: boolean): LapRow[] => {
    const stations = isHyrox ? labelHyroxLaps(parsed.laps) : null
    return parsed.laps.map((lap, index) => ({
        lap_index: lap.lapIndex,
        name: lap.name,
        distance_m: lap.distanceM,
        elapsed_time_s: lap.elapsedTimeS,
        moving_time_s: lap.movingTimeS,
        avg_hr: lap.avgHr,
        avg_speed_mps: lap.avgSpeedMps,
        station: stations?.[index] ?? null,
    }))
}

// Checks, parses and stores one activity file as the signed-in user (publishable key). The object
// is written first; any later failure removes it and the activity, without masking the original error.
export const uploadActivity = Effect.fn('uploadActivity')(function* (
    user: User,
    input: UploadInput,
    deps: UploadDeps = defaultDeps
) {
    if (input.bytes.byteLength > MAX_FILE_BYTES)
        return yield* new ActivityFileTooLargeError({
            cause: `file is larger than ${MAX_FILE_BYTES} bytes`,
            error_hash: ErrorCode.TRAINING_FILE_TOO_LARGE,
        })

    const parsed = yield* parseActivityFile(input.bytes)
    const sha256 = yield* sha256Hex(input.bytes)
    const { supabase, storage } = yield* deps.createClient()

    const [sameFile, nearby, timezone, runTypeRules] = yield* Effect.all(
        [
            selectFileIdBySha256(supabase, user.id, sha256),
            selectIdNearStartedAt(supabase, user.id, parsed.startedAt, DUPLICATE_WINDOW_SECONDS),
            deps.getTimezone(user),
            deps
                .getRunTypeRules(user)
                .pipe(Effect.catch(() => Effect.succeed(DEFAULT_RUN_TYPE_RULES))),
        ],
        { concurrency: 'unbounded' }
    )
    if (sameFile !== null || nearby !== null) return yield* duplicate()

    const laps = toLapRows(parsed, input.isHyrox)
    const isLabelled = laps.some((lap) => lap.station !== null)
    const category = isLabelled ? 'hyrox' : parsed.category

    const fileId = crypto.randomUUID()
    const storagePath = `${user.id}/${fileId}.${parsed.format}`

    yield* putActivityFile(storage, storagePath, input.bytes, 'application/octet-stream')

    const track = isEnduranceSport(category) ? parsed.track : null

    return yield* Effect.gen(function* () {
        const activityId = yield* insertActivity(supabase, user.id, {
            sport_type: parsed.sportType,
            category,
            name: parsed.name,
            started_at: parsed.startedAt,
            local_date: localDateIn(parsed.startedAt, timezone),
            distance_m: parsed.distanceM,
            moving_time_s: parsed.movingTimeS,
            elapsed_time_s: parsed.elapsedTimeS,
            elevation_gain_m: parsed.elevationGainM,
            avg_hr: parsed.avgHr,
            max_hr: parsed.maxHr,
            avg_speed_mps: parsed.avgSpeedMps,
            calories: parsed.calories,
            hr_histogram: parsed.hrHistogram,
            pace_histogram: parsed.paceHistogram,
            hr_series: parsed.hrSeries,
            track,
            best_efforts: bestEffortsForCategory(category, track),
            run_type: category === 'run' ? classifyRun(parsed, runTypeRules) : null,
        })

        yield* Effect.gen(function* () {
            yield* Effect.all(
                [
                    insertLaps(supabase, user.id, activityId, laps),
                    insertActivityFile(supabase, user.id, {
                        id: fileId,
                        activity_id: activityId,
                        format: parsed.format,
                        storage_path: storagePath,
                        sha256,
                        size_bytes: input.bytes.byteLength,
                        original_name: input.originalName,
                        status: 'parsed',
                        error_code: null,
                    }),
                ],
                { concurrency: 'unbounded' }
            )
        }).pipe(
            Effect.onError(() => deleteActivity(supabase, user.id, activityId).pipe(Effect.ignore))
        )

        return { activityId }
    }).pipe(Effect.onError(() => removeActivityFile(storage, storagePath).pipe(Effect.ignore)))
})
