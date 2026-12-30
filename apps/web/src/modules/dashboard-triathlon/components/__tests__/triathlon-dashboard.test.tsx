/* oxlint-disable max-lines -- one suite per module, one case per behavior */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing'
import { zoneBoundsBpm } from '@roxcoach/bff/core/constants/hr-zones.constants'
import {
    DEFAULT_WEEKLY_GOALS,
    type WeeklyGoals,
} from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type {
    PersonalBestsDTO,
    NextRaceDTO,
    RunProgressDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { makeItem } from '@/modules/calendar/__fixtures__/fixtures'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'
import { makeRideProgress } from '@/modules/dashboard-progress/__fixtures__/fixtures'
import { stubMatchMedia } from '@/modules/compare-runs/__fixtures__/stub-match-media'
import {
    TriathlonDashboard,
    TriathlonDashboardLoading,
} from '@/modules/dashboard-triathlon/components/triathlon-dashboard'

const mocks = vi.hoisted(() => ({
    getCalendarQuery: vi.fn(),
    getWeeklyGoalsQuery: vi.fn(),
    getRunProgressQuery: vi.fn(),
    getRideProgressQuery: vi.fn(),
    getNextRaceQuery: vi.fn(),
    getPersonalBestsQuery: vi.fn(),
    personalBestsOptions: new Array<TrpcKeyed & { meta?: { errorMessage?: string } }>(),
}))

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed) =>
            routeTrpc(
                {
                    'training.getCalendar': mocks.getCalendarQuery,
                    'athlete.getWeeklyGoals': mocks.getWeeklyGoalsQuery,
                    'training.getRunProgress': mocks.getRunProgressQuery,
                    'training.getRideProgress': mocks.getRideProgressQuery,
                    'training.getNextRace': mocks.getNextRaceQuery,
                    'training.getPersonalBests': () => {
                        mocks.personalBestsOptions.push(options)
                        return mocks.getPersonalBestsQuery()
                    },
                },
                options
            ),
    }
})

const TODAY = '2026-12-01'

const NEXT_RACE: NextRaceDTO = {
    raceId: 'race-1',
    name: 'IRONMAN 70.3 Portugal',
    raceType: 'ironman',
    raceDate: '2027-03-21',
    daysLeft: 110,
    targetTimeS: 21600,
    priority: 'A',
    racePaceSPerKm: null,
}

const GOALS: WeeklyGoals = {
    ...DEFAULT_WEEKLY_GOALS,
    weeklyRunDistanceM: 40000,
    weeklyRideDistanceM: 120000,
}

