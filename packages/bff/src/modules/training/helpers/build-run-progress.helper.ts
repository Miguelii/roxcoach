import type {
    HrZoneBounds,
    ProfileHeartRates,
    ZoneNumber,
} from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    MIN_ZONE_SAMPLE_S,
    type ProgressRange,
} from '@roxcoach/bff/core/constants/progress.constants'
import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { bucketStartOf, rollingPeriods } from '@roxcoach/bff/core/utils/progress-range.utils'
import { DAY_MS, parseIsoDate } from '@roxcoach/bff/core/utils/week-dates.utils'
import type { RaceDTO } from '@roxcoach/bff/modules/races/types'
import { buildRunTypePaces } from '@roxcoach/bff/modules/training/helpers/build-run-type-paces.helper'
import { buildSportProgress } from '@roxcoach/bff/modules/training/helpers/build-sport-progress.helper'
import {
    measuredIn,
    type SportActivity,
} from '@roxcoach/bff/modules/training/helpers/build-sport-volume.helper'
import { buildTrainingIntensity } from '@roxcoach/bff/modules/training/helpers/build-training-intensity.helper'
import {
    buildZoneComparison,
    zoneTotalsOf,
} from '@roxcoach/bff/modules/training/helpers/build-zone-comparison.helper'
import type {
    HrHistogram,
    RunBucketDTO,
    RunGoalDTO,
    RunPeriodDTO,
    RunProgressDTO,
    RunZonePointDTO,
    SportPeriodDTO,
    VolumeTotalsDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type RunRow = SportActivity & { hrHistogram: HrHistogram | null; runType: RunType | null }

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

type TotalsByZone = Map<ZoneNumber, ZoneTotals>

const ZONES: ZoneNumber[] = [1, 2, 3, 4, 5]

const paceOf = ({ distanceKm, movingTimeS }: Pick<VolumeTotalsDTO, 'distanceKm' | 'movingTimeS'>) =>
    distanceKm > 0 ? movingTimeS / distanceKm : null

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

const addHistogram = (
    totalsByZone: TotalsByZone,
    histogram: HrHistogram,
    bounds: HrZoneBounds[]
) => {
    for (const [zone, { timeS, distanceM }] of zoneTotalsOf(histogram, bounds)) {
        const totals = totalsByZone.get(zone) ?? { timeS: 0, distanceM: 0 }
        totals.timeS += timeS
        totals.distanceM += distanceM
        totalsByZone.set(zone, totals)
    }
}

const zonePoints = (totalsByZone: TotalsByZone | undefined): RunZonePointDTO[] =>
    ZONES.map((zone) => {
        const totals = totalsByZone?.get(zone)
        if (totals === undefined) return { zone, paceSecPerKm: null, minutes: 0 }
        const enough = totals.timeS >= MIN_ZONE_SAMPLE_S
        return {
            zone,
            paceSecPerKm: enough
                ? paceOf({ distanceKm: totals.distanceM / 1000, movingTimeS: totals.timeS })
                : null,
            minutes: totals.timeS / 60,
        }
    })

const hasHeartRateData = ({ hrHistogram }: RunRow) =>
    hrHistogram !== null && hrHistogram.bins.length > 0

const withHeartRateCount = (period: SportPeriodDTO, runs: RunRow[]): RunPeriodDTO => ({
    ...period,
    runsWithHeartRate: measuredIn(runs, period).filter((run) => hasHeartRateData(run)).length,
})

export function buildRunProgress({
    runs,
    today,
    range,
    zoneBounds,
    heartRates,
    goalRace,
    firstRunDate,
}: Input): RunProgressDTO {
    const { granularity, hasSessions, totals, volume, ...progress } = buildSportProgress({
        activities: runs,
        today,
        range,
        firstActivityDate: firstRunDate,
    })

    const zonesByBucket = new Map<string, TotalsByZone>(
        progress.buckets.map(({ start }) => [start, new Map()])
    )
    for (const { localDate, hrHistogram } of runs) {
        const totalsByZone = zonesByBucket.get(bucketStartOf(localDate, granularity))
        if (totalsByZone === undefined || hrHistogram === null || zoneBounds === null) continue
        addHistogram(totalsByZone, hrHistogram, zoneBounds)
    }

    const buckets: RunBucketDTO[] = progress.buckets.map((bucket) => ({
        ...bucket,
        paceSecPerKm: paceOf(bucket),
        zones: zonePoints(zonesByBucket.get(bucket.start)),
    }))

    const weekStarts = buckets.map(({ start }) => start)
    const periods = rollingPeriods(today)

    return {
        range,
        granularity,
        hasSessions,
        buckets,
        zoneBounds,
        hasZoneData: buckets.some((b) => b.zones.some((z) => z.paceSecPerKm !== null)),
        zoneComparison: buildZoneComparison({ runs, periods, zoneBounds, heartRates }),
        intensity: buildTrainingIntensity({
            runs,
            today,
            weekStarts,
            zoneBounds,
        }),
        runTypePaces: buildRunTypePaces({ runs, weekStarts, today, periods }),
        volume: {
            recent: withHeartRateCount(volume.recent, runs),
            previous: withHeartRateCount(volume.previous, runs),
            historyStartsOn: volume.historyStartsOn,
        },
        goal: buildGoal(goalRace, today),
        kpis: {
            avgPaceSecPerKm: paceOf(totals),
            distanceKm: totals.distanceKm,
            runs: totals.sessions,
            recentPaceSecPerKm:
                buckets.findLast((b) => b.paceSecPerKm !== null)?.paceSecPerKm ?? null,
        },
    }
}
