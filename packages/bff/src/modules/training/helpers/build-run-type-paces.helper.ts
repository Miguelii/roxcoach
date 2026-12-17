import { MIN_RUN_TYPE_COMPARISON_RUNS } from '@roxcoach/bff/core/constants/progress.constants'
import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { bucketStartOf } from '@roxcoach/bff/core/utils/progress-range.utils'
import {
    measuredIn,
    summarizeActivities,
    type SportActivity,
} from '@roxcoach/bff/modules/training/helpers/build-sport-volume.helper'
import type {
    RunTypeEffortDTO,
    RunTypeEffortPeriodDTO,
    RunTypePaceDTO,
} from '@roxcoach/bff/modules/training/types/progress'

type TypedRun = SportActivity & { runType: RunType | null }

type Period = { from: string; to: string }

type Periods = { recent: Period; previous: Period }

type PacesInput = {
    runs: TypedRun[]
    weekStarts: string[]
    today: string
    periods: Periods
}

const RUN_TYPE_ORDER: (RunType | null)[] = ['chill', 'long', 'fast', null]

const paceAndRuns = (runs: TypedRun[]): RunTypeEffortPeriodDTO => {
    const { distanceKm, movingTimeS, sessions } = summarizeActivities(runs)
    return { paceSecPerKm: distanceKm > 0 ? movingTimeS / distanceKm : null, runs: sessions }
}

const effortOf = (
    runs: TypedRun[],
    runType: RunType | null,
    periods: Periods
): RunTypeEffortDTO => {
    const ofType = runs.filter((run) => run.runType === runType)
    const recent = paceAndRuns(measuredIn(ofType, periods.recent))
    const previous = paceAndRuns(measuredIn(ofType, periods.previous))
    return {
        runType,
        recent,
        previous,
        // Runs without a type have nothing in common, so their pace is never compared.
        isComparable:
            runType !== null &&
            recent.runs >= MIN_RUN_TYPE_COMPARISON_RUNS &&
            previous.runs >= MIN_RUN_TYPE_COMPARISON_RUNS,
    }
}

export function buildRunTypePaces({
    runs,
    weekStarts,
    today,
    periods,
}: PacesInput): RunTypePaceDTO[] {
    const [from] = weekStarts
    if (from === undefined) return []
    const inRange = measuredIn(runs, { from, to: today })

    return RUN_TYPE_ORDER.flatMap((type) => {
        const ofType = inRange.filter(({ runType }) => runType === type)
        if (ofType.length === 0) return []
        const byWeek = Map.groupBy(ofType, ({ localDate }) => bucketStartOf(localDate, 'week'))
        return [
            {
                ...effortOf(runs, type, periods),
                ...paceAndRuns(ofType),
                points: weekStarts.map((start) => ({
                    start,
                    ...paceAndRuns(byWeek.get(start) ?? []),
                })),
            },
        ]
    })
}