const RUN_PROGRESS: RunProgressDTO = {
    range: '12m',
    granularity: 'week',
    hasSessions: true,
    buckets: [
        {
            start: '2026-11-23',
            paceSecPerKm: 330,
            distanceKm: 20,
            movingTimeS: 6600,
            sessions: 2,
            avgHrBpm: 150,
            zones: [
                { zone: 1, paceSecPerKm: null, minutes: 0 },
                { zone: 2, paceSecPerKm: 360, minutes: 20 },
                { zone: 3, paceSecPerKm: null, minutes: 0 },
                { zone: 4, paceSecPerKm: null, minutes: 0 },
                { zone: 5, paceSecPerKm: null, minutes: 0 },
            ],
            fourWeekAverage: null,
        },
        {
            start: '2026-11-30',
            paceSecPerKm: 320,
            distanceKm: 10,
            movingTimeS: 3200,
            sessions: 1,
            avgHrBpm: 148,
            zones: [
                { zone: 1, paceSecPerKm: null, minutes: 0 },
                { zone: 2, paceSecPerKm: 350, minutes: 20 },
                { zone: 3, paceSecPerKm: null, minutes: 0 },
                { zone: 4, paceSecPerKm: null, minutes: 0 },
                { zone: 5, paceSecPerKm: null, minutes: 0 },
            ],
            fourWeekAverage: null,
        },
    ],
    zoneBounds: zoneBoundsBpm({ maxHr: 190, restingHr: 50 }),
    hasZoneData: true,
    intensity: {
        recent: { 1: 24, 2: 60, 3: 9, 4: 5, 5: 2 },
        previous: null,
        weeks: [
            {
                start: '2026-11-23',
                from: '2026-11-02',
                to: '2026-11-29',
                shares: { 1: 24, 2: 60, 3: 9, 4: 5, 5: 2 },
            },
        ],
    },
    zoneComparison: null,
    runTypePaces: [
        {
            runType: 'chill',
            paceSecPerKm: 326,
            runs: 3,
            recent: { paceSecPerKm: 326, runs: 2 },
            previous: { paceSecPerKm: null, runs: 0 },
            isComparable: false,
            points: [
                { start: '2026-11-23', paceSecPerKm: 330, runs: 2 },
                { start: '2026-11-30', paceSecPerKm: 320, runs: 1 },
            ],
        },
    ],
    volume: {
        recent: {
            from: '2026-11-02',
            to: '2026-11-29',
            distanceKm: 60,
            movingTimeS: 18_000,
            sessions: 9,
            activeWeeks: 3,
            avgHrBpm: null,
            runsWithHeartRate: 6,
        },
        previous: {
            from: '2026-10-05',
            to: '2026-11-01',
            distanceKm: 48,
            movingTimeS: 14_400,
            sessions: 8,
            activeWeeks: 4,
            avgHrBpm: null,
            runsWithHeartRate: 8,
        },
        historyStartsOn: null,
    },
    goal: null,
    kpis: {
        avgPaceSecPerKm: 326,
        distanceKm: 30,
        runs: 3,
        recentPaceSecPerKm: 320,
    },
}

const PERSONAL_BESTS: PersonalBestsDTO = {
    from: '2025-12-01',
    to: '2026-12-01',
    distances: [
        {
            distance: '5k',
            best: { timeS: 1338, date: '2026-11-30', kind: 'segment', activityId: 'run-1' },
            goal: null,
            points: [
                {
                    timeS: 1338,
                    date: '2026-11-30',
                    kind: 'segment',
                    activityId: 'run-1',
                    isNewBest: true,
                },
            ],
        },
        { distance: '10k', best: null, goal: null, points: [] },
        { distance: 'half', best: null, goal: null, points: [] },
        { distance: 'marathon', best: null, goal: null, points: [] },
    ],
}

const RIDE_BESTS: PersonalBestsDTO = {
    from: '2025-12-01',
    to: '2026-12-01',
    distances: [
        {
            distance: '20k',
            best: { timeS: 2400, date: '2026-11-30', kind: 'segment', activityId: 'ride-1' },
            goal: null,
            points: [],
        },
        { distance: '40k', best: null, goal: null, points: [] },
        { distance: '60k', best: null, goal: null, points: [] },
        { distance: '90k', best: null, goal: null, points: [] },
    ],
}

const FAILED = { data: undefined, isPending: false, isError: true }

const ITEMS = [
    makeItem({
        id: 'run-1',
        category: 'run',
        startedAt: '2026-11-30T07:00:00+00:00',
        localDate: '2026-11-30',
        distanceM: 10000,
        movingTimeS: 3000,
        avgSpeedMps: 3.33,
    }),
    makeItem({
        id: 'ride-1',
        category: 'ride',
        startedAt: '2026-12-01T07:00:00+00:00',
        localDate: '2026-12-01',
        distanceM: 40000,
        movingTimeS: 5000,
        avgSpeedMps: 8,
    }),
]

const loaded = <Data,>(data: Data) => ({ data, isPending: false, isError: false, refetch: vi.fn() })

