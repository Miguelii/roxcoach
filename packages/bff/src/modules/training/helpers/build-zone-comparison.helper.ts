import {
    HR_ZONES,
    zoneOfHeartRate,
    type HrZoneBounds,
    type ProfileHeartRates,
    type ZoneNumber,
} from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    MIN_ZONE_COMPARISON_RUNS,
    MIN_ZONE_COMPARISON_S,
    MIN_ZONE_RUN_S,
} from '@roxcoach/bff/core/constants/progress.constants'
import { rollingPeriods } from '@roxcoach/bff/core/utils/progress-range.utils'
import type {
    HrHistogram,
    ZoneComparisonDTO,
    ZoneEffortPeriodDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type ZoneTotals = { timeS: number; distanceM: number }

type ZoneRun = { localDate: string; hrHistogram: HrHistogram | null }

type Input = {
    runs: ZoneRun[]
    today: string
    zoneBounds: HrZoneBounds[] | null
    heartRates: ProfileHeartRates
}

type Period = { from: string; to: string }

type ZoneTotalsByRun = Map<ZoneNumber, ZoneTotals>[]

export function zoneTotalsOf(
    histogram: HrHistogram,
    bounds: HrZoneBounds[]
): Map<ZoneNumber, ZoneTotals> {
    const totalsByZone = new Map<ZoneNumber, ZoneTotals>()
    for (const [bpm, timeS, distanceM] of histogram.bins) {
        const zone = zoneOfHeartRate(bpm, bounds)
        const totals = totalsByZone.get(zone) ?? { timeS: 0, distanceM: 0 }
        totals.timeS += timeS
        totals.distanceM += distanceM
        totalsByZone.set(zone, totals)
    }
    return totalsByZone
}

const totalsByRunIn = (
    runs: ZoneRun[],
    { from, to }: Period,
    bounds: HrZoneBounds[]
): ZoneTotalsByRun =>
    runs
        .filter(({ localDate }) => localDate >= from && localDate <= to)
        .flatMap(({ hrHistogram }) =>
            hrHistogram === null ? [] : [zoneTotalsOf(hrHistogram, bounds)]
        )

const effortIn = (totalsByRun: ZoneTotalsByRun, zone: ZoneNumber): ZoneEffortPeriodDTO => {
    const counted = totalsByRun
        .flatMap((totals) => totals.get(zone) ?? [])
        .filter(({ timeS }) => timeS >= MIN_ZONE_RUN_S)
    const timeS = counted.reduce((sum, totals) => sum + totals.timeS, 0)
    const distanceM = counted.reduce((sum, totals) => sum + totals.distanceM, 0)
    return {
        paceSecPerKm: distanceM > 0 ? timeS / (distanceM / 1000) : null,
        minutes: timeS / 60,
        runs: counted.length,
    }
}

const isEnough = ({ paceSecPerKm, minutes, runs }: ZoneEffortPeriodDTO) =>
    paceSecPerKm !== null &&
    minutes >= MIN_ZONE_COMPARISON_S / 60 &&
    runs >= MIN_ZONE_COMPARISON_RUNS

export function buildZoneComparison({
    runs,
    today,
    zoneBounds,
    heartRates: { maxHr, restingHr },
}: Input): ZoneComparisonDTO | null {
    if (zoneBounds === null || maxHr === null || restingHr === null) return null
    const periods = rollingPeriods(today)
    const recentTotals = totalsByRunIn(runs, periods.recent, zoneBounds)
    const previousTotals = totalsByRunIn(runs, periods.previous, zoneBounds)
    return {
        ...periods,
        maxHr,
        restingHr,
        zones: HR_ZONES.map(({ zone }) => {
            const recent = effortIn(recentTotals, zone)
            const previous = effortIn(previousTotals, zone)
            return { zone, recent, previous, isComparable: isEnough(recent) && isEnough(previous) }
        }),
    }
}
