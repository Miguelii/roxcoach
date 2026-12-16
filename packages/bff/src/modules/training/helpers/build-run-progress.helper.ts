import type {
    HrZoneBounds,
    ProfileHeartRates,
    ZoneNumber,
} from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    MIN_ZONE_SAMPLE_S,
    type ProgressRange,
} from '@roxcoach/bff/core/constants/progress.constants'
import {
    bucketStartOf,
    bucketStarts,
    rangeBounds,
} from '@roxcoach/bff/core/utils/progress-range.utils'
import { DAY_MS, parseIsoDate } from '@roxcoach/bff/core/utils/week-dates.utils'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import {
    averageHeartRate,
    buildFourWeekAverages,
    buildRunVolume,
    isMeasuredRun,
} from '@roxcoach/bff/modules/training/helpers/build-run-volume.helper'
import {
    buildZoneComparison,
    zoneTotalsOf,
} from '@roxcoach/bff/modules/training/helpers/build-zone-comparison.helper'
import type {
    HrHistogram,
    RunBucketDTO,
    RunGoalDTO,
    RunProgressDTO,
    RunZonePointDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type RunRow = {
    localDate: string
    distanceM: number | null
    movingTimeS: number | null
    avgHr: number | null
    hrHistogram: HrHistogram | null
}

type Input = {
    runs: RunRow[]
    today: string
    range: ProgressRange
    zoneBounds: HrZoneBounds[] | null
    heartRates: ProfileHeartRates
    goalRace: RaceDTO | null
    firstRunDate: string | null
}

type ZoneTotals = { timeS: number; distanceM: number }

type Accumulator = {
    distanceM: number
    movingTimeS: number
    runs: number
    heartRates: { avgHr: number | null; movingTimeS: number }[]
    zones: Map<ZoneNumber, ZoneTotals>
}

const ZONES: ZoneNumber[] = [1, 2, 3, 4, 5]

const paceOf = (movingTimeS: number, distanceM: number) =>
    distanceM > 0 ? movingTimeS / (distanceM / 1000) : null

function buildGoal(goalRace: RaceDTO | null, today: string): RunGoalDTO | null {
    if (goalRace === null || goalRace.distanceM === null) return null
    const days = Math.round(
        (parseIsoDate(goalRace.raceDate).getTime() - parseIsoDate(today).getTime()) / DAY_MS
    )
    return {
        raceId: goalRace.id,
        name: goalRace.name,
        raceDate: goalRace.raceDate,
        daysLeft: Math.max(0, days),
        distanceM: goalRace.distanceM,
        targetTimeS: goalRace.targetTimeS,
        paceSecPerKm: goalRace.targetTimeS / (goalRace.distanceM / 1000),
    }
}

function addHistogram(acc: Accumulator, histogram: HrHistogram, bounds: HrZoneBounds[] | null) {
    if (bounds === null) return
    for (const [zone, { timeS, distanceM }] of zoneTotalsOf(histogram, bounds)) {
        const totals = acc.zones.get(zone) ?? { timeS: 0, distanceM: 0 }
        totals.timeS += timeS
        totals.distanceM += distanceM
        acc.zones.set(zone, totals)
    }
}

function zonePoints(acc: Accumulator): RunZonePointDTO[] {
    return ZONES.map((zone) => {
        const totals = acc.zones.get(zone)
        if (totals === undefined) return { zone, paceSecPerKm: null, minutes: 0 }
        const enough = totals.timeS >= MIN_ZONE_SAMPLE_S
        return {
            zone,
            paceSecPerKm: enough ? paceOf(totals.timeS, totals.distanceM) : null,
            minutes: totals.timeS / 60,
        }
    })
}

export function buildRunProgress({
    runs,
    today,
    range,
    zoneBounds,
    heartRates,
    goalRace,
    firstRunDate,
}: Input): RunProgressDTO {
    const { from, granularity } = rangeBounds(today, range)
    const accumulators = new Map<string, Accumulator>()
    for (const start of bucketStarts(from, today, granularity)) {
        accumulators.set(start, {
            distanceM: 0,
            movingTimeS: 0,
            runs: 0,
            heartRates: [],
            zones: new Map(),
        })
    }

    for (const run of runs) {
        const acc = accumulators.get(bucketStartOf(run.localDate, granularity))
        if (acc === undefined) continue
        if (isMeasuredRun(run)) {
            const { distanceM, movingTimeS } = run
            acc.distanceM += distanceM
            acc.movingTimeS += movingTimeS
            acc.runs += 1
            acc.heartRates.push({ avgHr: run.avgHr, movingTimeS })
        }
        if (run.hrHistogram !== null) addHistogram(acc, run.hrHistogram, zoneBounds)
    }

    const averages = buildFourWeekAverages({
        runs,
        weekStarts: [...accumulators.keys()],
        today,
        firstRunDate,
    })
    const buckets: RunBucketDTO[] = [...accumulators].map(([start, acc]) => ({
        start,
        paceSecPerKm: paceOf(acc.movingTimeS, acc.distanceM),
        distanceKm: acc.distanceM / 1000,
        movingTimeS: acc.movingTimeS,
        runs: acc.runs,
        avgHrBpm: averageHeartRate(acc.heartRates),
        zones: zonePoints(acc),
        fourWeekAverage: averages.get(start) ?? null,
    }))

    const totalDistanceM = [...accumulators.values()].reduce((sum, a) => sum + a.distanceM, 0)
    const totalMovingS = [...accumulators.values()].reduce((sum, a) => sum + a.movingTimeS, 0)
    const recentPace = buckets.findLast((b) => b.paceSecPerKm !== null)?.paceSecPerKm ?? null
    const goal = buildGoal(goalRace, today)

    return {
        range,
        granularity,
        hasRuns: firstRunDate !== null,
        buckets,
        zoneBounds,
        hasZoneData:
            zoneBounds !== null &&
            buckets.some((b) => b.zones.some((z) => z.paceSecPerKm !== null)),
        zoneComparison: buildZoneComparison({ runs, today, zoneBounds, heartRates }),
        volume: buildRunVolume({ runs, today, firstRunDate }),
        goal,
        kpis: {
            avgPaceSecPerKm: paceOf(totalMovingS, totalDistanceM),
            distanceKm: totalDistanceM / 1000,
            runs: buckets.reduce((sum, b) => sum + b.runs, 0),
            recentPaceSecPerKm: recentPace,
        },
    }
}