const setup = (searchParams = '') => {
    const updates: UrlUpdateEvent[] = []
    const { unmount } = render(<TriathlonDashboard range="12m" today={TODAY} />, {
        wrapper: withNuqsTestingAdapter({
            searchParams,
            hasMemory: true,
            onUrlUpdate: (event) => updates.push(event),
        }),
    })
    return { updates, unmount }
}

const renderLoading = (view: 'overview' | 'run' | 'bike') =>
    render(<TriathlonDashboardLoading view={view} />, { wrapper: withNuqsTestingAdapter() })

beforeEach(() => {
    stubMatchMedia()
    mocks.getCalendarQuery.mockReset().mockReturnValue(loaded(ITEMS))
    mocks.getWeeklyGoalsQuery.mockReset().mockReturnValue(loaded(GOALS))
    mocks.getRunProgressQuery.mockReset().mockReturnValue(loaded(RUN_PROGRESS))
    mocks.getRideProgressQuery.mockReset().mockReturnValue(loaded(makeRideProgress()))
    mocks.getNextRaceQuery.mockReset().mockReturnValue(loaded(NEXT_RACE))
    mocks.getPersonalBestsQuery.mockReset().mockReturnValue(loaded(PERSONAL_BESTS))
    mocks.personalBestsOptions.length = 0
})

afterEach(() => {
    vi.unstubAllGlobals()
})

const expectInOrder = (testIds: string[]) => {
    const elements = testIds.map((id) => screen.getByTestId(id))
    for (let index = 1; index < elements.length; index += 1) {
        const before = elements[index - 1]
        const after = elements[index]
        expect(
            before !== undefined &&
                after !== undefined &&
                Boolean(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING)
        ).toBe(true)
    }
}

