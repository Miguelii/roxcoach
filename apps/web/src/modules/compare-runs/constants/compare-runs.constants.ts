import { createLoader, createParser, parseAsString } from 'nuqs/server'
import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'

export type MetricId = 'pace' | 'hr' | 'distance' | 'moving-time' | 'elapsed-time' | 'elevation'

export type ComparedIds = { first: string | null; second: string | null }

export const MIN_KM_LAP_M = 950
export const MAX_KM_LAP_M = 1050
export const RUN_LIST_STEP = 20

export const RUN_TYPE_LABELS: Record<RunType, string> = {
    long: 'Long run',
    fast: 'Fast run',
    chill: 'Chill run',
}

export const RUN_LINES: Record<'first' | 'second', { color: string; dash?: string }> = {
    first: { color: 'var(--color-blue)' },
    second: { color: 'var(--color-slate)', dash: '5 3' },
}

export const RUN_PLACES: Record<'first' | 'second', string> = {
    first: 'First run',
    second: 'Second run',
}

export const METRIC_LABELS: Record<MetricId, string> = {
    pace: 'Avg pace',
    hr: 'Avg heart rate',
    distance: 'Distance',
    'moving-time': 'Moving time',
    'elapsed-time': 'Elapsed time',
    elevation: 'Elevation gain',
}

// Only pages of this app that link to the comparison, so a crafted URL cannot turn Back into a link to
// another site.
const ORIGIN_PATH = /^\/(?:dashboard|activities\/[\da-f-]{36})(?:\?.*)?$/iu

const parseAsOrigin = createParser({
    parse: (value) => (ORIGIN_PATH.test(value) ? value : null),
    serialize: (value: string) => value,
})

export const COMPARE_SEARCH_PARAMS = {
    first: parseAsString,
    second: parseAsString,
    from: parseAsOrigin,
}

export const loadCompareSearchParams = createLoader(COMPARE_SEARCH_PARAMS)
