import 'server-only'

import { Effect } from 'effect'
import { bestEffortsForCategory } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { parseActivityFile } from '@roxcoach/bff/modules/training/helpers/parse-activity-file.helper'
import {
    selectBackfillTargets,
    updateHistograms,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { getActivityFile } from '@roxcoach/bff/modules/training/repositories/activity-files-storage.repository'
import type { StorageReadClient, TrainingClient } from '@roxcoach/bff/modules/training/types'

type BackfillClient = TrainingClient & StorageReadClient

type Target = {
    activityId: string
    category: string
    storagePath: string
    missing: {
        hrHistogram: boolean
        paceHistogram: boolean
        hrSeries: boolean
        track: boolean
        category: boolean
    }
}

// Only the activity id and the error code: never a path, a file name or file content.
type BackfillFailure = { activityId: string; errorCode: string }

type BackfillResult = {
    updated: number
    skipped: number
    failed: number
    failures: BackfillFailure[]
}

const processTarget = (client: BackfillClient, userId: string, target: Target) =>
    Effect.gen(function* () {
        const bytes = yield* getActivityFile(client, target.storagePath)
        const parsed = yield* parseActivityFile(bytes)
        const { missing } = target
        // A cycling file stored as `other` only becomes a ride (with its track) when it parses as
        // one now: an indoor ride still parses as `other` and keeps no track.
        const becomesRide = missing.category && parsed.category === 'ride'
        const writesTrack = missing.track && (!missing.category || becomesRide)
        const track = writesTrack ? parsed.track : null
        const values = {
            hrHistogram: missing.hrHistogram ? parsed.hrHistogram : null,
            paceHistogram: missing.paceHistogram ? parsed.paceHistogram : null,
            hrSeries: missing.hrSeries ? parsed.hrSeries : null,
            track,
            bestEfforts: track === null ? null : bestEffortsForCategory(target.category, track),
            category: becomesRide ? ('ride' as const) : null,
        }
        if (Object.values(values).every((value) => value === null)) return 'skipped' as const
        yield* updateHistograms(client, userId, target.activityId, values)
        return 'updated' as const
    })

// Recomputes the HR and pace histograms, the heart rate series and (runs and rides) the track of
// every activity of the user missing one, from the stored file, and writes only the missing ones.
// A cycling file stored as `other` becomes a ride. A target with nothing left to write is skipped.
// Sequential and resumable: only rows still null are selected, so a rerun picks up the rest. A
// file that fails is counted and skipped, it never stops the run.
export const backfillHistograms = Effect.fn('backfillHistograms')(function* (
    client: BackfillClient,
    userId: string
) {
    const targets = yield* selectBackfillTargets(client, userId)
    const failures: BackfillFailure[] = []
    let updated = 0
    let skipped = 0

    for (const target of targets) {
        const outcome = yield* processTarget(client, userId, target).pipe(
            Effect.catch((error) =>
                Effect.succeed({ activityId: target.activityId, errorCode: error.error_hash })
            )
        )
        if (outcome === 'updated') updated += 1
        else if (outcome === 'skipped') skipped += 1
        else failures.push(outcome)
    }

    const result: BackfillResult = { updated, skipped, failed: failures.length, failures }
    return result
})
