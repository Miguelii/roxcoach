import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import {
    formatBpm,
    formatClock,
    formatKm,
    formatPaceSeconds,
} from '@roxcoach/bff/core/utils/formatters.utils'
import {
    METRIC_LABELS,
    type MetricId,
} from '@/modules/compare-runs/constants/compare-runs.constants'
import {
    elevationGainOf,
    paceSPerKmOf,
    positiveOrNull,
} from '@/modules/compare-runs/utils/run-values.utils'

export type ComparedMetric = {
    id: MetricId
    label: string
    first: string | null
    second: string | null
    difference: string | null
}

type MetricRule = {
    id: MetricId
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
        displayedValueOf: paceSPerKmOf,
        format: formatPaceSeconds,
        describe: (first, second) => describePaceDifference(first, second, 's/km'),
    },
    {
        id: 'hr',
        displayedValueOf: (activity) => roundedOrNull(positiveOrNull(activity.avgHr)),
        format: formatBpm,
        describe: describeWith('higher', 'lower', (gap) => `${gap} bpm`),
    },
    {
        id: 'distance',
        displayedValueOf: (activity) => {
            const distanceM = positiveOrNull(activity.distanceM)
            return distanceM === null ? null : kmTenthsOf(distanceM)
        },
        format: (tenths) => formatKm(tenths * 100),
        describe: describeWith('longer', 'shorter', (gap) => `${(gap / 10).toFixed(1)} km`),
    },
    {
        id: 'moving-time',
        displayedValueOf: (activity) => roundedOrNull(positiveOrNull(activity.movingTimeS)),
        format: formatClock,
        describe: describeWith('longer', 'shorter', timeWithUnits),
    },
    {
        id: 'elapsed-time',
        displayedValueOf: (activity) => roundedOrNull(positiveOrNull(activity.elapsedTimeS)),
        format: formatClock,
        describe: describeWith('longer', 'shorter', timeWithUnits),
    },
    {
        id: 'elevation',
        displayedValueOf: (activity) => roundedOrNull(elevationGainOf(activity)),
        format: (metres) => `${metres} m`,
        describe: describeWith('more', 'less', (gap) => `${gap} m`),
    },
]

export const compareMetrics = (first: ActivityDTO, second: ActivityDTO): ComparedMetric[] =>
    METRIC_RULES.map(({ id, displayedValueOf, format, describe }) => {
        const firstValue = displayedValueOf(first)
        const secondValue = displayedValueOf(second)
        return {
            id,
            label: METRIC_LABELS[id],
            first: firstValue === null ? null : format(firstValue),
            second: secondValue === null ? null : format(secondValue),
            difference:
                firstValue === null || secondValue === null
                    ? null
                    : describe(firstValue, secondValue),
        }
    })
