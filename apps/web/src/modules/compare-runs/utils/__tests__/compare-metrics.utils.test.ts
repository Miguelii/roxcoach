import { describe, expect, it } from 'vitest'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__fixtures__/fixtures'
import {
    compareMetrics,
    describePaceDifference,
} from '@/modules/compare-runs/utils/compare-metrics.utils'

const metric = (id: string, first: Partial<ActivityDTO>, second: Partial<ActivityDTO> = {}) => {
    const found = compareMetrics({ ...FIRST_RUN, ...first }, { ...SECOND_RUN, ...second }).find(
        (item) => item.id === id
    )
    if (found === undefined) throw new Error(`no metric ${id}`)
    return found
}

const differences = (first: ActivityDTO, second: ActivityDTO) =>
    compareMetrics(first, second).map((item) => item.difference)

describe('compareMetrics', () => {
    it('describes the first run against the second', () => {
        expect(compareMetrics(FIRST_RUN, SECOND_RUN)).toEqual([
            {
                id: 'pace',
                label: 'Avg pace',
                first: '5:24 /km',
                second: '5:36 /km',
                difference: '12 s/km faster',
            },
            {
                id: 'hr',
                label: 'Avg heart rate',
                first: '148 bpm',
                second: '156 bpm',
                difference: '8 bpm lower',
            },
            {
                id: 'distance',
                label: 'Distance',
                first: '8.2 km',
                second: '7.0 km',
                difference: '1.2 km longer',
            },
            {
                id: 'moving-time',
                label: 'Moving time',
                first: '44:17',
                second: '39:12',
                difference: '5m 05s longer',
            },
            {
                id: 'elapsed-time',
                label: 'Elapsed time',
                first: '46:02',
                second: '40:30',
                difference: '5m 32s longer',
            },
            {
                id: 'elevation',
                label: 'Elevation gain',
                first: null,
                second: '64 m',
                difference: null,
            },
        ])
    })

    it('turns every word around when the runs are swapped', () => {
        expect(differences(SECOND_RUN, FIRST_RUN)).toEqual([
            '12 s/km slower',
            '8 bpm higher',
            '1.2 km shorter',
            '5m 05s shorter',
            '5m 32s shorter',
            null,
        ])
    })

    it('says more or less for the elevation gain', () => {
        expect(metric('elevation', { elevationGainM: 76 }).difference).toBe('12 m more')
        expect(metric('elevation', { elevationGainM: 52 }).difference).toBe('12 m less')
    })

    it('says Same wherever both runs show the same value', () => {
        expect(differences(SECOND_RUN, SECOND_RUN)).toEqual(Array.from({ length: 6 }, () => 'Same'))
    })

    it('works from the values on screen, not the stored ones', () => {
        expect(metric('distance', { distanceM: 8240 }, { distanceM: 8160 })).toMatchObject({
            first: '8.2 km',
            second: '8.2 km',
            difference: 'Same',
        })
    })

    it('gives a time difference its units at every size', () => {
        expect(metric('moving-time', { movingTimeS: 2394 }).difference).toBe('42s longer')
        expect(metric('moving-time', { movingTimeS: 2352 + 3730 }).difference).toBe(
            '1h 02m 10s longer'
        )
    })

    it('works out the pace of a run stored with a zero speed', () => {
        expect(metric('pace', { avgSpeedMps: 0 }).first).toBe('5:24 /km')
    })

    it('falls back to the elapsed time when the stored moving time is zero', () => {
        expect(metric('pace', { avgSpeedMps: null, movingTimeS: 0 }).first).toBe('5:37 /km')
    })

    it.each([
        ['hr', { avgHr: 0 }],
        ['distance', { distanceM: 0 }],
        ['moving-time', { movingTimeS: 0 }],
        ['elapsed-time', { elapsedTimeS: 0 }],
        ['pace', { avgSpeedMps: null, distanceM: null }],
    ])('reads a zero or missing %s as missing', (id, overrides) => {
        expect(metric(id, overrides)).toMatchObject({ first: null, difference: null })
    })

    it('keeps a flat run as a real value', () => {
        expect(metric('elevation', { elevationGainM: 0 })).toMatchObject({
            first: '0 m',
            difference: '64 m less',
        })
    })
})

describe('describePaceDifference', () => {
    it('switches to minutes from 60 seconds', () => {
        expect(describePaceDifference(324, 389, 's/km')).toBe('1m 05s/km faster')
        expect(describePaceDifference(389, 324, 's')).toBe('1m 05s slower')
        expect(describePaceDifference(331, 328, 's')).toBe('3 s slower')
        expect(describePaceDifference(331, 331, 's')).toBe('Same')
    })
})
