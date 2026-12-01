import { formatClock, formatPaceSeconds, formatSpeed } from '@/_bff/core/utils/formatters.utils'

export type Measure = 'pace' | 'speed'

export type SeriesId = Measure | 'hr'

export type SeriesConfig = {
    key: 'paceSPerKm' | 'speedKmh' | 'hr'
    label: string
    color: string
    step: number
    // Pace is read "faster is higher": the axis grows downward.
    invert: boolean
    axis: (value: number) => string
    // The value of a point in the tooltip (pace in s/km, speed in km/h, heart rate in bpm).
    format: (value: number | null) => string
}

export const DASH = '-'

export const formatHr = (bpm: number | null) => (bpm === null ? DASH : `${Math.round(bpm)} bpm`)

export const SERIES_CONFIG: Record<SeriesId, SeriesConfig> = {
    pace: {
        key: 'paceSPerKm',
        label: 'Pace',
        color: 'var(--color-blue)',
        step: 15,
        invert: true,
        axis: (value) => formatClock(value) ?? DASH,
        format: (value) => formatPaceSeconds(value) ?? DASH,
    },
    speed: {
        key: 'speedKmh',
        label: 'Speed',
        color: 'var(--color-blue)',
        step: 2,
        invert: false,
        axis: (value) => String(Math.round(value)),
        format: (value) => (value === null ? DASH : (formatSpeed(value / 3.6) ?? DASH)),
    },
    hr: {
        key: 'hr',
        label: 'Heart rate',
        color: 'var(--color-destructive)',
        step: 10,
        invert: false,
        axis: (value) => String(Math.round(value)),
        format: formatHr,
    },
}
