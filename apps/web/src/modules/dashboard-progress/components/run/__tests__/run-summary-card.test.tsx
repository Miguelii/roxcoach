import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import type {
    RunProgressDTO,
    RunVolumeDTO,
    ZoneComparisonDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { makeVolume } from '@/modules/dashboard-progress/__fixtures__/fixtures'
import {
    RunSummaryCard,
    RunSummaryCardLoading,
} from '@/modules/dashboard-progress/components/run/run-summary-card'

const BASE = makeVolume([14, 11], [12, 8])

const VOLUME: RunVolumeDTO = {
    ...BASE,
    recent: { ...BASE.recent, distanceKm: 148, activeWeeks: 4 },
    previous: { ...BASE.previous, distanceKm: 124, activeWeeks: 4 },
}

const COMPARISON: ZoneComparisonDTO = {
    recent: { from: '2026-11-16', to: '2026-12-13' },
    previous: { from: '2026-10-19', to: '2026-11-15' },
    maxHr: 190,
    restingHr: 50,
    zones: [
        {
            zone: 2,
            recent: { paceSecPerKm: 342, minutes: 212, runs: 9 },
            previous: { paceSecPerKm: 350, minutes: 168, runs: 7 },
            isComparable: true,
        },
    ],
}

const NOT_COMPARABLE: ZoneComparisonDTO = {
    ...COMPARISON,
    zones: COMPARISON.zones.map((effort) => ({ ...effort, isComparable: false })),
}

const data = (overrides: Partial<RunProgressDTO> = {}): RunProgressDTO => ({
    range: '12m',
    granularity: 'week',
    hasSessions: true,
    buckets: [],
    zoneBounds: zoneBoundsBpm({ maxHr: 190, restingHr: 50 }),
    hasZoneData: true,
    zoneComparison: COMPARISON,
    intensity: null,
    runTypePaces: [],
    volume: VOLUME,
    goal: null,
    kpis: { avgPaceSecPerKm: 330, distanceKm: 272, runs: 26, recentPaceSecPerKm: 330 },
    ...overrides,
})

const card = (overrides: Partial<RunProgressDTO> = {}) => {
    const onOpenRun = vi.fn()
    render(<RunSummaryCard data={data(overrides)} onOpenRun={onOpenRun} />)
    return { onOpenRun }
}

const expectTexts = (texts: Record<string, string>) => {
    for (const [id, text] of Object.entries(texts))
        expect(screen.getByTestId(`run-summary-${id}`)).toHaveTextContent(text)
}

const expectMissing = (ids: string[]) => {
    for (const id of ids) expect(screen.queryByTestId(`run-summary-${id}`)).toBeNull()
}

describe('RunSummaryCard', () => {
    it('shows volume, consistency and pace with the data behind them', () => {
        card()

        expectTexts({
            period: '16 Nov to 13 Dec',
            volume: '148.0 km',
            'volume-delta': '+24.0 km',
            'volume-change': '(+19%) vs 124.0 km, 19 Oct to 15 Nov',
            consistency: '4 of 4 weeks',
            'consistency-before': '4 of 4 before',
            'pace-label': 'Pace in Z2',
            pace: '5:42 /km',
            'pace-change': '0:08 faster',
            'pace-reason': 'in your most run zone',
        })
        expect(screen.getByTestId('zone-effort-icon-faster')).toBeInTheDocument()
        expectMissing(['pace-missing', 'empty'])
    })

    it('keeps the title and its dates in one line of text', () => {
        card()
        const heading = screen.getByTestId('run-summary-heading')

        expect(heading).toHaveTextContent('Running, last 4 weeks · 16 Nov to 13 Dec')
        expect(heading.childNodes).toHaveLength(1)
    })

    it('never calls a zone the most run when a busier one has too little data to compare', () => {
        card({
            zoneComparison: {
                ...COMPARISON,
                zones: [
                    ...COMPARISON.zones,
                    {
                        zone: 3,
                        recent: { paceSecPerKm: 320, minutes: 600, runs: 9 },
                        previous: { paceSecPerKm: null, minutes: 10, runs: 1 },
                        isComparable: false,
                    },
                ],
            },
        })

        expectTexts({ 'pace-label': 'Pace in Z2' })
        expect(screen.getByTestId('run-summary-pace-reason')).toHaveTextContent(
            /^in your most run zone with enough data$/u
        )
    })

    it('compares a run type when heart rate cannot, and says so', () => {
        card({
            zoneComparison: NOT_COMPARABLE,
            runTypePaces: [
                {
                    runType: 'chill',
                    paceSecPerKm: 350,
                    runs: 14,
                    recent: { paceSecPerKm: 340, runs: 8 },
                    previous: { paceSecPerKm: 360, runs: 6 },
                    isComparable: true,
                    points: [],
                },
            ],
        })

        expectTexts({
            'pace-label': 'Pace, chill runs',
            pace: '5:40 /km',
            'pace-change': '0:20 faster',
            'pace-reason': 'not enough heart rate data',
        })
    })

    it('points to Settings without a max or resting heart rate', () => {
        card({ zoneComparison: null, zoneBounds: null, hasZoneData: false })

        expectTexts({
            'pace-label': 'Pace at the same effort',
            'pace-missing':
                'Add your max and resting heart rate in Settings to compare your pace at the same effort.',
        })
        expect(screen.getByTestId('run-summary-settings')).toHaveAttribute('href', '/settings')
        expectMissing(['pace', 'pace-change'])
    })

    it('says that no run has heart rate data', () => {
        card({ volume: makeVolume([14, 0], [12, 0]), zoneComparison: NOT_COMPARABLE })

        expectTexts({
            'pace-label': 'Pace at the same effort',
            'pace-missing': 'None of these runs has heart rate data.',
        })
        expectMissing(['pace', 'pace-change'])
    })

    it('says what a comparison needs when heart rate data is only in the older weeks', () => {
        card({ volume: makeVolume([14, 0], [12, 8]), zoneComparison: NOT_COMPARABLE })

        expectTexts({
            'pace-label': 'Pace at the same effort',
            'pace-missing': 'Not enough data to compare. Needs 20 min and 3 runs in each period.',
        })
        expectMissing(['pace', 'pace-change', 'pace-reason'])
    })

    it('shows empty weeks when every run is older', () => {
        card({ volume: makeVolume([0, 0], [0, 0]), zoneComparison: NOT_COMPARABLE })

        expectTexts({
            volume: '0.0 km',
            'volume-change': 'No recorded runs from 19 Oct to 15 Nov',
            consistency: '0 of 4 weeks',
            'consistency-before': '0 of 4 before',
            'pace-missing': 'No recorded runs in these weeks.',
        })
        expectMissing(['volume-delta', 'pace'])
    })

    it('compares nothing for an athlete who started this week', () => {
        card({
            volume: { ...makeVolume([0, 0], [0, 0]), historyStartsOn: '2026-12-15' },
            zoneComparison: NOT_COMPARABLE,
        })

        expectTexts({
            volume: '0.0 km',
            'volume-change':
                'Your first run here is from 15 Dec 2026, so there are not 8 full weeks to compare yet.',
            consistency: '0 of 4 weeks',
            'pace-missing': 'No recorded runs in these weeks.',
        })
        expectMissing(['volume-delta', 'consistency-before'])
    })

    it('asks for a run when there is none at all', () => {
        card({ hasSessions: false, volume: makeVolume([0, 0], [0, 0]) })

        expectTexts({ empty: 'Upload a run to see your running progress.' })
        expectMissing(['volume', 'consistency', 'pace-label', 'open'])
    })

    it('opens the Run tab from a button tall enough to tap', () => {
        const { onOpenRun } = card()
        const button = screen.getByTestId('run-summary-open')

        expect(button).toHaveTextContent('See your running')
        expect(button).toHaveClass('h-11')
        fireEvent.click(button)
        expect(onOpenRun).toHaveBeenCalledOnce()
    })
})

describe('RunSummaryCardLoading', () => {
    it('keeps the title and the labels while the values load', () => {
        render(<RunSummaryCardLoading />)
        const loading = screen.getByTestId('run-summary-loading')

        expect(loading).toHaveAttribute('aria-busy', 'true')
        for (const label of [
            'Running, last 4 weeks',
            'Volume',
            'Consistency',
            'Pace at the same effort',
        ])
            expect(loading).toHaveTextContent(label)
    })
})
