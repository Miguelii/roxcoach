import 'server-only'

import { Effect } from 'effect'
import { parseActivityFile } from '@/_bff/modules/training/helpers/parse-activity-file.helper'
import {
    selectBackfillTargets,
    updateHistograms,
} from '@/_bff/modules/training/repositories/activities.repository'
import { getActivityFile } from '@/_bff/modules/training/repositories/activity-files-storage.repository'
import type { StorageReadClient, TrainingClient } from '@/_bff/modules/training/types'

type BackfillClient = TrainingClient & StorageReadClient

type Target = {
    activityId: string
    storagePath: string
    missing: { hrHistogram: boolean; paceHistogram: boolean; hrSeries: boolean; track: boolean }
}

// Only the activity id and the error code: never a path, a file name or file content.
type BackfillFailure = { activityId: string; errorCode: string }

type BackfillResult = { updated: number; failed: number; failures: BackfillFailure[] }

const processTarget = (client: BackfillClient, userId: string, target: Target) =>
    Effect.gen(function* () {
        const bytes = yield* getActivityFile(client, target.storagePath)
        const parsed = yield* parseActivityFile(bytes)
        const { missing } = target
        yield* updateHistograms(client, userId, target.activityId, {
            hrHistogram: missing.hrHistogram ? parsed.hrHistogram : null,
            paceHistogram: missing.paceHistogram ? parsed.paceHistogram : null,
            hrSeries: missing.hrSeries ? parsed.hrSeries : null,
            track: missing.track ? parsed.track : null,
        })
    })

// Recomputes the HR and pace histograms, the heart rate series and (runs only) the track of every
// activity of the user missing one, from the stored file, and writes only the missing ones.
// Sequential and resumable: only rows still null are selected, so a rerun picks up the rest. A
// file that fails is counted and skipped, it never stops the run.
export const backfillHistograms = Effect.fn('backfillHistograms')(function* (
    client: BackfillClient,
    userId: string
) {
    const targets = yield* selectBackfillTargets(client, userId)
    const failures: BackfillFailure[] = []
    let updated = 0

    for (const target of targets) {
        const failure = yield* processTarget(client, userId, target).pipe(
            Effect.as(null),
            Effect.catch((error) =>
                Effect.succeed({ activityId: target.activityId, errorCode: error.error_hash })
            )
        )
        if (failure === null) updated += 1
        else failures.push(failure)
    }

    const result: BackfillResult = { updated, failed: failures.length, failures }
    return result
})
