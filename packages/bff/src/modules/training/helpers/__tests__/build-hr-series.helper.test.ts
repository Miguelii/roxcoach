// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
    buildHrSeries,
    parseHrSeries,
} from '@roxcoach/bff/modules/training/helpers/build-hr-series.helper'
import type { HrSample } from '@roxcoach/bff/modules/training/types/progress'

const STARTED_AT = '2026-11-28T10:00:00.000Z'
const T0 = Date.parse(STARTED_AT)

const s = (offsetS: number, hr: number | null): HrSample => ({
    t: T0 + offsetS * 1000,
    hr,
    distanceM: null,
    speedMps: null,
})

describe('buildHrSeries', () => {
    it('buckets samples into 5 s means', () => {
        expect(buildHrSeries([s(0, 100), s(2, 104), s(5, 110), s(9, 111)], STARTED_AT)).toEqual({
            v: 1,
            step_s: 5,
            points: [
                [0, 102],
                [5, 111],
            ],
        })
    })

    it('keeps stationary samples', () => {
        expect(buildHrSeries([s(0, 140), s(1, 142)], STARTED_AT).points).toEqual([[0, 141]])
    })

    it('drops bpm outside 30..250 and null hr', () => {
        expect(
            buildHrSeries([s(0, 20), s(1, 260), s(2, null), s(5, 120)], STARTED_AT).points
        ).toEqual([[5, 120]])
    })

    it('ignores samples before the start', () => {
        expect(buildHrSeries([s(-3, 90), s(1, 120)], STARTED_AT).points).toEqual([[0, 120]])
    })

    it('leaves empty buckets out', () => {
        expect(
            buildHrSeries([s(0, 120), s(30, 130)], STARTED_AT).points.map(([offset]) => offset)
        ).toEqual([0, 30])
    })

    it('returns empty points for no samples', () => {
        expect(buildHrSeries([], STARTED_AT)).toEqual({ v: 1, step_s: 5, points: [] })
    })
})

describe('parseHrSeries', () => {
    it('returns a valid series', () => {
        const series = { v: 1, step_s: 5, points: [[0, 120]] }
        expect(parseHrSeries(series)).toEqual(series)
    })

    it('rejects another version', () => {
        expect(parseHrSeries({ v: 2, step_s: 5, points: [] })).toBeNull()
    })

    it('rejects a malformed point', () => {
        expect(parseHrSeries({ v: 1, step_s: 5, points: [[0, 120, 3]] })).toBeNull()
    })

    it('rejects null', () => {
        expect(parseHrSeries(null)).toBeNull()
    })
})