describe('TriathlonDashboard', () => {
    it('offers the Overview, Run and Bike tabs, tall enough to tap, opening on Overview', () => {
        setup()

        for (const [view, label] of [
            ['overview', 'Overview'],
            ['run', 'Run'],
            ['bike', 'Bike'],
        ] as const) {
            expect(screen.getByTestId(`triathlon-tab-${view}`)).toHaveTextContent(label)
            expect(screen.getByTestId(`triathlon-tab-${view}`)).toHaveClass('h-11')
        }
        expect(screen.getByTestId('triathlon-tab-overview')).toHaveAttribute(
            'aria-selected',
            'true'
        )
        expect(screen.getByTestId('triathlon-overview')).toBeInTheDocument()
    })

    it('opens the tab named in the URL', () => {
        setup('?view=run')

        expect(screen.getByTestId('triathlon-tab-run')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('triathlon-run')).toBeInTheDocument()
        expect(screen.queryByTestId('triathlon-overview')).toBeNull()
    })

    it('reads an unknown view as Overview', () => {
        setup('?view=swim')

        expect(screen.getByTestId('triathlon-tab-overview')).toHaveAttribute(
            'aria-selected',
            'true'
        )
        expect(screen.getByTestId('triathlon-overview')).toBeInTheDocument()
    })

    it('writes the picked tab to the URL and keeps the range', async () => {
        const { updates } = setup('?range=3m')

        fireEvent.click(screen.getByTestId('triathlon-tab-bike'))

        await waitFor(() => expect(screen.getByTestId('triathlon-bike')).toBeInTheDocument())
        expect(updates.at(-1)?.searchParams.get('view')).toBe('bike')
        expect(updates.at(-1)?.searchParams.get('range')).toBe('3m')
        expect(updates.at(-1)?.options.history).toBe('replace')
    })

    it('shows the next event, the week, the goals, the running summary and the recent activities in Overview', () => {
        setup()

        expectInOrder([
            'race-banner',
            'week-strip',
            'weekly-goals-card',
            'run-summary',
            'heart-rate-zones',
            'recent-activities',
        ])
        expect(screen.getByTestId('race-banner-name')).toHaveTextContent('IRONMAN 70.3 Portugal')
        expect(screen.queryByTestId('progress-hero')).toBeNull()
        expect(screen.getByTestId('recent-activity-run-1')).toBeInTheDocument()
    })

    it('keeps the heart rate zone reference in Overview when the selected range has no runs', () => {
        mocks.getRunProgressQuery.mockReturnValue(
            loaded({
                ...RUN_PROGRESS,
                hasSessions: false,
                kpis: { ...RUN_PROGRESS.kpis, runs: 0 },
            })
        )
        setup()

        expect(screen.getByTestId('run-summary-empty')).toBeInTheDocument()
        expect(screen.getByTestId('heart-rate-zone-2')).toHaveTextContent('134-147 bpm')
        expect(screen.getByTestId('recent-activity-ride-1')).toBeInTheDocument()
    })

    it('puts the goals and the running summary side by side on a wide screen', () => {
        setup()
        const pair = screen.getByTestId('overview-pair')

        expect(pair).toContainElement(screen.getByTestId('weekly-goals-card'))
        expect(pair).toContainElement(screen.getByTestId('run-summary'))
        expect(pair).toHaveClass('flex-col', 'lg:flex-row')
        expect(pair).not.toContainElement(screen.getByTestId('recent-activities'))
    })

    it('keeps the rest of the Overview when the next event fails', () => {
        mocks.getNextRaceQuery.mockReturnValue(FAILED)
        setup()

        expect(screen.queryByTestId('race-banner')).toBeNull()
        expectInOrder(['week-strip', 'weekly-goals-card', 'run-summary', 'recent-activities'])
    })

    it('shows no event without one', () => {
        mocks.getNextRaceQuery.mockReturnValue(loaded(null))
        setup()

        expect(screen.queryByTestId('race-banner')).toBeNull()
        expect(screen.getByTestId('week-strip')).toBeInTheDocument()
    })

    it('holds the place of the recent activities while the calendar loads', () => {
        mocks.getCalendarQuery.mockReturnValue({ data: undefined, isPending: true, isError: false })
        setup()

        expect(screen.getByTestId('recent-activities-loading')).toHaveTextContent(
            'Recent activities'
        )
        expect(screen.queryByTestId('recent-activities')).toBeNull()
    })

    it('loads only the Overview queries in Overview', () => {
        setup()

        expect(mocks.getNextRaceQuery).toHaveBeenCalled()
        expect(mocks.getWeeklyGoalsQuery).toHaveBeenCalled()
        expect(mocks.getCalendarQuery).toHaveBeenCalled()
        expect(mocks.getRunProgressQuery).toHaveBeenCalled()
        expect(mocks.getRideProgressQuery).not.toHaveBeenCalled()
        expect(mocks.getPersonalBestsQuery).not.toHaveBeenCalled()
    })

    it('opens the Run tab from the summary, at its top and with the focus inside', async () => {
        const { updates } = setup('?range=3m')

        fireEvent.click(screen.getByTestId('run-summary-open'))

        await waitFor(() => expect(screen.getByTestId('triathlon-run')).toBeInTheDocument())
        expect(updates.at(-1)?.searchParams.get('view')).toBe('run')
        expect(updates.at(-1)?.searchParams.get('range')).toBe('3m')
        expect(updates.at(-1)?.options.scroll).toBe(true)
        expect(screen.getByTestId('triathlon-content')).toHaveFocus()
    })

    it('keeps the rest of the Overview when the running progress fails', () => {
        mocks.getRunProgressQuery.mockReturnValue({
            data: undefined,
            isPending: false,
            isError: true,
        })
        setup()

        expect(screen.queryByTestId('run-summary')).toBeNull()
        expect(screen.queryByTestId('run-summary-loading')).toBeNull()
        expect(screen.queryByTestId('heart-rate-zones')).toBeNull()
        expect(screen.queryByTestId('heart-rate-zones-loading')).toBeNull()
        expect(screen.getByTestId('week-strip')).toBeInTheDocument()
        expect(screen.getByTestId('weekly-goals-card')).toBeInTheDocument()
        expect(screen.getByTestId('recent-activities')).toBeInTheDocument()
    })

    it('shows the running cards in the Run tab without the banner, the week strip or the goals', () => {
        setup('?view=run')

        expect(screen.queryByTestId('race-banner')).toBeNull()
        expect(screen.queryByTestId('week-strip')).toBeNull()
        expect(screen.queryByTestId('weekly-goals-card')).toBeNull()
        expectInOrder([
            'personal-bests',
            'progress-hero',
            'training-intensity',
            'zone-chart',
            'pace-chart',
            'recent-runs',
        ])
    })

    it('shows the personal bests first in the Run tab, also without a run in the range', () => {
        mocks.getRunProgressQuery.mockReturnValue(
            loaded({ ...RUN_PROGRESS, kpis: { ...RUN_PROGRESS.kpis, runs: 0 } })
        )
        setup('?view=run')

        expectInOrder(['personal-bests', 'run-progress-empty'])
        expect(screen.getByTestId('personal-best-tile-5k-time')).toHaveTextContent('22:18')
        expect(screen.queryByTestId('heart-rate-zones')).toBeNull()
    })

    it('loads the personal bests of the range with their own error message', () => {
        setup('?view=run&range=3m')

        expect(mocks.personalBestsOptions.at(-1)?.meta?.errorMessage).toBe(
            'Could not load your personal bests.'
        )
    })

    it('never asks for the goals, the next event or the rides in the Run tab', () => {
        setup('?view=run')

        expect(mocks.getRunProgressQuery).toHaveBeenCalled()
        expect(mocks.getPersonalBestsQuery).toHaveBeenCalled()
        expect(mocks.getCalendarQuery).toHaveBeenCalled()
        expect(mocks.getWeeklyGoalsQuery).not.toHaveBeenCalled()
        expect(mocks.getNextRaceQuery).not.toHaveBeenCalled()
        expect(mocks.getRideProgressQuery).not.toHaveBeenCalled()
        expect(mocks.personalBestsOptions.at(-1)?.queryKey?.[1]).toMatchObject({
            input: { range: '12m', sport: 'run' },
        })
    })
})

