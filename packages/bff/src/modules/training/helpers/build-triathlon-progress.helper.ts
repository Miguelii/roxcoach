import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    bucketStartOf,
    bucketStarts,
    rangeBounds,
} from '@roxcoach/bff/core/utils/progress-range.utils'
import { racePaceSPerKm } from '@roxcoach/bff/core/utils/race-pace.utils'
import { DAY_MS, parseIsoDate } from '@roxcoach/bff/core/utils/week-dates.utils'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import type {
    TriathlonBucketDTO,
    TriathlonCategory,
    TriathlonProgressDTO,
    TriathlonRaceDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type ActivityRow = {
    localDate: string
    category: TriathlonCategory
    distanceM: number | null
    movingTimeS: number | null
}

type Input = {
    activities: ActivityRow[]
    today: string
    range: ProgressRange
    nextRace: RaceDTO | null
}

const emptyBucket = (start: string): TriathlonBucketDTO => ({
    start,
    runDistanceM: 0,
    runMovingTimeS: 0,
    runs: 0,
    rideDistanceM: 0,
    rideMovingTimeS: 0,
    rides: 0,
    strengthSessions: 0,
})

const toTriathlonRace = (race: RaceDTO, today: string): TriathlonRaceDTO => ({
    raceId: race.id,
    name: race.name,
    raceType: race.raceType,
    raceDate: race.raceDate,
    daysLeft: Math.max(
        0,
        Math.round((parseIsoDate(race.raceDate).getTime() - parseIsoDate(today).getTime()) / DAY_MS)
    ),
    targetTimeS: race.targetTimeS,
    priority: race.priority,
    racePaceSPerKm: racePaceSPerKm(race),
})

// Weekly run, ride and strength volume over the range, every week present so a week with nothing
// reads as zero against the goal.
export function buildTriathlonProgress({
    activities,
    today,
    range,
    nextRace,
}: Input): TriathlonProgressDTO {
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

    return {
        buckets: [...buckets.values()],
        nextRace: nextRace === null ? null : toTriathlonRace(nextRace, today),
    }
}
