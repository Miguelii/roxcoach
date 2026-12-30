import { describe, expect, it } from 'vitest'
import type { ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type {
    ZoneComparisonDTO,
    ZoneEffortDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { makeVolume } from '@/modules/dashboard-progress/__fixtures__/fixtures'
import { summaryPace } from '@/modules/dashboard-progress/utils/run-summary.utils'

const effort = (
    zone: ZoneNumber,
    recentMinutes: number,
    previousMinutes: number,
    isComparable = true
): ZoneEffortDTO => ({
    zone,
    recent: { paceSecPerKm: 342, minutes: recentMinutes, runs: 5 },
    previous: { paceSecPerKm: 350, minutes: previousMinutes, runs: 5 },
    isComparable,
})

const compared = (zones: ZoneEffortDTO[]): ZoneComparisonDTO => ({
    recent: { from: '2026-11-16', to: '2026-12-13' },
    previous: { from: '2026-10-19', to: '2026-11-15' },
    maxHr: 190,
    restingHr: 50,
    zones,
})

describe('summaryPace', () => {
    it.each([
        ['the most minutes over both periods', [effort(2, 60, 40), effort(3, 70, 50)], 3],
        ['the lower zone on a tie', [effort(2, 60, 60), effort(3, 70, 50)], 2],
        ['only a zone that can be compared', [effort(2, 300, 10, false), effort(4, 30, 25)], 4],
    ])('picks %s', (_name, zones, zone) => {
        const pace = summaryPace({
            volume: makeVolume([14, 11], [12, 8]),
            zoneComparison: compared(zones),
            runTypes: [],
        })

        expect(pace).toMatchObject({ kind: 'compared', effort: { zone } })
    })

    it.each([
        ['the most run zone', [effort(2, 60, 40), effort(3, 70, 50)], true],
        ['a tie for the most run zone', [effort(2, 60, 60), effort(3, 70, 50)], true],
        [
            'another zone, when the most run one cannot be compared',
            [effort(2, 300, 10, false), effort(4, 30, 25)],
            false,
        ],
    ])('tells %s', (_name, zones, isMostRunZone) => {
        expect(
            summaryPace({
                volume: makeVolume([14, 11], [12, 8]),
                zoneComparison: compared(zones),
                runTypes: [],
            })
        ).toMatchObject({ isMostRunZone })
    })

    it.each([
        ['no-runs', [0, 0], [0, 0], compared([])],
        ['no-runs', [0, 0], [0, 0], null],
        ['no-heart-rates', [14, 11], [12, 8], null],
        ['no-heart-rate-data', [14, 0], [12, 0], compared([effort(2, 0, 0, false)])],
        ['not-enough', [14, 0], [12, 8], compared([effort(2, 0, 90, false)])],
    ] as const)('is %s for %s and %s', (kind, recent, previous, zoneComparison) => {
        expect(
            summaryPace({ volume: makeVolume(recent, previous), zoneComparison, runTypes: [] })
        ).toEqual({
            kind,
        })
    })
})