describe('TriathlonDashboard Bike tab', () => {
    beforeEach(() => {
        mocks.getPersonalBestsQuery.mockReturnValue(loaded(RIDE_BESTS))
    })

    it('shows the cards of the Run tab for the rides, without the zones', () => {
        setup('?view=bike')

        expectInOrder([
            'personal-bests',
            'progress-hero',
            'speed-chart',
            'recent-rides',
            'heart-rate-chart',
        ])
        expect(screen.getByTestId('personal-best-tile-90k')).toBeInTheDocument()
        expect(screen.getByTestId('hero-stat-speed')).toHaveTextContent('21.4 km/h')
        expect(screen.getByTestId('recent-ride-ride-1')).toBeInTheDocument()
        expect(screen.queryByTestId('recent-ride-run-1')).toBeNull()
        expect(screen.queryByTestId('zone-chart')).toBeNull()
        expect(screen.queryByTestId('race-banner')).toBeNull()
        expect(screen.queryByTestId('week-strip')).toBeNull()
    })

    it('asks only for the rides', () => {
        setup('?view=bike')

        expect(mocks.getRideProgressQuery).toHaveBeenCalled()
        expect(mocks.getCalendarQuery).toHaveBeenCalled()
        expect(mocks.personalBestsOptions.at(-1)?.queryKey?.[1]).toMatchObject({
            input: { range: '12m', sport: 'ride' },
        })
        expect(mocks.getRunProgressQuery).not.toHaveBeenCalled()
        expect(mocks.getNextRaceQuery).not.toHaveBeenCalled()
        expect(mocks.getWeeklyGoalsQuery).not.toHaveBeenCalled()
    })

    it('keeps the records when the progress fails, and the reverse', () => {
        mocks.getRideProgressQuery.mockReturnValue(FAILED)
        const { unmount } = setup('?view=bike')
        expect(screen.getByTestId('personal-bests')).toBeInTheDocument()
        expect(screen.queryByTestId('progress-hero')).toBeNull()
        expect(screen.queryByTestId('ride-progress-loading')).toBeNull()
        unmount()

        mocks.getRideProgressQuery.mockReturnValue(loaded(makeRideProgress()))
        mocks.getPersonalBestsQuery.mockReturnValue(FAILED)
        setup('?view=bike')
        expect(screen.queryByTestId('personal-bests')).toBeNull()
        expect(screen.getByTestId('progress-hero')).toBeInTheDocument()
    })

    it('holds the place of the cards while the rides load', () => {
        mocks.getRideProgressQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            isError: false,
        })
        setup('?view=bike')

        expectInOrder(['personal-bests', 'ride-progress-loading'])
    })
})

