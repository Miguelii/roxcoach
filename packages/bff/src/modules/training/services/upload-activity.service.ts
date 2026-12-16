import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import {
    DEFAULT_RUN_TYPE_RULES,
    type RunTypeRules,
} from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { DUPLICATE_WINDOW_SECONDS } from '@roxcoach/bff/core/constants/import.constants'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    CreateSbClientError,
    DuplicateActivityFileError,
    type ProfileQueryError,
    type WeeklyGoalsQueryError,
} from '@roxcoach/bff/lib/errors'
import { getWeeklyGoals } from '@roxcoach/bff/modules/athlete/services/get-weekly-goals.service'
import { getAthleteTimezone } from '@roxcoach/bff/modules/athlete/services/get-athlete-timezone.service'
import { parseActivityFile } from '@roxcoach/bff/modules/training/helpers/parse-activity-file.helper'
import {
    insertActivity,
    selectIdNearStartedAt,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { selectFileIdBySha256 } from '@roxcoach/bff/modules/training/repositories/activity-files.repository'
import {
    requireActivityFileSize,
    sha256Hex,
    storeActivityFile,
} from '@roxcoach/bff/modules/training/services/store-activity-file.service'
import type { StorageClient, TrainingClient } from '@roxcoach/bff/modules/training/types'

type UploadInput = { bytes: Uint8Array; originalName: string; isHyrox: boolean }

type UploadClient = { supabase: TrainingClient; storage: StorageClient }

type UploadDeps = {
    getTimezone: (user: User) => Effect.Effect<string, ProfileQueryError | CreateSbClientError>
    getRunTypeRules: (
        user: User
    ) => Effect.Effect<RunTypeRules, WeeklyGoalsQueryError | CreateSbClientError>
    createClient: () => Effect.Effect<UploadClient, CreateSbClientError>
}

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

// Checks, parses and stores one activity file as the signed-in user (publishable key).
export const uploadActivity = Effect.fn('uploadActivity')(function* (
    user: User,
    input: UploadInput,
    deps: UploadDeps = defaultDeps
) {
    yield* requireActivityFileSize(input.bytes)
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

    const activityId = yield* storeActivityFile(
        user.id,
        {
            parsed,
            bytes: input.bytes,
            sha256,
            originalName: input.originalName,
            isHyrox: input.isHyrox,
            timeZone: timezone,
            runTypeRules,
        },
        { supabase, storage, insert: (row) => insertActivity(supabase, user.id, row) }
    )
    if (activityId === null) return yield* duplicate()
    return { activityId }
})
