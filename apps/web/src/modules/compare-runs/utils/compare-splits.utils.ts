import type { LapDTO } from '@roxcoach/bff/modules/training/types'
import { formatClock } from '@roxcoach/bff/core/utils/formatters.utils'
import { toRunSplits } from '@/modules/activity/utils/run-chart.utils'
import { describePaceDifference } from '@/modules/compare-runs/utils/compare-metrics.utils'
import { MAX_KM_LAP_M, MIN_KM_LAP_M } from '@/modules/compare-runs/constants/compare-runs.constants'
import type { RunLabels } from '@/modules/compare-runs/utils/run-labels.utils'

type SplitRow = {
    km: number
    first: string | null
    second: string | null
    difference: string | null
}

export type ComparedSplits =
    | { status: 'ready'; rows: SplitRow[] }
    | { status: 'unavailable'; message: string }

const kilometrePacesOf = (laps: LapDTO[]): number[] | null => {
    const splits = toRunSplits(laps)
    const lapsWithDistance = laps.filter((lap) => lap.distanceM !== null && lap.distanceM > 0)
    const someLapWasDropped = splits.length < lapsWithDistance.length
    const someLapIsTooLong = splits.some((split) => split.distanceM > MAX_KM_LAP_M)
    const someLapBeforeTheLastIsTooShort = splits
        .slice(0, -1)
        .some((split) => split.distanceM < MIN_KM_LAP_M)
    if (someLapWasDropped || someLapIsTooLong || someLapBeforeTheLastIsTooShort) return null

    const fullKilometres = splits.filter((split) => split.distanceM >= MIN_KM_LAP_M)
    return fullKilometres.length === 0
        ? null
        : fullKilometres.map((split) => Math.round(split.paceSPerKm))
}

export const compareSplits = (
    firstLaps: LapDTO[],
    secondLaps: LapDTO[],
    names: RunLabels
): ComparedSplits => {
    const first = kilometrePacesOf(firstLaps)
    const second = kilometrePacesOf(secondLaps)
    if (first === null || second === null) {
        const subject =
            first === null && second === null
                ? 'Neither run has'
                : `${first === null ? names.first : names.second} has no`
        return {
            status: 'unavailable',
            message: `${subject} kilometre splits, so they are not compared.`,
        }
    }

    const rows = Array.from({ length: Math.max(first.length, second.length) }, (_, index) => {
        const firstPace = first[index] ?? null
        const secondPace = second[index] ?? null
        return {
            km: index + 1,
            first: formatClock(firstPace),
            second: formatClock(secondPace),
            difference:
                firstPace === null || secondPace === null
                    ? null
                    : describePaceDifference(firstPace, secondPace, 's'),
        }
    })
    return { status: 'ready', rows }
}
