import 'server-only'

import { Effect } from 'effect'
import { isEnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import type { RunTypeRules } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { localDateIn } from '@roxcoach/bff/core/utils/date.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { ActivityFileTooLargeError, type ActivityWriteError } from '@roxcoach/bff/lib/errors'
import { bestEffortsForCategory } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { classifyRun } from '@roxcoach/bff/modules/training/helpers/classify-run.helper'
import { labelHyroxLaps } from '@roxcoach/bff/modules/training/helpers/label-hyrox-laps.helper'
import { deleteActivity } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { insertActivityFile } from '@roxcoach/bff/modules/training/repositories/activity-files.repository'
import {
    putActivityFile,
    removeActivityFile,
} from '@roxcoach/bff/modules/training/repositories/activity-files-storage.repository'
import { insertLaps } from '@roxcoach/bff/modules/training/repositories/activity-laps.repository'
import type {
    LapRow,
    NewActivityRow,
    ParsedActivity,
    StorageClient,
    TrainingClient,
} from '@roxcoach/bff/modules/training/types'

type ActivityFileInput = {
    parsed: ParsedActivity
    bytes: Uint8Array
    sha256: string
    originalName: string
    isHyrox: boolean
    timeZone: string
    runTypeRules: RunTypeRules
}

type StoreDependencies = {
    supabase: TrainingClient
    storage: StorageClient
    // Null when the activity already exists.
    insert: (row: NewActivityRow) => Effect.Effect<string | null, ActivityWriteError>
}

const MAX_FILE_BYTES = 10 * 1024 * 1024

export const requireActivityFileSize = (bytes: Uint8Array) =>
    bytes.byteLength > MAX_FILE_BYTES
        ? Effect.fail(
              new ActivityFileTooLargeError({
                  cause: `file is larger than ${MAX_FILE_BYTES} bytes`,
                  error_hash: ErrorCode.TRAINING_FILE_TOO_LARGE,
              })
          )
        : Effect.void

export const sha256Hex = (bytes: Uint8Array) =>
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

// The object is written first; any later failure removes it and the activity, without masking the
// original error. Null when the activity already existed, and then nothing new is kept.
export const storeActivityFile = Effect.fn('storeActivityFile')(function* (
    userId: string,
    input: ActivityFileInput,
    { supabase, storage, insert }: StoreDependencies
) {
    const { parsed, bytes, runTypeRules } = input
    const laps = toLapRows(parsed, input.isHyrox)
    const isLabelled = laps.some((lap) => lap.station !== null)
    const category = isLabelled ? 'hyrox' : parsed.category
    const track = isEnduranceSport(category) ? parsed.track : null

    const fileId = crypto.randomUUID()
    const storagePath = `${userId}/${fileId}.${parsed.format}`
    yield* putActivityFile(storage, storagePath, bytes, 'application/octet-stream')
    const removeFile = removeActivityFile(storage, storagePath).pipe(Effect.ignore)

    return yield* Effect.gen(function* () {
        const activityId = yield* insert({
            sport_type: parsed.sportType,
            category,
            name: parsed.name,
            started_at: parsed.startedAt,
            local_date: localDateIn(parsed.startedAt, input.timeZone),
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
        if (activityId === null) {
            yield* removeFile
            return null
        }

        yield* Effect.all(
            [
                insertLaps(supabase, userId, activityId, laps),
                insertActivityFile(supabase, userId, {
                    id: fileId,
                    activity_id: activityId,
                    format: parsed.format,
                    storage_path: storagePath,
                    sha256: input.sha256,
                    size_bytes: bytes.byteLength,
                    original_name: input.originalName,
                    status: 'parsed',
                    error_code: null,
                }),
            ],
            { concurrency: 'unbounded' }
        ).pipe(
            Effect.onError(() => deleteActivity(supabase, userId, activityId).pipe(Effect.ignore))
        )
        return activityId
    }).pipe(Effect.onError(() => removeFile))
})
