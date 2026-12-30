import { describe, expect, it } from 'vitest'
import type { RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import { sortRunOptions } from '@/modules/compare-runs/utils/run-options.utils'

const run = (id: string, distanceM: number | null): RunOptionDTO => ({
    id,
    name: id,
    localDate: '2026-12-13',
    distanceM,
    movingTimeS: null,
    elapsedTimeS: null,
    avgSpeedMps: null,
    avgHr: null,
})

const RUNS = [
    run('a', 6400),
    run('b', 7000),
    run('c', 8500),
    run('d', null),
    run('e', 8100),
    run('f', 7900),
]

const idsOf = (runs: RunOptionDTO[]) => runs.map((option) => option.id)

describe('sortRunOptions', () => {
    it('puts the closest distance first, the most recent first on a tie and no distance last', () => {
        expect(idsOf(sortRunOptions(RUNS, 8000, null))).toEqual(['e', 'f', 'c', 'b', 'a', 'd'])
    })

    it('puts a stored distance of zero last, like a missing one', () => {
        const runs = [run('zero', 0), run('long', 10_500), run('near', 5200)]

        expect(idsOf(sortRunOptions(runs, 5000, null))).toEqual(['near', 'long', 'zero'])
    })

    it('keeps the most recent first without a distance to compare with', () => {
        expect(idsOf(sortRunOptions(RUNS, null, null))).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    })

    it('leaves out the run of the other slot', () => {
        expect(idsOf(sortRunOptions(RUNS, 8000, 'e'))).toEqual(['f', 'c', 'b', 'a', 'd'])
    })

    it('does not change the list it is given', () => {
        sortRunOptions(RUNS, 8000, null)

        expect(idsOf(RUNS)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
    })
})
