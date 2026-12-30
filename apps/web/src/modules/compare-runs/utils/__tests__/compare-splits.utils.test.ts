import { describe, expect, it } from 'vitest'
import type { LapDTO } from '@roxcoach/bff/modules/training/types'
import { makeLap } from '@/modules/calendar/__fixtures__/fixtures'
import { compareSplits } from '@/modules/compare-runs/utils/compare-splits.utils'

const NAMES = { first: 'Easy run Monsanto', second: 'Evening run' }
const SECOND_UNAVAILABLE = {
    status: 'unavailable',
    message: 'Evening run has no kilometre splits, so they are not compared.',
}

const lapsOf = (...laps: [distanceM: number, timeS: number | null][]): LapDTO[] =>
    laps.map(([distanceM, timeS], index) =>
        makeLap({ lapIndex: index + 1, distanceM, movingTimeS: timeS, elapsedTimeS: timeS })
    )

const THREE_KM = lapsOf([1000, 328], [1000, 331], [1000, 334])

const kilometresOf = (laps: LapDTO[]) => {
    const splits = compareSplits(laps, THREE_KM, NAMES)
    if (splits.status === 'unavailable') return splits.message
    return splits.rows.filter((row) => row.first !== null).map((row) => row.km)
}

describe('compareSplits', () => {
    it('compares each full kilometre and leaves out the last partial one', () => {
        const first = lapsOf([1000, 331], [1000, 328], [200, 64])

        expect(compareSplits(first, THREE_KM, NAMES)).toEqual({
            status: 'ready',
            rows: [
                { km: 1, first: '5:31', second: '5:28', difference: '3 s slower' },
                { km: 2, first: '5:28', second: '5:31', difference: '3 s faster' },
                { km: 3, first: null, second: '5:34', difference: null },
            ],
        })
    })

    it('says Same for equal paces', () => {
        const splits = compareSplits(THREE_KM, THREE_KM, NAMES)

        expect(splits.status === 'ready' && splits.rows.map((row) => row.difference)).toEqual([
            'Same',
            'Same',
            'Same',
        ])
    })

    it('accepts laps from 950 to 1050 m as kilometres', () => {
        const message = 'Easy run Monsanto has no kilometre splits, so they are not compared.'

        expect(kilometresOf(lapsOf([950, 300], [1050, 340], [1000, 330]))).toEqual([1, 2, 3])
        expect(kilometresOf(lapsOf([949, 300], [1000, 330]))).toBe(message)
        expect(kilometresOf(lapsOf([1051, 300], [1000, 330]))).toBe(message)
    })

    it('counts the last lap only when it is a full kilometre', () => {
        expect(kilometresOf(lapsOf([1000, 330], [960, 320]))).toEqual([1, 2])
        expect(kilometresOf(lapsOf([1000, 330], [940, 320]))).toEqual([1])
    })

    it.each([
        ['one lap for the whole run', lapsOf([8000, 2600])],
        ['interval laps', lapsOf([400, 90], [400, 92], [400, 91])],
        ['a lap without a time in the middle', lapsOf([1000, 330], [1000, null], [1000, 331])],
        ['no laps', []],
    ])('does not compare %s', (_case, laps) => {
        expect(compareSplits(THREE_KM, laps, NAMES)).toEqual(SECOND_UNAVAILABLE)
    })

    it('says when neither run has kilometre splits', () => {
        expect(compareSplits([], lapsOf([8000, 2600]), NAMES)).toEqual({
            status: 'unavailable',
            message: 'Neither run has kilometre splits, so they are not compared.',
        })
    })
})