describe('Triathlon range control', () => {
    it.each(['run', 'bike'])('shows one in the %s tab, above the cards', (view) => {
        const { unmount } = setup(`?view=${view}`)

        expectInOrder([`triathlon-tab-${view}`, 'triathlon-range', 'personal-bests'])
        for (const id of ['personal-bests', 'progress-hero', 'pace-chart', 'speed-chart'])
            expect(screen.queryByTestId(`${id}-range`)).toBeNull()
        unmount()
    })

    it('stays when the range has no activity, so another can be picked', () => {
        mocks.getRunProgressQuery.mockReturnValue(
            loaded({ ...RUN_PROGRESS, kpis: { ...RUN_PROGRESS.kpis, runs: 0 } })
        )
        setup('?view=run')

        expectInOrder(['triathlon-range', 'run-progress-empty'])
    })

    it('is absent from the Overview, where no card follows the range', () => {
        setup()

        expect(screen.queryByTestId('triathlon-range')).toBeNull()
    })

    it('keeps its place while the tab loads', () => {
        const { unmount } = renderLoading('run')
        expect(screen.getByTestId('triathlon-range')).toBeInTheDocument()
        unmount()

        renderLoading('overview')
        expect(screen.queryByTestId('triathlon-range')).toBeNull()
    })
})

describe('TriathlonDashboardLoading', () => {
    it('draws the tabs and the Overview layout', () => {
        renderLoading('overview')

        expect(screen.getByTestId('triathlon-tab-overview')).toHaveAttribute(
            'aria-selected',
            'true'
        )
        expect(screen.getByTestId('week-strip')).toHaveAttribute('aria-busy', 'true')
        expectInOrder(['weekly-goals-loading', 'run-summary-loading'])
        expect(screen.getByTestId('triathlon-overview-loading')).toHaveAttribute(
            'aria-busy',
            'true'
        )
        expectInOrder(['overview-pair', 'heart-rate-zones-loading', 'recent-activities-loading'])
        expect(screen.queryByTestId('progress-hero-loading')).toBeNull()
    })

    it('draws the Run layout', () => {
        renderLoading('run')

        expect(screen.getByTestId('triathlon-tab-run')).toHaveAttribute('aria-selected', 'true')
        expectInOrder(['personal-bests', 'run-progress-loading'])
        expect(screen.getByTestId('personal-bests')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('progress-hero-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('week-strip')).toBeNull()
    })

    it('draws the Bike layout', () => {
        renderLoading('bike')

        expect(screen.getByTestId('triathlon-tab-bike')).toHaveAttribute('aria-selected', 'true')
        expectInOrder(['personal-bests', 'ride-progress-loading'])
        expect(screen.getByTestId('personal-bests')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('hero-metric-sessions')).toHaveTextContent('Rides')
        expect(screen.getByTestId('speed-chart')).toHaveAttribute('aria-busy', 'true')
        expect(screen.queryByTestId('zone-chart')).toBeNull()
        expect(screen.queryByTestId('week-strip')).toBeNull()
    })
})
