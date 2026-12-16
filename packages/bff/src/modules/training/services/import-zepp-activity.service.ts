import 'server-only'

import { Effect } from 'effect'
import { DUPLICATE_WINDOW_SECONDS } from '@roxcoach/bff/core/constants/import.constants'
import { localDateIn } from '@roxcoach/bff/core/utils/date.utils'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { ZeppImportError } from '@roxcoach/bff/lib/errors'
import { classifyRun } from '@roxcoach/bff/modules/training/helpers/classify-run.helper'
import { buildHrHistogram } from '@roxcoach/bff/modules/training/helpers/build-hr-histogram.helper'
import { buildPaceHistogram } from '@roxcoach/bff/modules/training/helpers/build-pace-histogram.helper'
import { bestEffortsForCategory } from '@roxcoach/bff/modules/training/helpers/build-best-efforts.helper'
import { buildTrack } from '@roxcoach/bff/modules/training/helpers/build-track.helper'
import {
    deleteActivity,
    insertZeppActivity,
    selectIdNearStartedAt,
    selectSourceIds,
    selectStartedAtsBetween,
    selectActivityIdsWithoutTrack,
    selectZeppActivityIds,
    updateTrack,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import {
    insertLaps,
    replaceLaps,
    selectActivityIdsWithLaps,
} from '@roxcoach/bff/modules/training/repositories/activity-laps.repository'
import type { ImportContext } from '@roxcoach/bff/modules/training/services/import-context.service'
import type { LapRow, ParsedLap } from '@roxcoach/bff/modules/training/types'
import type { AdaptedActivity, ZeppRunSummary } from '@roxcoach/bff/modules/zepp/types'

const toLapRows = (laps: ParsedLap[]): LapRow[] =>
    laps.map((lap) => ({
        lap_index: lap.lapIndex,
        name: lap.name,
        distance_m: lap.distanceM,
        elapsed_time_s: lap.elapsedTimeS,
        moving_time_s: lap.movingTimeS,
        avg_hr: lap.avgHr,
        avg_speed_mps: lap.avgSpeedMps,
        station: null,
    }))

export const findKnownZeppTrackIds = Effect.fn('findKnownZeppTrackIds')(function* (
    userId: string,
    trackIds: string[],
    context: ImportContext
) {
    return yield* selectSourceIds(context.supabase, userId, 'zepp', trackIds)
})

// The runs that start within the duplicate window of an activity the athlete already has from
// another source (for example a Zepp file uploaded by hand), found with one query for all of them.
export const findZeppDuplicateTrackIds = Effect.fn('findZeppDuplicateTrackIds')(function* (
    userId: string,
    trackIds: string[],
    context: ImportContext
) {
    if (trackIds.length === 0) return new Set<string>()

    const windowMs = DUPLICATE_WINDOW_SECONDS * 1000
    const startsMs = trackIds.map((id) => Number(id) * 1000)
    const existing = yield* selectStartedAtsBetween(
        context.supabase,
        userId,
        new Date(Math.min(...startsMs) - windowMs).toISOString(),
        new Date(Math.max(...startsMs) + windowMs).toISOString(),
        'zepp'
    )
    const existingMs = existing.map((iso) => Date.parse(iso))
    return new Set(
        trackIds.filter((id) =>
            existingMs.some((start) => Math.abs(start - Number(id) * 1000) <= windowMs)
        )
    )
})

export const importZeppActivity = Effect.fn('importZeppActivity')(function* (
    userId: string,
    summary: ZeppRunSummary,
    activity: AdaptedActivity,
    context: ImportContext
) {
    const { supabase, timeZone, runTypeRules } = context
    const localDate = yield* Effect.try({
        try: () => localDateIn(activity.startedAt, timeZone),
        catch: () =>
            new ZeppImportError({
                cause: 'Could not calculate the athlete-local run date',
                error_hash: ErrorCode.ZEPP_IMPORT,
            }),
    })

    const nearby = yield* selectIdNearStartedAt(
        supabase,
        userId,
        activity.startedAt,
        DUPLICATE_WINDOW_SECONDS,
        'zepp'
    )
    if (nearby !== null) return { created: false }

    const track = buildTrack(activity.samples, activity.startedAt)
    const inserted = yield* insertZeppActivity(supabase, userId, {
        source_id: summary.trackId,
        sport_type: activity.sportType,
        category: activity.category,
        name: activity.name,
        started_at: activity.startedAt,
        local_date: localDate,
        distance_m: activity.distanceM,
        moving_time_s: activity.movingTimeS,
        elapsed_time_s: activity.elapsedTimeS,
        elevation_gain_m: activity.elevationGainM,
        avg_hr: activity.avgHr,
        max_hr: activity.maxHr,
        avg_speed_mps: activity.avgSpeedMps,
        calories: activity.calories,
        hr_histogram: buildHrHistogram(activity.samples),
        pace_histogram: buildPaceHistogram(activity.samples),
        run_type: activity.category === 'run' ? classifyRun(activity, runTypeRules) : null,
        track,
        best_efforts: bestEffortsForCategory(activity.category, track),
    })
    if (!inserted.created || activity.laps.length === 0) return { created: inserted.created }

    // Without its laps the run would look imported and never be split, so it is removed and the
    // next sync imports it again.
    yield* insertLaps(supabase, userId, inserted.id, toLapRows(activity.laps)).pipe(
        Effect.onError(() => deleteActivity(supabase, userId, inserted.id).pipe(Effect.ignore))
    )
    return { created: true }
})

// The Zepp runs already imported that miss their laps (imported before laps existed) or their track
// (imported before the track existed), by track id, with which of the two is missing.
export const findZeppRunsToBackfill = Effect.fn('findZeppRunsToBackfill')(function* (
    userId: string,
    trackIds: string[],
    context: ImportContext
) {
    const result = new Map<string, { activityId: string; laps: boolean; track: boolean }>()
    if (trackIds.length === 0) return result

    const activities = yield* selectZeppActivityIds(context.supabase, userId, trackIds)
    if (activities.length === 0) return result
    const ids = activities.map((activity) => activity.id)
    const withLaps = yield* selectActivityIdsWithLaps(context.supabase, userId, ids)
    const withoutTrack = yield* selectActivityIdsWithoutTrack(context.supabase, userId, ids)
    for (const activity of activities) {
        const laps = !withLaps.has(activity.id)
        const track = withoutTrack.has(activity.id)
        if (laps || track) result.set(activity.sourceId, { activityId: activity.id, laps, track })
    }
    return result
})

// Writes only the parts an imported run is missing, from a fresh adaptation of its detail.
export const backfillZeppRun = Effect.fn('backfillZeppRun')(function* (
    userId: string,
    activityId: string,
    missing: { laps: boolean; track: boolean },
    activity: AdaptedActivity,
    context: ImportContext
) {
    if (missing.laps)
        yield* replaceLaps(context.supabase, userId, activityId, toLapRows(activity.laps))
    if (missing.track) {
        const track = buildTrack(activity.samples, activity.startedAt)
        yield* updateTrack(context.supabase, userId, activityId, {
            track,
            bestEfforts: bestEffortsForCategory(activity.category, track),
        })
    }
})
