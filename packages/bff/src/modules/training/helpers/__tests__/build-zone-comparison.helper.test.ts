import { describe, expect, it } from 'vitest'
import type { HrZoneBounds, ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import { buildZoneComparison } from '@roxcoach/bff/modules/training/helpers/build-zone-comparison.helper'
import type { HrHistogram, ZoneComparisonDTO } from '@roxcoach/bff/modules/training/types/progress'

type Run = { localDate: string; hrHistogram: HrHistogram | null }

const BOUNDS: HrZoneBounds[] = [
    { zone: 1, fromBpm: 0, toBpm: 119 },
    { zone: 2, fromBpm: 120, toBpm: 139 },
    { zone: 3, fromBpm: 140, toBpm: 159 },
    { zone: 4, fromBpm: 160, toBpm: 179 },
    { zone: 5, fromBpm: 180, toBpm: null },
]

const BOUNDS_WITH_130_IN_Z3: HrZoneBounds[] = [
    { zone: 1, fromBpm: 0, toBpm: 109 },
    { zone: 2, fromBpm: 110, toBpm: 124 },
    { zone: 3, fromBpm: 125, toBpm: 159 },
    { zone: 4, fromBpm: 160, toBpm: 179 },
    { zone: 5, fromBpm: 180, toBpm: null },
]

const z2Run = (localDate: string, timeS: number, distanceM: number): Run => ({
    localDate,
    hrHistogram: { v: 1, bins: [[130, timeS, distanceM]] },
})

const runsOn = (date: string, seconds: number[]) =>
    seconds.map((timeS) => z2Run(date, timeS, timeS * 3))

const compare = (
    runs: Run[],
    overrides: Partial<Omit<Parameters<typeof buildZoneComparison>[0], 'runs'>> = {}
) =>
    buildZoneComparison({
        runs,
        today: '2026-12-16',
        zoneBounds: BOUNDS,
        heartRates: { maxHr: 190, restingHr: 50 },
        ...overrides,
    })

const zone = (dto: ZoneComparisonDTO | null, number: ZoneNumber) =>
    dto?.zones.find((effort) => effort.zone === number)

const PREVIOUS = [
    z2Run('2026-10-19', 600, 1500),
    z2Run('2026-11-01', 600, 1500),
    z2Run('2026-11-15', 600, 1500),
]

describe('buildZoneComparison', () => {
    it('divides total time by total distance, so a long run weighs more', () => {
        const recent = [
            z2Run('2026-11-16', 600, 2000),
            z2Run('2026-12-01', 3000, 8000),
            z2Run('2026-12-13', 600, 2000),
        ]
        const dto = compare([...PREVIOUS, ...recent])

        expect(dto).toMatchObject({
            recent: { from: '2026-11-16', to: '2026-12-13' },
            previous: { from: '2026-10-19', to: '2026-11-15' },
            maxHr: 190,
            restingHr: 50,
        })
        expect(dto?.zones).toHaveLength(5)
        expect(zone(dto, 2)).toEqual({
            zone: 2,
            recent: { paceSecPerKm: 350, minutes: 70, runs: 3 },
            previous: { paceSecPerKm: 400, minutes: 30, runs: 3 },
            isComparable: true,
        })
    })

    it('leaves out the week under way and what is older than eight weeks', () => {
        const dto = compare([z2Run('2026-12-14', 600, 2000), z2Run('2026-10-18', 600, 2000)])

        expect(zone(dto, 2)).toMatchObject({ recent: { runs: 0 }, previous: { runs: 0 } })
    })

    it.each([
        ['3 runs of 10 minutes', [600, 600, 600], true],
        ['a third run just under 10 minutes', [1800, 1800, 599], false],
        ['2 long runs', [3000, 3000], false],
    ])(
        'needs 3 runs with 10 minutes in the zone in each period: %s',
        (_name, times, isComparable) => {
            const enough = [600, 600, 600]
            const thinRecent = compare([
                ...runsOn('2026-12-01', times),
                ...runsOn('2026-11-01', enough),
            ])
            const thinPrevious = compare([
                ...runsOn('2026-12-01', enough),
                ...runsOn('2026-11-01', times),
            ])

            expect(zone(thinRecent, 2)?.isComparable).toBe(isComparable)
            expect(zone(thinPrevious, 2)?.isComparable).toBe(isComparable)
        }
    )

    it('leaves out a stay under 10 minutes, and a run without heart rate', () => {
        const dto = compare([
            z2Run('2026-12-01', 240, 800),
            { localDate: '2026-12-01', hrHistogram: null },
            { localDate: '2026-12-01', hrHistogram: { v: 1, bins: [] } },
        ])

        expect(zone(dto, 2)?.recent).toEqual({ paceSecPerKm: null, minutes: 0, runs: 0 })
    })

    it('moves both periods when the zones change', () => {
        const recent = [z2Run('2026-12-01', 600, 2000)]
        const dto = compare([...PREVIOUS, ...recent], { zoneBounds: BOUNDS_WITH_130_IN_Z3 })

        expect(zone(dto, 2)).toMatchObject({ recent: { runs: 0 }, previous: { runs: 0 } })
        expect(zone(dto, 3)).toMatchObject({ recent: { runs: 1 }, previous: { runs: 3 } })
    })

    it('is null without zones', () => {
        expect(compare(PREVIOUS, { zoneBounds: null })).toBeNull()
    })
})
