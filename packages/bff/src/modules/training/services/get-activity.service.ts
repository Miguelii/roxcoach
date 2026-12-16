import 'server-only'

import type { User } from '@supabase/supabase-js'
import { Effect, Result } from 'effect'
import { zoneBoundsBpm, type HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { createDBServerClient } from '@roxcoach/bff/core/db/server'
import { ErrorCode } from '@roxcoach/bff/lib/error-codes'
import { CreateSbClientError, type ProfileQueryError } from '@roxcoach/bff/lib/errors'
import { getProfile } from '@roxcoach/bff/modules/athlete/services/get-profile.service'
import type { ProfileDTO } from '@roxcoach/bff/modules/athlete/types'
import {
    STRENGTH_COMPARISON_HISTORY,
    isEnduranceSport,
} from '@roxcoach/bff/core/constants/progress.constants'
import { buildStrengthComparison } from '@roxcoach/bff/modules/training/helpers/build-strength-comparison.helper'
import {
    selectActivityById,
    selectActivityDetail,
    selectStrengthHistoryBefore,
} from '@roxcoach/bff/modules/training/repositories/activities.repository'
import { selectLaps } from '@roxcoach/bff/modules/training/repositories/activity-laps.repository'
import { selectStrengthSets } from '@roxcoach/bff/modules/training/repositories/strength-sets.repository'
import type { ExerciseComparisonDTO } from '@roxcoach/bff/modules/training/types'
import type {
    HrHistogram,
    HrSeriesDTO,
    TrackDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type GetActivityOptions = { withComparisons?: boolean; withHeartRate?: boolean }

type GetActivityDeps = {
    getProfile: (user: User) => Effect.Effect<ProfileDTO, ProfileQueryError | CreateSbClientError>
}

const defaultDeps: GetActivityDeps = { getProfile }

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
        const { history, sets } = yield* selectStrengthHistoryBefore(
            supabase,
            user.id,
            activity.startedAt,
            STRENGTH_COMPARISON_HISTORY,
            exerciseIds
        )
        strengthComparisons = buildStrengthComparison({ current: strengthSets, history, sets })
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
    if (isEnduranceSport(activity.category)) {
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
