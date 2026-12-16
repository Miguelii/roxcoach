import 'server-only'

import { Effect } from 'effect'
import { z } from 'zod'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import {
    ActivityQueryError,
    ActivityWriteError,
    DuplicateActivityFileError,
} from '@roxcoach/bff/lib/errors'
import type {
    ClearableSource,
    NewActivityFileRow,
    TrainingClient,
} from '@roxcoach/bff/modules/training/types'
import { selectColumns } from '@roxcoach/bff/core/db/columns'
import { DbTables } from '@roxcoach/bff/core/db/tables'

const UNIQUE_VIOLATION = '23505'
const PATH_PAGE_SIZE = 1000

// Only the code and the message of a returned error are kept (details can echo the row, which
// carries the original file name).
export const insertActivityFile = Effect.fn('insertActivityFile')(function* (
    supabase: TrainingClient,
    userId: string,
    row: NewActivityFileRow
) {
    const { error } = yield* Effect.tryPromise({
        try: () => supabase.from(DbTables.ACTIVITY_FILES).insert({ ...row, user_id: userId }),
        catch: (cause) =>
            new ActivityWriteError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_FILE_ROW_INSERT,
            }),
    })

    if (error?.code === UNIQUE_VIOLATION)
        return yield* new DuplicateActivityFileError({
            cause: 'unique (user_id, sha256) violated',
            error_hash: ErrorCode.TRAINING_FILE_DUPLICATE,
        })
    if (error)
        return yield* new ActivityWriteError({
            cause: `${error.code}: ${error.message}`,
            error_hash: ErrorCode.TRAINING_FILE_ROW_INSERT_ERR,
        })
})

// Cheap pre-check so a known duplicate never uploads an object. The unique index still decides races.
export const selectFileIdBySha256 = Effect.fn('selectFileIdBySha256')(function* (
    supabase: TrainingClient,
    userId: string,
    sha256: string
) {
    const { data, error } = yield* Effect.tryPromise({
        try: () =>
            supabase
                .from(DbTables.ACTIVITY_FILES)
                .select(selectColumns(DbTables.ACTIVITY_FILES, ['id']))
                .eq('user_id', userId)
                .eq('sha256', sha256)
                .maybeSingle(),
        catch: (cause) =>
            new ActivityQueryError({
                cause: String(cause),
                error_hash: ErrorCode.TRAINING_FILE_HASH_LOOKUP,
            }),
    })

    if (error)
        return yield* new ActivityQueryError({
            cause: `${error.code}: ${error.message}`,
            error_hash: ErrorCode.TRAINING_FILE_HASH_LOOKUP_ERR,
        })

    return data?.id ?? null
})

export const selectSourceFilePaths = Effect.fn('selectSourceFilePaths')(function* (
    supabase: TrainingClient,
    userId: string,
    source: ClearableSource
) {
    const paths: string[] = []
    for (let from = 0; ; from += PATH_PAGE_SIZE) {
        const { data, error } = yield* Effect.tryPromise({
            try: () =>
                supabase
                    .from(DbTables.ACTIVITY_FILES)
                    .select('storage_path, activities!inner(source)')
                    .eq('user_id', userId)
                    .eq('activities.source', source)
                    .order('id')
                    .range(from, from + PATH_PAGE_SIZE - 1),
            catch: (cause) =>
                new ActivityQueryError({
                    cause: String(cause),
                    error_hash: ErrorCode.TRAINING_SOURCE_FILES_SELECT,
                }),
        })
        if (error)
            return yield* new ActivityQueryError({
                cause: `${error.code}: ${error.message}`,
                error_hash: ErrorCode.TRAINING_SOURCE_FILES_SELECT_ERR,
            })
        const parsed = z.array(z.object({ storage_path: z.string() })).safeParse(data)
        if (!parsed.success)
            return yield* new ActivityQueryError({
                cause: 'storage_path rows failed schema validation',
                error_hash: ErrorCode.TRAINING_SOURCE_FILES_SELECT_ERR,
            })
        paths.push(...parsed.data.map((row) => row.storage_path))
        if (parsed.data.length < PATH_PAGE_SIZE) return paths
    }
})
