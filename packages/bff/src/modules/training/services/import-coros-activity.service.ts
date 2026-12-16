import 'server-only'

import { Effect } from 'effect'
import { DUPLICATE_WINDOW_SECONDS } from '@roxcoach/bff/core/constants/import.constants'
import { parseFit } from '@roxcoach/bff/modules/training/helpers/parse-fit.helper'
import {
    insertCorosActivity,
    selectIdNearStartedAt,
    selectSourceIds,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { selectFileIdBySha256 } from '@roxcoach/bff/modules/training/repositories/activity-files.repository'
import { findIdsNearOtherSources } from '@roxcoach/bff/modules/training/services/find-ids-near-other-sources.service'
import type { ImportContext } from '@roxcoach/bff/modules/training/services/import-context.service'
import {
    requireActivityFileSize,
    sha256Hex,
    storeActivityFile,
} from '@roxcoach/bff/modules/training/services/store-activity-file.service'
import type { StorageClient } from '@roxcoach/bff/modules/training/types'

type CorosFit = { id: string; bytes: Uint8Array }

// The ids travel in the query string, so a year of activities does not fit in one request.
const ID_CHUNK_SIZE = 100

export const findKnownCorosIds = Effect.fn('findKnownCorosIds')(function* (
    userId: string,
    ids: string[],
    context: ImportContext
) {
    const known = new Set<string>()
    for (let start = 0; start < ids.length; start += ID_CHUNK_SIZE) {
        const chunk = ids.slice(start, start + ID_CHUNK_SIZE)
        const found = yield* selectSourceIds(context.supabase, userId, 'coros', chunk)
        for (const id of found) known.add(id)
    }
    return known
})

export const findCorosDuplicateIds = (
    userId: string,
    activities: { id: string; startedAt: string | null }[],
    context: ImportContext
) =>
    findIdsNearOtherSources(
        userId,
        activities.flatMap(({ id, startedAt }) =>
            startedAt === null ? [] : [{ id, startMs: Date.parse(startedAt) }]
        ),
        'coros',
        context
    )

// `created` is false when the athlete already has the activity, from COROS or another source: the
// existing one, with its notes and perceived effort, is never rewritten.
export const importCorosActivity = Effect.fn('importCorosActivity')(function* (
    userId: string,
    fit: CorosFit,
    context: ImportContext,
    storage: StorageClient = context.supabase
) {
    yield* requireActivityFileSize(fit.bytes)
    const parsed = yield* parseFit(fit.bytes)
    const sha256 = yield* sha256Hex(fit.bytes)

    const { supabase, timeZone, runTypeRules } = context
    const sameFile = yield* selectFileIdBySha256(supabase, userId, sha256)
    if (sameFile !== null) return { created: false }
    const nearby = yield* selectIdNearStartedAt(
        supabase,
        userId,
        parsed.startedAt,
        DUPLICATE_WINDOW_SECONDS,
        'coros'
    )
    if (nearby !== null) return { created: false }

    const activityId = yield* storeActivityFile(
        userId,
        {
            parsed,
            bytes: fit.bytes,
            sha256,
            originalName: `coros-${fit.id}.fit`,
            isHyrox: false,
            timeZone,
            runTypeRules,
        },
        {
            supabase,
            storage,
            insert: (row) =>
                insertCorosActivity(supabase, userId, { ...row, source_id: fit.id }).pipe(
                    Effect.map((inserted) => (inserted.created ? inserted.id : null))
                ),
        }
    )
    return { created: activityId !== null }
})
