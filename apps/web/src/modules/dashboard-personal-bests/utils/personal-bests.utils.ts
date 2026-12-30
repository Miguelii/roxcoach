import type { PointMarker } from '@/modules/dashboard-personal-bests/components/personal-best-marker'
import type { EnduranceSport, ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    BEST_EFFORTS,
    type BestEffortDistanceId,
} from '@roxcoach/bff/core/constants/best-efforts.constants'
import { formatClock, formatSpeed } from '@roxcoach/bff/core/utils/formatters.utils'
import { bucketStartOf } from '@roxcoach/bff/core/utils/progress-range.utils'
import type {
    PersonalBestDTO,
    PersonalBestGoalDTO,
    PersonalBestResultDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { bucketRangeLabel, rangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import { SPORT_COPY } from '@/modules/dashboard-progress/constants/sport-copy.constants'

type Granularity = 'week' | 'month'

type Result = PersonalBestDTO['points'][number]

export type PeriodBest = {
    start: string
    granularity: Granularity
    best: Result
    resultCount: number
}

export type GapText = { text: string; met: boolean }

const MAX_DAYS_SHOWN_BY_WEEK = 100

const DAY_MS = 86_400_000

const DISTANCES = [...BEST_EFFORTS.run.distances, ...BEST_EFFORTS.ride.distances]

const RESULT_DATE = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
})

const catalogEntry = (distance: BestEffortDistanceId) =>
    DISTANCES.find((entry) => entry.id === distance)

export const distanceLabel = (distance: BestEffortDistanceId) =>
    catalogEntry(distance)?.label ?? distance

/** The label inside a sentence: "half marathon", but "5K". */
export const distanceName = (distance: BestEffortDistanceId) => {
    const label = distanceLabel(distance)
    return /^\d/u.test(label) ? label : label.toLowerCase()
}

export const formatResultDate = (date: string) => RESULT_DATE.format(new Date(`${date}T00:00:00Z`))

export const resultSourceLabel = (
    { kind, date }: Pick<PersonalBestResultDTO, 'kind' | 'date'>,
    sport: EnduranceSport
) => `${kind === 'race' ? 'Race' : `In a ${SPORT_COPY[sport].session}`}, ${formatResultDate(date)}`

export const resultSpeed = (distance: BestEffortDistanceId, timeS: number) =>
    formatSpeed((catalogEntry(distance)?.distanceM ?? 0) / timeS)

export const resultHref = (result: PersonalBestResultDTO) =>
    result.activityId === null ? '/races' : `/activities/${result.activityId}`

const formatTimeDifference = (seconds: number) =>
    seconds < 60 ? `${seconds} s` : (formatClock(seconds) ?? '')

export const defaultDistance = (distances: PersonalBestDTO[]): BestEffortDistanceId | undefined => {
    const withGoal = distances
        .flatMap((item) => (item.goal === null ? [] : [{ ...item, goal: item.goal }]))
        .toSorted((a, b) => a.goal.raceDate.localeCompare(b.goal.raceDate))
    return (
        withGoal[0]?.distance ??
        distances.find((item) => item.best !== null)?.distance ??
        distances[0]?.distance
    )
}

export const gapText = (goal: PersonalBestGoalDTO | null): GapText => {
    if (goal === null) return { text: 'No goal set', met: false }
    if (goal.gapS === null)
        return { text: `Goal ${formatClock(goal.targetTimeS) ?? ''}`, met: false }
    if (goal.gapS <= 0) return { text: 'Goal met', met: true }
    return { text: `${formatTimeDifference(goal.gapS)} to go`, met: false }
}

export const averageSentence = (item: PersonalBestDTO, range: ProgressRange) => {
    const name = distanceName(item.distance)
    if (item.best === null) return `No full ${name} yet.`
    if (item.points.length === 0) return `No ${name} results in the last ${rangeLabel(range)}.`

    const totalS = item.points.reduce((sum, point) => sum + point.timeS, 0)
    const average = formatClock(Math.round(totalS / item.points.length)) ?? ''
    return `Average ${average} for ${name} in the last ${rangeLabel(range)}.`
}

export const monthTicks = (from: string, to: string) => {
    const start = new Date(`${from}T00:00:00Z`)
    const end = Date.parse(`${to}T00:00:00Z`)
    const year = start.getUTCFullYear()
    const firstMonth = start.getUTCMonth() + (start.getUTCDate() === 1 ? 0 : 1)

    const ticks: number[] = []
    for (let month = firstMonth; Date.UTC(year, month) <= end; month += 1)
        ticks.push(Date.UTC(year, month))
    return ticks
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS

export const granularityOf = (from: string, to: string): Granularity =>
    daysBetween(from, to) <= MAX_DAYS_SHOWN_BY_WEEK ? 'week' : 'month'

export const periodBests = (points: Result[], granularity: Granularity): PeriodBest[] => {
    const byStart = new Map<string, PeriodBest>()
    for (const point of points) {
        const start = bucketStartOf(point.date, granularity)
        const period = byStart.get(start)
        byStart.set(start, {
            start,
            granularity,
            best: period === undefined || point.timeS < period.best.timeS ? point : period.best,
            resultCount: (period?.resultCount ?? 0) + 1,
        })
    }
    return [...byStart.values()].toSorted((a, b) => a.start.localeCompare(b.start))
}

export const periodStartNear = (periods: PeriodBest[], date: string): string | null => {
    const [first] = periods
    if (first === undefined) return null
    const start = bucketStartOf(date, first.granularity)
    const distance = (period: PeriodBest) => Math.abs(daysBetween(period.start, start))
    return periods.reduce((nearest, period) =>
        distance(period) < distance(nearest) ? period : nearest
    ).start
}

export const isCurrentRecord = (
    currentBest: PersonalBestResultDTO | null,
    result: PersonalBestResultDTO
) =>
    currentBest !== null &&
    currentBest.timeS === result.timeS &&
    currentBest.date === result.date &&
    currentBest.kind === result.kind &&
    currentBest.activityId === result.activityId

export const markerOf = (result: Result): PointMarker => {
    if (result.kind === 'race') return 'race'
    return result.isNewBest ? 'newRecord' : 'periodBest'
}

export const periodResultLabel = ({ best }: PeriodBest, sport: EnduranceSport) =>
    `${best.isNewBest ? 'New record. ' : ''}${resultSourceLabel(best, sport)}`

export const periodSummary = ({ start, granularity, resultCount }: PeriodBest) => {
    const period = bucketRangeLabel(start, granularity)
    return resultCount === 1
        ? `Only result of ${period}`
        : `Best of ${resultCount} results, ${period}`
}

export const goalGapOf = (goal: PersonalBestGoalDTO | null, timeS: number) =>
    goal === null ? null : gapText({ ...goal, gapS: timeS - goal.targetTimeS }).text
