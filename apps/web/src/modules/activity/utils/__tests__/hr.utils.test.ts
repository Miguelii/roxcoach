import { describe, expect, it } from 'vitest'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    hrChartLabel,
    splitAtGaps,
    timeInZones,
    timeInZonesFromHistogram,
} from '@/modules/activity/utils/hr.utils'

const BOUNDS = zoneBoundsBpm({ maxHr: 190, restingHr: 50 }) ?? []

describe('timeInZones', () => {
    it('counts one step per point in the zone of its heart rate', () => {
        const zones = timeInZones(
            {
                stepS: 5,
                points: [
                    [0, 120],
                    [5, 150],
                    [10, 150],
                    [15, 200],
                ],
            },
            BOUNDS
        )

        expect(zones).toEqual([
            { zone: 1, timeS: 5, share: 0.25 },
            { zone: 2, timeS: 0, share: 0 },
            { zone: 3, timeS: 10, share: 0.5 },
            { zone: 4, timeS: 0, share: 0 },
            { zone: 5, timeS: 5, share: 0.25 },
        ])
    })

    it('credits the time until the next point for sparse recordings, not one step', () => {
        const zones = timeInZones(
            {
                stepS: 5,
                points: [
                    [0, 120],
                    [5, 120],
                    [15, 150],
                    [25, 150],
                ],
            },
            BOUNDS
        )

        expect(zones[0]).toEqual({ zone: 1, timeS: 15, share: 0.5 })
        expect(zones[2]).toEqual({ zone: 3, timeS: 15, share: 0.5 })
    })

    it('credits one step across a pause longer than the gap limit', () => {
        const zones = timeInZones(
            {
                stepS: 5,
                points: [
                    [0, 120],
                    [60, 150],
                ],
            },
            BOUNDS
        )

        expect(zones[0]?.timeS).toBe(5)
        expect(zones[2]?.timeS).toBe(5)
    })

    it('returns five empty zones without points', () => {
        const zones = timeInZones({ stepS: 5, points: [] }, BOUNDS)

        expect(zones.map((zone) => zone.zone)).toEqual([1, 2, 3, 4, 5])
        expect(zones.every((zone) => zone.timeS === 0 && zone.share === 0)).toBe(true)
    })
})

describe('timeInZonesFromHistogram', () => {
    it('adds the time of every bin to the zone of its heart rate', () => {
        const zones = timeInZonesFromHistogram(
            {
                v: 1,
                bins: [
                    [120, 60, 0],
                    [150, 120, 0],
                    [200, 60, 0],
                ],
            },
            BOUNDS
        )

        expect(zones).toEqual([
            { zone: 1, timeS: 60, share: 0.25 },
            { zone: 2, timeS: 0, share: 0 },
            { zone: 3, timeS: 120, share: 0.5 },
            { zone: 4, timeS: 0, share: 0 },
            { zone: 5, timeS: 60, share: 0.25 },
        ])
    })

    it('returns five empty zones without bins', () => {
        const zones = timeInZonesFromHistogram({ v: 1, bins: [] }, BOUNDS)

        expect(zones.every((zone) => zone.timeS === 0 && zone.share === 0)).toBe(true)
    })
})

describe('splitAtGaps', () => {
    it('starts a new piece after a gap longer than the limit', () => {
        expect(
            splitAtGaps(
                [
                    [0, 1],
                    [5, 1],
                    [10, 1],
                    [30, 1],
                    [35, 1],
                ],
                10
            )
        ).toEqual([
            [
                [0, 1],
                [5, 1],
                [10, 1],
            ],
            [
                [30, 1],
                [35, 1],
            ],
        ])
    })

    it('keeps a gap of exactly the limit in one piece', () => {
        expect(
            splitAtGaps(
                [
                    [0, 1],
                    [10, 1],
                ],
                10
            )
        ).toHaveLength(1)
    })

    it('returns no pieces without points', () => {
        expect(splitAtGaps([], 10)).toEqual([])
    })
})

describe('hrChartLabel', () => {
    it('states the duration in minutes, the average and the peak', () => {
        expect(hrChartLabel(1017, 140, 158)).toBe(
            'Heart rate over 17 minutes, average 140 bpm, peak 158 bpm'
        )
    })

    it('states hours past an hour', () => {
        expect(hrChartLabel(3900, 150, 170)).toContain('1 hour 5 minutes')
    })
})
