import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    bucketStartOf,
    bucketStarts,
    rangeBounds,
} from '@roxcoach/bff/core/utils/progress-range.utils'
import {
    buildFourWeekAverages,
    buildSportVolume,
    summarizeActivities,
    type SportActivity,
} from '@roxcoach/bff/modules/training/helpers/build-sport-volume.helper'
import type {
    SportBucketDTO,
    SportProgressDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type Input = {
    activities: SportActivity[]
    today: string
    range: ProgressRange
    firstActivityDate: string | null
}

export function buildSportProgress({
    activities,
    today,
    range,
    firstActivityDate,
}: Input): SportProgressDTO {
    const { from, granularity } = rangeBounds(today, range)
    const weekStarts = bucketStarts(from, today, granularity)
    const activitiesByWeek = new Map<string, SportActivity[]>(
        weekStarts.map((start) => [start, []])
    )
    for (const activity of activities)
        activitiesByWeek.get(bucketStartOf(activity.localDate, granularity))?.push(activity)

    const averages = buildFourWeekAverages({ activities, weekStarts, today, firstActivityDate })
    const buckets: SportBucketDTO[] = [...activitiesByWeek].map(([start, inWeek]) => ({
        start,
        ...summarizeActivities(inWeek),
        fourWeekAverage: averages.get(start) ?? null,
    }))
    const { distanceKm, movingTimeS, sessions } = summarizeActivities(
        [...activitiesByWeek.values()].flat()
    )

    return {
        range,
        granularity,
        hasSessions: firstActivityDate !== null,
        buckets,
        volume: buildSportVolume({ activities, today, firstActivityDate }),
        totals: { distanceKm, movingTimeS, sessions },
    }
}
