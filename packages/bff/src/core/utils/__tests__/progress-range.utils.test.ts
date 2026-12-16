import { describe, expect, it } from 'vitest'
import { PROGRESS_RANGES } from '@roxcoach/bff/core/constants/progress.constants'
import {
    bucketStartOf,
    bucketStarts,
    rangeBounds,
    rollingPeriods,
} from '@roxcoach/bff/core/utils/progress-range.utils'

describe('rollingPeriods', () => {
    it.each([
        ['a Wednesday', '2026-12-16', ['2026-11-16', '2026-12-13'], ['2026-10-19', '2026-11-15']],
        ['a Monday', '2026-12-14', ['2026-11-16', '2026-12-13'], ['2026-10-19', '2026-11-15']],
        ['a Sunday', '2026-12-13', ['2026-11-09', '2026-12-06'], ['2026-10-12', '2026-11-08']],
        ['after week 53', '2027-01-06', ['2026-12-07', '2027-01-03'], ['2026-11-09', '2026-12-06']],
    ])('takes the eight complete weeks before %s', (_name, today, recent, previous) => {
        expect(rollingPeriods(today)).toEqual({
            recent: { from: recent[0], to: recent[1] },
            previous: { from: previous[0], to: previous[1] },
        })
    })
})

describe('rangeBounds', () => {
    it('starts 3m on the Monday 12 weeks before the current week', () => {
        expect(rangeBounds('2026-11-20', '3m')).toEqual({ from: '2026-08-24', granularity: 'week' })
    })

    it('starts 6m 25 weeks before the current week', () => {
        expect(rangeBounds('2026-11-20', '6m')).toEqual({ from: '2026-05-25', granularity: 'week' })
    })

    it('starts 12m on the Monday 51 weeks before the current week', () => {
        expect(rangeBounds('2026-11-20', '12m')).toEqual({
            from: '2025-11-24',
            granularity: 'week',
        })
    })
})

describe('PROGRESS_RANGES', () => {
    it('lists the supported ranges and every one has bounds ending at today', () => {
        expect(PROGRESS_RANGES).toEqual(['3m', '6m', '12m'])
        for (const range of PROGRESS_RANGES) {
            const { from, granularity } = rangeBounds('2026-11-20', range)
            expect(bucketStarts(from, '2026-11-20', granularity).at(-1)).toBe(
                bucketStartOf('2026-11-20', granularity)
            )
        }
    })
})

describe('bucketStartOf', () => {
    it('puts Sunday and Monday in different weeks', () => {
        expect(bucketStartOf('2026-11-22', 'week')).toBe('2026-11-16')
        expect(bucketStartOf('2026-11-23', 'week')).toBe('2026-11-23')
    })

    it('uses the first of the month for months', () => {
        expect(bucketStartOf('2026-11-20', 'month')).toBe('2026-11-01')
    })
})

describe('bucketStarts', () => {
    it('lists 13 weekly buckets ending with the current week', () => {
        const { from } = rangeBounds('2026-11-20', '3m')
        const starts = bucketStarts(from, '2026-11-20', 'week')
        expect(starts).toHaveLength(13)
        expect(starts.at(-1)).toBe('2026-11-16')
        expect(starts[1]).toBe('2026-08-31')
    })

    it('lists 12 monthly buckets without gaps across a year boundary', () => {
        const starts = bucketStarts('2025-12-01', '2026-11-20', 'month')
        expect(starts).toHaveLength(12)
        expect(starts[0]).toBe('2025-12-01')
        expect(starts[1]).toBe('2026-01-01')
        expect(starts.at(-1)).toBe('2026-11-01')
    })
})
