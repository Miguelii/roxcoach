import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError } from '@roxcoach/bff/lib/errors'
import {
    countActivitiesBySource,
    deleteActivitiesBySource,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { selectSourceFilePaths } from '@roxcoach/bff/modules/training/repositories/activity-files.repository'
import { removeActivityFiles } from '@roxcoach/bff/modules/training/repositories/activity-files-storage.repository'
import type {
    ClearableSource,
    StorageClient,
    TrainingClient,
} from '@roxcoach/bff/modules/training/types'

type SourceActivitiesDependencies = {
    createClient: () => Promise<TrainingClient>
}

type SourceFilesDependencies = {
    createClient: () => Promise<TrainingClient & StorageClient>
}

const FILE_REMOVE_BATCH = 100

const DEFAULT_DEPENDENCIES: SourceActivitiesDependencies = { createClient: createDBServerClient }

const createClientEffect = <Client>(dependencies: { createClient: () => Promise<Client> }) =>
    Effect.tryPromise({
        try: dependencies.createClient,
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
    })

export const countSourceActivities = Effect.fn('countSourceActivities')(function* (
    user: User,
    source: ClearableSource,
    dependencies: SourceActivitiesDependencies = DEFAULT_DEPENDENCIES
) {
    const supabase = yield* createClientEffect(dependencies)
    return yield* countActivitiesBySource(supabase, user.id, source)
})

export const clearSourceActivities = Effect.fn('clearSourceActivities')(function* (
    user: User,
    source: ClearableSource,
    dependencies: SourceActivitiesDependencies = DEFAULT_DEPENDENCIES
) {
    const supabase = yield* createClientEffect(dependencies)
    return yield* deleteActivitiesBySource(supabase, user.id, source)
})

// The files go first: if a removal fails the rows are still there, so clearing again finds the files
// that are left. The other order would leave files nobody can find.
export const clearSourceActivitiesWithFiles = Effect.fn('clearSourceActivitiesWithFiles')(
    function* (
        user: User,
        source: ClearableSource,
        dependencies: SourceFilesDependencies = { createClient: createDBServerClient }
    ) {
        const supabase = yield* createClientEffect(dependencies)
        const paths = yield* selectSourceFilePaths(supabase, user.id, source)
        for (let start = 0; start < paths.length; start += FILE_REMOVE_BATCH) {
            yield* removeActivityFiles(supabase, paths.slice(start, start + FILE_REMOVE_BATCH))
        }
        return yield* deleteActivitiesBySource(supabase, user.id, source)
    }
)
