import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect, Result } from 'effect'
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
    selectActivityDetail,
    selectStrengthWorkoutsBefore,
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
// Everything the page needs is read in one parallel round-trip: the activity row with its heart rate
// series, histogram and track, its laps, its sets and the profile (for the zones). Every read is
// filtered by `user_id`, so reading before the activity is confirmed leaks nothing; on a miss, or
// when the category does not use a value, it is simply discarded. A failed profile read only fails
// the request when the activity has heart rate to put in zones.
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

    const withHeartRate = options.withHeartRate !== false
    const [detail, laps, strengthSets, profile] = yield* Effect.all(
        [
            withHeartRate
                ? selectActivityDetail(supabase, user.id, id)
                : selectActivityById(supabase, user.id, id).pipe(
                      Effect.map((activity) =>
                          activity === null
                              ? null
                              : { activity, hrSeries: null, hrHistogram: null, track: null }
                      )
                  ),
            selectLaps(supabase, user.id, id),
            selectStrengthSets(supabase, user.id, id),
            withHeartRate ? Effect.result(deps.getProfile(user)) : Effect.succeed(null),
        ],
        { concurrency: 'unbounded' }
    )
    if (detail === null) return null
    const { activity } = detail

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

    // A free activity uses its series (chart and zones, stationary time included); a run or a ride
    // uses its histogram (zones from moving time, which Zepp imports have too) and its track (map and
    // chart). The rest use none of them.
    let hrSeries: HrSeriesDTO | null = null
    let hrHistogram: HrHistogram | null = null
    let track: TrackDTO | null = null
    let hasHeartRate = false
    if (activity.category === 'other' && detail.hrSeries !== null) {
        hrSeries = { stepS: detail.hrSeries.step_s, points: detail.hrSeries.points }
        hasHeartRate = detail.hrSeries.points.length > 0
    }
    if (storesTrack(activity.category)) {
        hrHistogram = detail.hrHistogram
        hasHeartRate = (hrHistogram?.bins.length ?? 0) > 0
        if (detail.track !== null)
            track = { stepS: detail.track.step_s, points: detail.track.points }
    }
    let hrZoneBounds: HrZoneBounds[] | null = null
    if (hasHeartRate && profile !== null) {
        if (Result.isFailure(profile)) return yield* Effect.fail(profile.failure)
        hrZoneBounds = zoneBoundsBpm(profile.success)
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
