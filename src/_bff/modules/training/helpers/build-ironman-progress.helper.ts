import type { ProgressRange } from '@/_bff/core/constants/progress.constants'
import { bucketStartOf, bucketStarts, rangeBounds } from '@/_bff/core/utils/progress-range.utils'
import type {
    IronmanBucketDTO,
    IronmanCategory,
    IronmanProgressDTO,
} from '@/_bff/modules/training/types/progress'

type ActivityRow = {
    localDate: string
    category: IronmanCategory
    distanceM: number | null
    movingTimeS: number | null
}

type Input = {
    activities: ActivityRow[]
    today: string
    range: ProgressRange
}

const emptyBucket = (start: string): IronmanBucketDTO => ({
    start,
    runDistanceM: 0,
    runMovingTimeS: 0,
    runs: 0,
    rideDistanceM: 0,
    rideMovingTimeS: 0,
    rides: 0,
    strengthSessions: 0,
})

// Weekly run, ride and strength volume over the range, every week present so a week with nothing
// reads as zero against the goal.
export function buildIronmanProgress({ activities, today, range }: Input): IronmanProgressDTO {
    const { from, granularity } = rangeBounds(today, range)
    const buckets = new Map(
        bucketStarts(from, today, granularity).map((start) => [start, emptyBucket(start)])
    )

    for (const activity of activities) {
        const bucket = buckets.get(bucketStartOf(activity.localDate, granularity))
        if (!bucket) continue
        const distanceM = activity.distanceM ?? 0
        const movingTimeS = activity.movingTimeS ?? 0
        if (activity.category === 'run') {
            bucket.runDistanceM += distanceM
            bucket.runMovingTimeS += movingTimeS
            bucket.runs += 1
        } else if (activity.category === 'ride') {
            bucket.rideDistanceM += distanceM
            bucket.rideMovingTimeS += movingTimeS
            bucket.rides += 1
        } else {
            bucket.strengthSessions += 1
        }
    }

    return { buckets: [...buckets.values()] }
}
