import 'server-only'

import { Effect } from 'effect'
import { DUPLICATE_WINDOW_SECONDS } from '@roxcoach/bff/core/constants/import.constants'
import { selectStartedAtsBetween } from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { ImportContext } from '@roxcoach/bff/modules/training/services/import-context.service'
import type { ActivitySource } from '@roxcoach/bff/modules/training/types'

type ActivityStart = { id: string; startMs: number }

// The provider activities that start within the duplicate window of one the athlete already has from
// another source (for example a file uploaded by hand), found with one query for all of them.
export const findIdsNearOtherSources = Effect.fn('findIdsNearOtherSources')(function* (
    userId: string,
    starts: ActivityStart[],
    source: ActivitySource,
    context: ImportContext
) {
    if (starts.length === 0) return new Set<string>()

    const windowMs = DUPLICATE_WINDOW_SECONDS * 1000
    const startsMs = starts.map(({ startMs }) => startMs)
    const existing = yield* selectStartedAtsBetween(
        context.supabase,
        userId,
        new Date(Math.min(...startsMs) - windowMs).toISOString(),
        new Date(Math.max(...startsMs) + windowMs).toISOString(),
        source
    )
    const existingMs = existing.map((iso) => Date.parse(iso))
    return new Set(
        starts.flatMap(({ id, startMs }) =>
            existingMs.some((other) => Math.abs(other - startMs) <= windowMs) ? [id] : []
        )
    )
})
