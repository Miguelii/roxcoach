import { ROLLING_WEEKS } from '@roxcoach/bff/core/constants/progress.constants'
import { rollingPeriods } from '@roxcoach/bff/core/utils/progress-range.utils'
import { addDays, startOfWeek } from '@roxcoach/bff/core/utils/week-dates.utils'
import type {
    SportPeriodDTO,
    SportVolumeDTO,
    VolumeTotalsDTO,
} from '@roxcoach/bff/modules/training/types/progress'

export type SportActivity = {
    localDate: string
    distanceM: number | null
    movingTimeS: number | null
    avgHr: number | null
}

type Measured = { distanceM: number; movingTimeS: number }

type SportVolumeInput = {
    activities: SportActivity[]
    today: string
    firstActivityDate: string | null
}

type FourWeekAveragesInput = SportVolumeInput & { weekStarts: string[] }

type Period = { from: string; to: string }

const isMeasured = <Activity extends SportActivity>(
    activity: Activity
): activity is Activity & Measured =>
    activity.distanceM !== null &&
    activity.distanceM > 0 &&
    activity.movingTimeS !== null &&
    activity.movingTimeS > 0

/** Weighted by moving time, over the activities that have a heart rate. */
const averageHeartRate = (activities: (SportActivity & Measured)[]) => {
    let weightedBpm = 0
    let timeS = 0
    for (const { avgHr, movingTimeS } of activities) {
        if (avgHr === null || avgHr <= 0) continue
        weightedBpm += avgHr * movingTimeS
        timeS += movingTimeS
    }
    return timeS > 0 ? Math.round(weightedBpm / timeS) : null
}

/** The activities that count: the ones with a distance and a moving time. */
const measuredActivities = <Activity extends SportActivity>(activities: Activity[]) =>
    activities.filter((activity) => isMeasured(activity))

export const measuredIn = <Activity extends SportActivity>(
    activities: Activity[],
    { from, to }: Period
) => measuredActivities(activities).filter(({ localDate }) => localDate >= from && localDate <= to)

export const summarizeActivities = (
    activities: SportActivity[]
): VolumeTotalsDTO & { avgHrBpm: number | null } => {
    const counted = measuredActivities(activities)
    return {
        distanceKm: counted.reduce((sum, { distanceM }) => sum + distanceM, 0) / 1000,
        movingTimeS: counted.reduce((sum, { movingTimeS }) => sum + movingTimeS, 0),
        sessions: counted.length,
        avgHrBpm: averageHeartRate(counted),
    }
}

const sumPeriod = (activities: SportActivity[], period: Period): SportPeriodDTO => {
    const counted = measuredIn(activities, period)
    return {
        ...period,
        ...summarizeActivities(counted),
        activeWeeks: new Set(counted.map(({ localDate }) => startOfWeek(localDate))).size,
    }
}

const isCoveredFrom = (weekStart: string, firstActivityDate: string | null) =>
    firstActivityDate !== null && startOfWeek(firstActivityDate) <= weekStart

export function buildSportVolume({
    activities,
    today,
    firstActivityDate,
}: SportVolumeInput): SportVolumeDTO {
    const { recent, previous } = rollingPeriods(today)
    return {
        recent: sumPeriod(activities, recent),
        previous: sumPeriod(activities, previous),
        historyStartsOn: isCoveredFrom(previous.from, firstActivityDate)
            ? null
            : (firstActivityDate ?? today),
    }
}

export function buildFourWeekAverages({
    activities,
    weekStarts,
    today,
    firstActivityDate,
}: FourWeekAveragesInput): Map<string, VolumeTotalsDTO | null> {
    const currentWeek = startOfWeek(today)
    const averageOf = (weekStart: string): VolumeTotalsDTO | null => {
        const from = addDays(weekStart, -7 * (ROLLING_WEEKS - 1))
        if (weekStart >= currentWeek || !isCoveredFrom(from, firstActivityDate)) return null
        const totals = sumPeriod(activities, { from, to: addDays(weekStart, 6) })
        return {
            distanceKm: totals.distanceKm / ROLLING_WEEKS,
            movingTimeS: totals.movingTimeS / ROLLING_WEEKS,
            sessions: totals.sessions / ROLLING_WEEKS,
        }
    }
    return new Map(weekStarts.map((weekStart) => [weekStart, averageOf(weekStart)]))
}
