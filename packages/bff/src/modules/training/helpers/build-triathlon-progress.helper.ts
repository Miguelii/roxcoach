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
    RideBucketDTO,
    TriathlonProgressDTO,
    TriathlonRaceDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type RideRow = {
    localDate: string
    distanceM: number | null
    movingTimeS: number | null
}

type Input = {
    rides: RideRow[]
    today: string
    range: ProgressRange
    nextRace: RaceDTO | null
}

const emptyBucket = (start: string): RideBucketDTO => ({
    start,
    distanceM: 0,
    movingTimeS: 0,
    rides: 0,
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

// Every week of the range is present, so a week without rides reads as zero against the goal.
export function buildTriathlonProgress({
    rides,
    today,
    range,
    nextRace,
}: Input): TriathlonProgressDTO {
    const { from, granularity } = rangeBounds(today, range)
    const buckets = new Map(
        bucketStarts(from, today, granularity).map((start) => [start, emptyBucket(start)])
    )

    for (const ride of rides) {
        const bucket = buckets.get(bucketStartOf(ride.localDate, granularity))
        if (!bucket) continue
        bucket.distanceM += ride.distanceM ?? 0
        bucket.movingTimeS += ride.movingTimeS ?? 0
        bucket.rides += 1
    }

    return {
        buckets: [...buckets.values()],
        nextRace: nextRace === null ? null : toTriathlonRace(nextRace, today),
    }
}
