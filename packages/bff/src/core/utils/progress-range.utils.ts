import { ROLLING_WEEKS, type ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    addDays,
    formatIsoDate,
    parseIsoDate,
    startOfWeek,
} from '@roxcoach/bff/core/utils/week-dates.utils'

type Granularity = 'week' | 'month'

type RangeBounds = { from: string; granularity: Granularity }

const WEEKS_BY_RANGE = { '3m': 13, '6m': 26, '12m': 52 } as const

const firstOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`

/** First date of the bucket that contains `date`: Monday for weeks, the 1st for months. */
export const bucketStartOf = (date: string, granularity: Granularity) =>
    granularity === 'week' ? startOfWeek(date) : firstOfMonth(date)

const nextBucketStart = (start: string, granularity: Granularity) => {
    if (granularity === 'week') return addDays(start, 7)
    const d = parseIsoDate(start)
    return formatIsoDate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)))
}

export function rangeBounds(today: string, range: ProgressRange): RangeBounds {
    return {
        from: addDays(startOfWeek(today), -7 * (WEEKS_BY_RANGE[range] - 1)),
        granularity: 'week',
    }
}

/** Where to read from so the first week of the range has the weeks of its rolling average. */
export const firstAverageFrom = (today: string, range: ProgressRange) =>
    addDays(rangeBounds(today, range).from, -7 * (ROLLING_WEEKS - 1))

const periodEndingBefore = (end: string) => ({
    from: addDays(end, -7 * ROLLING_WEEKS),
    to: addDays(end, -1),
})

/** The last complete weeks and the same number before them, whatever the range of the charts. */
export const rollingPeriods = (today: string) => {
    const recent = periodEndingBefore(startOfWeek(today))
    return { recent, previous: periodEndingBefore(recent.from) }
}

export function bucketStarts(from: string, today: string, granularity: Granularity): string[] {
    const last = bucketStartOf(today, granularity)
    const starts: string[] = []
    for (let s = from; s <= last; s = nextBucketStart(s, granularity)) starts.push(s)
    return starts
}
