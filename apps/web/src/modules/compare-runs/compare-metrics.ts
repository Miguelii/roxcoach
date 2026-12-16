import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { formatClock, formatKm, formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import { elevationGainOf, paceSPerKmOf, positiveOrNull } from '@/modules/compare-runs/run-values'

export type ComparedMetric = {
    id: 'pace' | 'hr' | 'distance' | 'moving-time' | 'elapsed-time' | 'elevation'
    label: string
    first: string | null
    second: string | null
    difference: string | null
}

type MetricRule = Pick<ComparedMetric, 'id' | 'label'> & {
    displayedValueOf: (activity: ActivityDTO) => number | null
    format: (value: number) => string | null
    describe: (first: number, second: number) => string
}

const SAME = 'Same'

const twoDigits = (value: number) => String(value).padStart(2, '0')

const roundedOrNull = (value: number | null) => (value === null ? null : Math.round(value))

const timeWithUnits = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const rest = seconds % 60

    if (hours > 0) return `${hours}h ${twoDigits(minutes)}m ${twoDigits(rest)}s`
    if (minutes > 0) return `${minutes}m ${twoDigits(rest)}s`
    return `${rest}s`
}

export const describePaceDifference = (firstS: number, secondS: number, unit: 's/km' | 's') => {
    const gapS = Math.abs(firstS - secondS)
    if (gapS === 0) return SAME

    const size = gapS < 60 ? `${gapS} ${unit}` : timeWithUnits(gapS).replace(/s$/u, unit)
    return `${size} ${firstS < secondS ? 'faster' : 'slower'}`
}

const describeWith =
    (more: string, less: string, size: (gap: number) => string) =>
    (first: number, second: number) =>
        first === second
            ? SAME
            : `${size(Math.abs(first - second))} ${first > second ? more : less}`

const kmTenthsOf = (distanceM: number) => Math.round(Number((distanceM / 1000).toFixed(1)) * 10)

const METRIC_RULES: MetricRule[] = [
    {
        id: 'pace',
        label: 'Avg pace',
        displayedValueOf: paceSPerKmOf,
        format: formatPaceSeconds,
        describe: (first, second) => describePaceDifference(first, second, 's/km'),
    },
    {
        id: 'hr',
        label: 'Avg heart rate',
        displayedValueOf: (activity) => roundedOrNull(positiveOrNull(activity.avgHr)),
        format: (bpm) => `${bpm} bpm`,
        describe: describeWith('higher', 'lower', (gap) => `${gap} bpm`),
    },
    {
        id: 'distance',
        label: 'Distance',
        displayedValueOf: (activity) => {
            const distanceM = positiveOrNull(activity.distanceM)
            return distanceM === null ? null : kmTenthsOf(distanceM)
        },
        format: (tenths) => formatKm(tenths * 100),
        describe: describeWith('longer', 'shorter', (gap) => `${(gap / 10).toFixed(1)} km`),
    },
    {
        id: 'moving-time',
        label: 'Moving time',
        displayedValueOf: (activity) => roundedOrNull(positiveOrNull(activity.movingTimeS)),
        format: formatClock,
        describe: describeWith('longer', 'shorter', timeWithUnits),
    },
    {
        id: 'elapsed-time',
        label: 'Elapsed time',
        displayedValueOf: (activity) => roundedOrNull(positiveOrNull(activity.elapsedTimeS)),
        format: formatClock,
        describe: describeWith('longer', 'shorter', timeWithUnits),
    },
    {
        id: 'elevation',
        label: 'Elevation gain',
        displayedValueOf: (activity) => roundedOrNull(elevationGainOf(activity)),
        format: (metres) => `${metres} m`,
        describe: describeWith('more', 'less', (gap) => `${gap} m`),
    },
]

export const compareMetrics = (first: ActivityDTO, second: ActivityDTO): ComparedMetric[] =>
    METRIC_RULES.map(({ id, label, displayedValueOf, format, describe }) => {
        const firstValue = displayedValueOf(first)
        const secondValue = displayedValueOf(second)
        return {
            id,
            label,
            first: firstValue === null ? null : format(firstValue),
            second: secondValue === null ? null : format(secondValue),
            difference:
                firstValue === null || secondValue === null
                    ? null
                    : describe(firstValue, secondValue),
        }
    })
