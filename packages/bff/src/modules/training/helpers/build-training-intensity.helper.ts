import {
    HR_ZONES,
    type HrZoneBounds,
    type ZoneNumber,
} from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    MIN_ZONE_COMPARISON_RUNS,
    MIN_ZONE_COMPARISON_S,
    ROLLING_WEEKS,
} from '@roxcoach/bff/core/constants/progress.constants'
import { rollingPeriods } from '@roxcoach/bff/core/utils/progress-range.utils'
import { addDays, startOfWeek } from '@roxcoach/bff/core/utils/week-dates.utils'
import { zoneTotalsOf } from '@roxcoach/bff/modules/training/helpers/build-zone-comparison.helper'
import type {
    HrHistogram,
    IntensityDTO,
    ZoneSharesDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type Input = {
    runs: { localDate: string; hrHistogram: HrHistogram | null }[]
    today: string
    weekStarts: string[]
    zoneBounds: HrZoneBounds[] | null
}

type Period = { from: string; to: string }

type SecondsByZone = Record<ZoneNumber, number>

type RunSeconds = { localDate: string; seconds: SecondsByZone }

const ZONES = HR_ZONES.map(({ zone }) => zone)

const emptyZones = (): SecondsByZone => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 })

const totalOf = (byZone: Record<ZoneNumber, number>) =>
    ZONES.reduce((sum, zone) => sum + byZone[zone], 0)

const secondsByZone = (histogram: HrHistogram, bounds: HrZoneBounds[]) => {
    const seconds = emptyZones()
    for (const [zone, { timeS }] of zoneTotalsOf(histogram, bounds)) seconds[zone] += timeS
    return seconds
}

const wholePercentages = (seconds: SecondsByZone): ZoneSharesDTO => {
    const total = totalOf(seconds)
    const exact = ZONES.map((zone) => ({ zone, percent: (seconds[zone] / total) * 100 }))
    const shares = emptyZones()
    for (const { zone, percent } of exact) shares[zone] = Math.floor(percent)
    const byLargestRemainder = exact.toSorted((a, b) => (b.percent % 1) - (a.percent % 1))
    for (const { zone } of byLargestRemainder.slice(0, 100 - totalOf(shares))) shares[zone] += 1
    return shares
}

const sharesIn = (runs: RunSeconds[], { from, to }: Period): ZoneSharesDTO | null => {
    const counted = runs.filter(({ localDate }) => localDate >= from && localDate <= to)
    const seconds = emptyZones()
    for (const run of counted) for (const zone of ZONES) seconds[zone] += run.seconds[zone]
    const isEnough =
        counted.length >= MIN_ZONE_COMPARISON_RUNS && totalOf(seconds) >= MIN_ZONE_COMPARISON_S
    return isEnough ? wholePercentages(seconds) : null
}

const windowEndingIn = (weekStart: string): Period => ({
    from: addDays(weekStart, -7 * (ROLLING_WEEKS - 1)),
    to: addDays(weekStart, 6),
})

export function buildTrainingIntensity({
    runs,
    today,
    weekStarts,
    zoneBounds,
}: Input): IntensityDTO | null {
    if (zoneBounds === null) return null
    const runsWithHeartRate = runs
        .flatMap(({ localDate, hrHistogram }) =>
            hrHistogram === null
                ? []
                : [{ localDate, seconds: secondsByZone(hrHistogram, zoneBounds) }]
        )
        .filter(({ seconds }) => totalOf(seconds) > 0)
    const periods = rollingPeriods(today)
    const weekUnderWay = startOfWeek(today)
    return {
        recent: sharesIn(runsWithHeartRate, periods.recent),
        previous: sharesIn(runsWithHeartRate, periods.previous),
        weeks: weekStarts
            .filter((start) => start < weekUnderWay)
            .map((start) => {
                const period = windowEndingIn(start)
                return { start, ...period, shares: sharesIn(runsWithHeartRate, period) }
            }),
    }
}
