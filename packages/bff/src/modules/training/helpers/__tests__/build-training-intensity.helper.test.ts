import { describe, expect, it } from 'vitest'
import type { HrZoneBounds } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { bucketStarts } from '@roxcoach/bff/core/utils/progress-range.utils'
import { buildTrainingIntensity } from '@roxcoach/bff/modules/training/helpers/build-training-intensity.helper'
import type { HrBin } from '@roxcoach/bff/modules/training/types/progress'

const BOUNDS: HrZoneBounds[] = [
    { zone: 1, fromBpm: 0, toBpm: 119 },
    { zone: 2, fromBpm: 120, toBpm: 139 },
    { zone: 3, fromBpm: 140, toBpm: 159 },
    { zone: 4, fromBpm: 160, toBpm: 179 },
    { zone: 5, fromBpm: 180, toBpm: null },
]

const TODAY = '2026-11-20'
const WEEK_STARTS = bucketStarts('2026-08-24', TODAY, 'week')

const run = (localDate: string, bins: HrBin[] | null) => ({
    localDate,
    hrHistogram: bins === null ? null : { v: 1 as const, bins },
})

const sharesOf = (z2: number, z3: number, z4: number) => ({ 1: 0, 2: z2, 3: z3, 4: z4, 5: 0 })

const minutes = (z2: number, z3: number, z4: number): HrBin[] => [
    [130, z2 * 60, 0],
    [150, z3 * 60, 0],
    [170, z4 * 60, 0],
]

const runsOn = (dates: string[], bins: HrBin[]) => dates.map((date) => run(date, bins))

const build = (runs: ReturnType<typeof run>[]) =>
    buildTrainingIntensity({ runs, today: TODAY, weekStarts: WEEK_STARTS, zoneBounds: BOUNDS })

const LAST_WEEK = ['2026-11-09', '2026-11-11', '2026-11-13']

describe('buildTrainingIntensity', () => {
    it('gives each of the five zones its share', () => {
        const bins: HrBin[] = [
            [100, 600, 0],
            [130, 1800, 0],
            [150, 1200, 0],
            [170, 1800, 0],
            [185, 600, 0],
        ]
        expect(build(runsOn(LAST_WEEK, bins))?.recent).toEqual({
            1: 10,
            2: 30,
            3: 20,
            4: 30,
            5: 10,
        })
    })

    it('weighs by time, not by run', () => {
        const runs = [
            run('2026-11-09', minutes(80, 0, 0)),
            run('2026-11-11', minutes(0, 10, 0)),
            run('2026-11-13', minutes(0, 0, 10)),
        ]
        expect(build(runs)?.recent).toEqual(sharesOf(80, 10, 10))
    })

    it('rounds to whole numbers that add up to 100, a tie going to the lower zone', () => {
        expect(build(runsOn(LAST_WEEK, minutes(10, 10, 10)))?.recent).toEqual(sharesOf(34, 33, 33))
    })

    it('gives the missing point to the largest remainder', () => {
        expect(build(runsOn(LAST_WEEK, minutes(50.2, 30.2, 19.6)))?.recent).toEqual(
            sharesOf(50, 30, 20)
        )
    })

    it('gives every complete week its window and leaves out the week under way', () => {
        const weeks = build([])?.weeks
        expect(weeks).toHaveLength(12)
        expect(weeks?.[0]).toEqual({
            start: '2026-08-24',
            from: '2026-08-03',
            to: '2026-08-30',
            shares: null,
        })
        expect(weeks?.at(-1)).toEqual({
            start: '2026-11-09',
            from: '2026-10-19',
            to: '2026-11-15',
            shares: null,
        })
    })

    it('ignores the runs of the week under way', () => {
        const intensity = build(
            runsOn(['2026-11-16', '2026-11-17', '2026-11-18'], minutes(30, 0, 0))
        )
        expect(intensity).toMatchObject({ recent: null, previous: null })
        expect(intensity?.weeks.every(({ shares }) => shares === null)).toBe(true)
    })

    it('counts the weeks before the range in the first bars', () => {
        const weeks = build(
            runsOn(['2026-08-03', '2026-08-10', '2026-08-17'], minutes(30, 0, 0))
        )?.weeks
        expect(weeks?.[0]?.shares).toEqual(sharesOf(100, 0, 0))
        expect(weeks?.[1]?.shares).toBeNull()
    })

    it('ends on the same shares as the last four weeks', () => {
        const intensity = build(
            runsOn(['2026-10-19', '2026-11-01', '2026-11-15'], minutes(30, 10, 0))
        )
        expect(intensity?.recent).toEqual(sharesOf(75, 25, 0))
        expect(intensity?.weeks.at(-1)?.shares).toEqual(intensity?.recent)
        expect(intensity?.previous).toBeNull()
    })

    it('gives the four weeks before their own shares', () => {
        const intensity = build(
            runsOn(['2026-09-21', '2026-10-01', '2026-10-18'], minutes(10, 10, 20))
        )
        expect(intensity?.recent).toBeNull()
        expect(intensity?.previous).toEqual(sharesOf(25, 25, 50))
    })

    it.each<[string, (HrBin[] | null)[]]>([
        ['two runs', [minutes(30, 0, 0), minutes(30, 0, 0)]],
        ['a third run without a histogram', [minutes(30, 0, 0), minutes(30, 0, 0), null]],
        ['a third run with an empty histogram', [minutes(30, 0, 0), minutes(30, 0, 0), []]],
        ['less than 20 minutes', [minutes(6, 0, 0), minutes(6, 0, 0), minutes(7, 0, 0)]],
    ])('has no shares with %s', (_, histograms) => {
        expect(build(histograms.map((bins) => run('2026-11-09', bins)))?.recent).toBeNull()
    })

    it('is null without zones', () => {
        expect(
            buildTrainingIntensity({
                runs: [],
                today: TODAY,
                weekStarts: WEEK_STARTS,
                zoneBounds: null,
            })
        ).toBeNull()
    })
})
