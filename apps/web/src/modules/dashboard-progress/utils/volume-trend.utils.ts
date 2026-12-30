import { ROLLING_WEEKS, type EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import { formatCompact, formatDuration } from '@roxcoach/bff/core/utils/formatters.utils'
import { startOfWeek } from '@roxcoach/bff/core/utils/week-dates.utils'
import type {
    SportBucketDTO,
    SportVolumeDTO,
    VolumeTotalsDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { formatResultDate } from '@/modules/dashboard-personal-bests/utils/personal-bests.utils'
import {
    bucketLabel,
    bucketRangeLabel,
    dateRangeLabel,
} from '@/modules/dashboard-progress/utils/progress.utils'
import type { BarPoint } from '@/modules/dashboard-progress/components/shared/selectable-bar-chart'
import { SPORT_COPY } from '@/modules/dashboard-progress/constants/sport-copy.constants'

export type Metric = 'distance' | 'time' | 'sessions'

export type VolumeChange = { delta: number | null; text: string }

export const METRICS: Metric[] = ['distance', 'time', 'sessions']

export const asMetric = (value: string) => METRICS.find((metric) => metric === value)

export const metricLabel = (metric: Metric, sport: EnduranceSport) => {
    if (metric === 'distance') return 'Distance'
    if (metric === 'time') return 'Time'
    return SPORT_COPY[sport].sessionsLabel
}

export const valueOf = (totals: VolumeTotalsDTO, metric: Metric) => {
    if (metric === 'distance') return totals.distanceKm
    if (metric === 'time') return totals.movingTimeS
    return totals.sessions
}

export const formatValue = (metric: Metric, value: number) => {
    if (metric === 'distance') return `${value.toFixed(1)} km`
    if (metric === 'time') return formatDuration(value) ?? '0m'
    return String(value)
}

export const weekTitle = (start: string, isCurrent: boolean) =>
    isCurrent ? 'This week so far' : bucketRangeLabel(start, 'week')

export const formatAxis = (metric: Metric, value: number) => {
    if (metric === 'time') return `${Math.round(value / 3600)}h`
    return formatCompact(value)
}

const formatWithUnit = (metric: Metric, value: number, sport: EnduranceSport) => {
    if (metric !== 'sessions') return formatValue(metric, value)
    const { session, sessions } = SPORT_COPY[sport]
    return `${value} ${value === 1 ? session : sessions}`
}

// The change must match the two values the athlete reads, so both are rounded as they are shown.
const shownValueOf = (totals: VolumeTotalsDTO, metric: Metric) => {
    const value = valueOf(totals, metric)
    if (metric === 'distance') return Number(value.toFixed(1))
    if (metric === 'time') return value < 60 ? Math.round(value) : Math.floor(value / 60) * 60
    return value
}

const percentageText = (delta: number, before: number) => {
    if (before === 0) return ''
    const percentage = Math.round((delta / before) * 100)
    if (percentage === 0) return '(under 1%) '
    return `(${percentage > 0 ? '+' : ''}${percentage}%) `
}

export const volumeChange = (
    { recent, previous, historyStartsOn }: SportVolumeDTO,
    metric: Metric,
    sport: EnduranceSport
): VolumeChange => {
    if (historyStartsOn !== null)
        return {
            delta: null,
            text: `Your first ${SPORT_COPY[sport].session} here is from ${formatResultDate(historyStartsOn)}, so there are not ${2 * ROLLING_WEEKS} full weeks to compare yet.`,
        }

    const dates = dateRangeLabel(previous.from, previous.to)
    if (previous.sessions === 0)
        return { delta: null, text: `No recorded ${SPORT_COPY[sport].sessions} from ${dates}` }

    const before = shownValueOf(previous, metric)
    const delta = shownValueOf(recent, metric) - before
    if (delta === 0) return { delta: null, text: `Same as ${dates}` }

    return {
        delta,
        text: `${percentageText(delta, before)}vs ${formatWithUnit(metric, before, sport)}, ${dates}`,
    }
}

export const weeklyText = (
    { recent, previous, historyStartsOn }: SportVolumeDTO,
    metric: Metric,
    sport: EnduranceSport
) => {
    const { did, sessions } = SPORT_COPY[sport]
    const active = `${did} in ${recent.activeWeeks} of ${ROLLING_WEEKS} weeks`
    // A mean over weeks before the first activity would read too low.
    if (historyStartsOn !== null && startOfWeek(historyStartsOn) > recent.from) return `${active}.`

    const mean = valueOf(recent, metric) / ROLLING_WEEKS
    const meanText =
        metric === 'sessions' ? `${mean.toFixed(1)} ${sessions}` : formatValue(metric, mean)
    const before =
        historyStartsOn === null ? `, ${previous.activeWeeks} of ${ROLLING_WEEKS} before` : ''
    return `${meanText} a week. ${active}${before}.`
}

export const currentWeekText = (week: VolumeTotalsDTO, metric: Metric, sport: EnduranceSport) =>
    `This week so far: ${week.sessions === 0 ? `no recorded ${SPORT_COPY[sport].sessions}` : formatWithUnit(metric, valueOf(week, metric), sport)}`

export const fourWeeksSummary = (volume: SportVolumeDTO, metric: Metric, sport: EnduranceSport) => {
    const { recent, previous } = volume
    const { delta, text } = volumeChange(volume, metric, sport)
    const total = formatWithUnit(metric, valueOf(recent, metric), sport)
    const intro = `${metricLabel(metric, sport)} per week. Last ${ROLLING_WEEKS} weeks, ${dateRangeLabel(recent.from, recent.to)}: ${total}`
    if (delta === null) return `${intro}. ${text.replace(/\.$/u, '')}.`

    const direction = delta > 0 ? 'more' : 'less'
    return `${intro}, ${formatWithUnit(metric, Math.abs(delta), sport)} ${direction} than ${dateRangeLabel(previous.from, previous.to)}.`
}

/** One bar per week. The last one is the week under way. */
export const volumeBars = (
    weeks: SportBucketDTO[],
    metric: Metric,
    shown: { from: string; to: string }
): BarPoint[] =>
    weeks.map((week, index) => ({
        label: bucketLabel(week.start, 'week'),
        value: valueOf(week, metric),
        isSelected: week.start >= shown.from && week.start <= shown.to,
        isPartial: index === weeks.length - 1,
        average: week.fourWeekAverage === null ? null : valueOf(week.fourWeekAverage, metric),
    }))
