import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect } from 'effect'
import { zoneBoundsBpm, type HrZoneBounds } from '@/_bff/core/constants/hr-zones.constants'
import { createDBServerClient } from '@/_bff/core/db'
import { ErrorCode } from '@/_bff/lib/error-codes'
import { CreateSbClientError, type ProfileQueryError } from '@/_bff/lib/errors'
import { getProfile } from '@/_bff/modules/athlete/services/get-profile.service'
import type { ProfileDTO } from '@/_bff/modules/athlete/types'
import { STRENGTH_COMPARISON_HISTORY, storesTrack } from '@/_bff/core/constants/progress.constants'
import { buildStrengthComparison } from '@/_bff/modules/training/helpers/build-strength-comparison.helper'
import {
    selectActivityById,
    selectHrHistogram,
    selectHrSeries,
    selectStrengthWorkoutsBefore,
    selectTrack,
} from '@/_bff/modules/training/repositories/activities.repository'
import { selectLaps } from '@/_bff/modules/training/repositories/activity-laps.repository'
import {
    selectSetsForActivities,
    selectStrengthSets,
} from '@/_bff/modules/training/repositories/strength-sets.repository'
import type { ExerciseComparisonDTO } from '@/_bff/modules/training/types'
import type { HrHistogram, HrSeriesDTO, TrackDTO } from '@/_bff/modules/training/types/progress'

type GetActivityOptions = { withComparisons?: boolean; withHeartRate?: boolean }

type GetActivityDeps = {
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
}

const defaultDeps: GetActivityDeps = { getProfile }

// Runs as the signed-in user (publishable key). Returns null when the activity does not exist, is
// soft-deleted or belongs to someone else.
// The activity, its laps and its sets are read in one parallel round-trip: laps and sets are
// filtered by `user_id` too, so reading them before the activity is confirmed leaks nothing, and on
// a miss they are simply discarded.
export const getActivity = Effect.fn('getActivity')(function* (
    user: User,
    id: string,
    options: GetActivityOptions = {},
    deps: GetActivityDeps = defaultDeps
) {
    const supabase = yield* Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) =>
            new CreateSbClientError({ cause, error_hash: ErrorCode.TRAINING_SB_CLIENT }),
    })

    const [activity, laps, strengthSets] = yield* Effect.all(
        [
            selectActivityById(supabase, user.id, id),
            selectLaps(supabase, user.id, id),
            selectStrengthSets(supabase, user.id, id),
        ],
        { concurrency: 3 }
    )
    if (activity === null) return null

    // A strength workout is compared with the athlete's earlier ones, exercise by exercise.
    let strengthComparisons: ExerciseComparisonDTO[] = []
    if (
        options.withComparisons !== false &&
        activity.category === 'strength' &&
        strengthSets.length > 0
    ) {
        const currentIds = strengthSets.map((set) => set.sourceExerciseId)
        const exerciseIds = currentIds.every((value) => value !== null)
            ? [...new Set(currentIds)]
            : null
        const history = yield* selectStrengthWorkoutsBefore(
            supabase,
            user.id,
            activity.startedAt,
            STRENGTH_COMPARISON_HISTORY
        )
        const historySets =
            history.length === 0
                ? []
                : yield* selectSetsForActivities(
                      supabase,
                      user.id,
                      history.map((workout) => workout.activityId),
                      exerciseIds
                  )
        strengthComparisons = buildStrengthComparison({
            current: strengthSets,
            history,
            sets: historySets,
        })
    }

    // A free activity reads its series (chart and zones, stationary time included); a run or a ride
    // reads its histogram (zones from moving time, which Zepp imports have too). The rest read neither.
    let hrSeries: HrSeriesDTO | null = null
    let hrHistogram: HrHistogram | null = null
    let track: TrackDTO | null = null
    let hasHeartRate = false
    if (options.withHeartRate !== false && activity.category === 'other') {
        const stored = yield* selectHrSeries(supabase, user.id, id)
        if (stored !== null) {
            hrSeries = { stepS: stored.step_s, points: stored.points }
            hasHeartRate = stored.points.length > 0
        }
    }
    // A run or a ride also reads its track (map and chart), in parallel with the histogram.
    if (options.withHeartRate !== false && storesTrack(activity.category)) {
        const [histogram, stored] = yield* Effect.all(
            [selectHrHistogram(supabase, user.id, id), selectTrack(supabase, user.id, id)],
            { concurrency: 2 }
        )
        hrHistogram = histogram
        hasHeartRate = (hrHistogram?.bins.length ?? 0) > 0
        if (stored !== null) track = { stepS: stored.step_s, points: stored.points }
    }
    let hrZoneBounds: HrZoneBounds[] | null = null
    if (hasHeartRate) {
        const profile = yield* deps.getProfile(user)
        hrZoneBounds = zoneBoundsBpm(profile)
    }

    return {
        activity,
        laps,
        strengthSets,
        strengthComparisons,
        hrSeries,
        hrHistogram,
        hrZoneBounds,
        track,
    }
})
