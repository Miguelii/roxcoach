import { describe, expect, it } from 'vitest'
import type { RunType } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import { rollingPeriods } from '@roxcoach/bff/core/utils/progress-range.utils'
import { buildRunTypePaces } from '@roxcoach/bff/modules/training/helpers/build-run-type-paces.helper'

const TODAY = '2026-12-17'

const run = (localDate: string, runType: RunType | null, km: number, paceS: number) => ({
    localDate,
    runType,
    distanceM: km * 1000,
    movingTimeS: km * paceS,
    avgHr: null,
})

const RUNS = [
    run('2026-10-20', 'chill', 5, 360),
    run('2026-10-27', 'chill', 5, 360),
    run('2026-11-03', 'chill', 5, 360),
    run('2026-11-17', 'chill', 5, 340),
    run('2026-11-18', 'fast', 5, 270),
    run('2026-11-24', 'chill', 5, 340),
    run('2026-12-01', 'chill', 10, 340),
    run('2026-12-02', null, 1, 900),
]

const pacesOf = (runs: typeof RUNS) =>
    buildRunTypePaces({
        runs,
        weekStarts: ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'],
        today: TODAY,
        periods: rollingPeriods(TODAY),
    })

describe('buildRunTypePaces', () => {
    const paces = pacesOf(RUNS)

    it('keeps each type apart and leaves out the ones without runs in the range', () => {
        expect(paces.map(({ runType }) => runType)).toEqual(['chill', 'fast', null])
        expect(paces[0]).toMatchObject({ paceSecPerKm: 340, runs: 3 })
        expect(paces[1]).toMatchObject({ paceSecPerKm: 270, runs: 1 })
    })

    it('has one point per week, null in a week without that type', () => {
        expect(paces[1]?.points).toEqual([
            { start: '2026-11-16', paceSecPerKm: 270, runs: 1 },
            { start: '2026-11-23', paceSecPerKm: null, runs: 0 },
            { start: '2026-11-30', paceSecPerKm: null, runs: 0 },
            { start: '2026-12-07', paceSecPerKm: null, runs: 0 },
            { start: '2026-12-14', paceSecPerKm: null, runs: 0 },
        ])
    })

    it('compares a type with three runs in each period', () => {
        expect(paces[0]).toMatchObject({
            runType: 'chill',
            recent: { paceSecPerKm: 340, runs: 3 },
            previous: { paceSecPerKm: 360, runs: 3 },
            isComparable: true,
        })
        expect(pacesOf(RUNS.slice(1))[0]?.isComparable).toBe(false)
    })

    it('never compares the runs without a type', () => {
        const untyped = RUNS.map((entry) => ({ ...entry, runType: null }))
        expect(pacesOf(untyped)[0]).toMatchObject({ isComparable: false, recent: { runs: 5 } })
    })
})
