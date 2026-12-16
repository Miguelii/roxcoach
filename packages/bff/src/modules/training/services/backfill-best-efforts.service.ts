import 'server-only'

import { Effect } from 'effect'
import { ENDURANCE_SPORTS } from '@roxcoach/bff/core/constants/progress.constants'
import { buildBestEfforts } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import {
    selectBestEffortTargets,
    updateBestEfforts,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import type { TrainingClient } from '@roxcoach/bff/modules/training/types'
import type { Track } from '@roxcoach/bff/modules/training/types/progress'

type BackfillFailure = { activityId: string; errorCode: string }

type BackfillResult = {
    updated: number
    skipped: number
    failed: number
    failures: BackfillFailure[]
}

type PageTargets = { activityId: string; track: Track | null }[]

const PAGE_SIZE = 20

export const backfillBestEfforts = Effect.fn('backfillBestEfforts')(function* (
    client: TrainingClient,
    userId: string
) {
    const failures: BackfillFailure[] = []
    let updated = 0
    let skipped = 0

    for (const sport of ENDURANCE_SPORTS) {
        let cursor: string | null = null
        while (true) {
            const page: PageTargets = yield* selectBestEffortTargets(
                client,
                userId,
                sport,
                cursor,
                PAGE_SIZE
            )
            for (const target of page) {
                if (target.track === null) {
                    skipped += 1
                    continue
                }
                const outcome = yield* updateBestEfforts(
                    client,
                    userId,
                    target.activityId,
                    buildBestEfforts(target.track, sport)
                ).pipe(
                    Effect.as('updated' as const),
                    Effect.catch((error) =>
                        Effect.succeed({
                            activityId: target.activityId,
                            errorCode: error.error_hash,
                        })
                    )
                )
                if (outcome === 'updated') updated += 1
                else failures.push(outcome)
            }
            const last = page.at(-1)
            if (page.length < PAGE_SIZE || last === undefined) break
            cursor = last.activityId
        }
    }

    const result: BackfillResult = { updated, skipped, failed: failures.length, failures }
    return result
})
