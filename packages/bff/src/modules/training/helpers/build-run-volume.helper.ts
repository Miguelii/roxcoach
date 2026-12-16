import { ROLLING_WEEKS } from '@roxcoach/bff/core/constants/progress.constants'
import { rollingPeriods } from '@roxcoach/bff/core/utils/progress-range.utils'
import { addDays, startOfWeek } from '@roxcoach/bff/core/utils/week-dates.utils'
import type {
    RunVolumeDTO,
    VolumePeriodDTO,
    VolumeTotalsDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type VolumeRun = { localDate: string; distanceM: number | null; movingTimeS: number | null }

type Measured = { distanceM: number; movingTimeS: number }

type RunVolumeInput = { runs: VolumeRun[]; today: string; firstRunDate: string | null }

type FourWeekAveragesInput = RunVolumeInput & { weekStarts: string[] }

type Period = { from: string; to: string }

export const isMeasuredRun = <Run extends Omit<VolumeRun, 'localDate'>>(
    run: Run
): run is Run & Measured =>
    run.distanceM !== null && run.distanceM > 0 && run.movingTimeS !== null && run.movingTimeS > 0

const sumPeriod = (runs: VolumeRun[], { from, to }: Period): VolumePeriodDTO => {
    const counted = runs
        .filter((run) => isMeasuredRun(run))
        .filter(({ localDate }) => localDate >= from && localDate <= to)
    return {
        from,
        to,
        distanceKm: counted.reduce((sum, run) => sum + run.distanceM, 0) / 1000,
        movingTimeS: counted.reduce((sum, run) => sum + run.movingTimeS, 0),
        runs: counted.length,
        weeksWithRuns: new Set(counted.map(({ localDate }) => startOfWeek(localDate))).size,
    }
}

const isCoveredFrom = (weekStart: string, firstRunDate: string | null) =>
    firstRunDate !== null && startOfWeek(firstRunDate) <= weekStart

export function buildRunVolume({ runs, today, firstRunDate }: RunVolumeInput): RunVolumeDTO {
    const { recent, previous } = rollingPeriods(today)
    return {
        recent: sumPeriod(runs, recent),
        previous: sumPeriod(runs, previous),
        historyStartsOn: isCoveredFrom(previous.from, firstRunDate)
            ? null
            : (firstRunDate ?? today),
    }
}

export function buildFourWeekAverages({
    runs,
    weekStarts,
    today,
    firstRunDate,
}: FourWeekAveragesInput): Map<string, VolumeTotalsDTO | null> {
    const currentWeek = startOfWeek(today)
    const averageOf = (weekStart: string): VolumeTotalsDTO | null => {
        const from = addDays(weekStart, -7 * (ROLLING_WEEKS - 1))
        if (weekStart >= currentWeek || !isCoveredFrom(from, firstRunDate)) return null
        const totals = sumPeriod(runs, { from, to: addDays(weekStart, 6) })
        return {
            distanceKm: totals.distanceKm / ROLLING_WEEKS,
            movingTimeS: totals.movingTimeS / ROLLING_WEEKS,
            runs: totals.runs / ROLLING_WEEKS,
        }
    }
    return new Map(weekStarts.map((weekStart) => [weekStart, averageOf(weekStart)]))
}
