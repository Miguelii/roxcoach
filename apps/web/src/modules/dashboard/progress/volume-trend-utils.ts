import { ROLLING_WEEKS } from '@roxcoach/bff/core/constants/progress.constants'
import { formatCompact, formatDuration } from '@roxcoach/bff/core/utils/formatters.utils'
import { startOfWeek } from '@roxcoach/bff/core/utils/week-dates.utils'
import type {
    RunBucketDTO,
    RunVolumeDTO,
    VolumeTotalsDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { formatResultDate } from '@/modules/dashboard/personal-bests/personal-bests-utils'
import {
    bucketLabel,
    bucketRangeLabel,
    dateRangeLabel,
} from '@/modules/dashboard/progress/progress-utils'
import type { BarPoint } from '@/modules/dashboard/progress/selectable-bar-chart'

export type Metric = 'distance' | 'time' | 'runs'

export type VolumeChange = { delta: number | null; text: string }

export const METRICS: { value: Metric; label: string }[] = [
    { value: 'distance', label: 'Distance' },
    { value: 'time', label: 'Time' },
    { value: 'runs', label: 'Runs' },
]

export const asMetric = (value: string) => METRICS.find((metric) => metric.value === value)?.value

export const metricLabel = (metric: Metric) =>
    METRICS.find(({ value }) => value === metric)?.label ?? ''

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

const formatWithUnit = (metric: Metric, value: number) =>
    metric === 'runs' ? `${value} ${value === 1 ? 'run' : 'runs'}` : formatValue(metric, value)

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
    { recent, previous, historyStartsOn }: RunVolumeDTO,
    metric: Metric
): VolumeChange => {
    if (historyStartsOn !== null)
        return {
            delta: null,
            text: `Your first run here is from ${formatResultDate(historyStartsOn)}, so there are not ${2 * ROLLING_WEEKS} full weeks to compare yet.`,
        }

    const dates = dateRangeLabel(previous.from, previous.to)
    if (previous.sessions === 0) return { delta: null, text: `No recorded runs from ${dates}` }

    const before = shownValueOf(previous, metric)
    const delta = shownValueOf(recent, metric) - before
    if (delta === 0) return { delta: null, text: `Same as ${dates}` }

    return {
        delta,
        text: `${percentageText(delta, before)}vs ${formatWithUnit(metric, before)}, ${dates}`,
    }
}

export const weeklyText = ({ recent, previous, historyStartsOn }: RunVolumeDTO, metric: Metric) => {
    const ran = `Ran in ${recent.activeWeeks} of ${ROLLING_WEEKS} weeks`
    // A mean over weeks before the first run would read too low.
    if (historyStartsOn !== null && startOfWeek(historyStartsOn) > recent.from) return `${ran}.`

    const mean = valueOf(recent, metric) / ROLLING_WEEKS
    const meanText = metric === 'runs' ? `${mean.toFixed(1)} runs` : formatValue(metric, mean)
    const before =
        historyStartsOn === null ? `, ${previous.activeWeeks} of ${ROLLING_WEEKS} before` : ''
    return `${meanText} a week. ${ran}${before}.`
}

export const currentWeekText = (week: VolumeTotalsDTO, metric: Metric) =>
    `This week so far: ${week.sessions === 0 ? 'no recorded runs' : formatWithUnit(metric, valueOf(week, metric))}`

export const fourWeeksSummary = (volume: RunVolumeDTO, metric: Metric) => {
    const { recent, previous } = volume
    const { delta, text } = volumeChange(volume, metric)
    const total = formatWithUnit(metric, valueOf(recent, metric))
    const intro = `${metricLabel(metric)} per week. Last ${ROLLING_WEEKS} weeks, ${dateRangeLabel(recent.from, recent.to)}: ${total}`
    if (delta === null) return `${intro}. ${text.replace(/\.$/u, '')}.`

    const direction = delta > 0 ? 'more' : 'less'
    return `${intro}, ${formatWithUnit(metric, Math.abs(delta))} ${direction} than ${dateRangeLabel(previous.from, previous.to)}.`
}

/** One bar per week. The last one is the week under way. */
export const volumeBars = (
    weeks: RunBucketDTO[],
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
