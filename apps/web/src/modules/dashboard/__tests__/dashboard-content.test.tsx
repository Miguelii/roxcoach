import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import { DashboardContent } from '@/modules/dashboard/dashboard-content'
import { LOADING_DASHBOARD_MODE } from '@/modules/dashboard/constants'
import { modeFromCookie } from '@/modules/dashboard/utils'
import type { TrpcKeyed } from '@/lib/__mocks__/trpc-path'

const mocks = vi.hoisted(() => ({
    getProfileQuery: vi.fn(),
    getCalendarQuery: vi.fn(),
    getWeeklyGoalsQuery: vi.fn(),
    getRunProgressQuery: vi.fn(),
    getStrengthProgressQuery: vi.fn(),
    getTriathlonProgressQuery: vi.fn(),
    getPersonalBestsQuery: vi.fn(),
    mutate: vi.fn(),
    useMutation: vi.fn(),
    queryMeta: new Map<string, unknown>(),
}))

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const { routeTrpc } = await import('@/lib/__mocks__/trpc-path')
    return {
        ...(await importOriginal<typeof import('@tanstack/react-query')>()),
        useQuery: (options: TrpcKeyed & { meta?: unknown }) => {
            mocks.queryMeta.set(JSON.stringify(options.queryKey?.[0]), options.meta)
            return routeTrpc(
                {
                    'athlete.getProfile': mocks.getProfileQuery,
                    'training.getCalendar': mocks.getCalendarQuery,
                    'athlete.getWeeklyGoals': mocks.getWeeklyGoalsQuery,
                    'training.getRunProgress': mocks.getRunProgressQuery,
                    'training.getStrengthProgress': mocks.getStrengthProgressQuery,
                    'training.getTriathlonProgress': mocks.getTriathlonProgressQuery,
                    'training.getPersonalBests': mocks.getPersonalBestsQuery,
                },
                options
            )
        },
        useMutation: (options: TrpcKeyed) =>
            routeTrpc({ 'athlete.setDashboardMode': mocks.useMutation }, options),
        useQueryClient: () => ({
            cancelQueries: vi.fn(),
            getQueryData: vi.fn(),
            setQueryData: vi.fn(),
            invalidateQueries: vi.fn(),
        }),
    }
})

vi.mock('@/components/activity-actions', () => ({
    ActivityActions: () => <div data-testid="activity-actions" />,
}))

const profile = (dashboardMode: 'triathlon' | 'strength') => ({
    data: { timezone: 'UTC', dashboardMode, displayName: 'Miguel Silva' },
    isPending: false,
    refetch: vi.fn(),
})

const renderContent = () => render(<DashboardContent />, { wrapper: withNuqsTestingAdapter() })

const setupQueries = () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
    mocks.getProfileQuery.mockReturnValue(profile('triathlon'))
    mocks.useMutation.mockReturnValue({ mutate: mocks.mutate })
    mocks.mutate.mockReset()
    mocks.getStrengthProgressQuery.mockReturnValue({
        data: undefined,
        isPending: true,
        refetch: vi.fn(),
    })
    mocks.getTriathlonProgressQuery.mockReturnValue({
        data: undefined,
        isPending: true,
        refetch: vi.fn(),
    })
    mocks.getPersonalBestsQuery.mockReturnValue({
        data: undefined,
        isPending: true,
        refetch: vi.fn(),
    })
    mocks.getRunProgressQuery.mockClear().mockReturnValue({
        data: undefined,
        isPending: true,
        refetch: vi.fn(),
    })
    mocks.getWeeklyGoalsQuery.mockReturnValue({
        data: undefined,
        isPending: true,
        refetch: vi.fn(),
    })
    mocks.getCalendarQuery.mockReturnValue({
        data: [],
        isPending: false,
        isError: false,
        refetch: vi.fn(),
    })
}

describe('DashboardContent', () => {
    beforeEach(setupQueries)

    afterEach(() => {
        vi.useRealTimers()
    })

    it('greets the athlete by first name for the time of day in their timezone', () => {
        renderContent()

        expect(screen.getByTestId('dashboard-title')).toHaveTextContent('Good morning, Miguel')
    })

    it('keeps the progress summary and shared actions without calendar content', () => {
        renderContent()

        expect(screen.getByTestId('dashboard-overview')).toHaveClass('space-y-4')
        expect(screen.getByTestId('week-strip')).toBeInTheDocument()
        expect(screen.getByTestId('weekly-goals-loading')).toBeInTheDocument()
        expect(screen.getByTestId('activity-actions')).toBeInTheDocument()
        expect(screen.queryByTestId('calendar')).toBeNull()
        expect(screen.queryByTestId('next-race')).toBeNull()
    })

    it.each([
        ['strength', ['grid-cols-2']],
        ['triathlon', ['grid-cols-2', 'lg:grid-cols-4']],
    ] as const)('keeps the %s weekly metrics grid full', (mode, classes) => {
        mocks.getProfileQuery.mockReturnValue(profile(mode))
        renderContent()

        expect(screen.getByTestId('week-strip-grid')).toHaveClass(...classes)
    })

    it.each([
        ['strength', 'strength-progress-loading'],
        ['triathlon', 'triathlon-progress-loading'],
    ] as const)('uses the responsive block layout for %s progress', (mode, testId) => {
        mocks.getProfileQuery.mockReturnValue(profile(mode))
        renderContent()

        expect(screen.getByTestId(testId)).toHaveClass('grid-cols-1', 'lg:grid-cols-2')
    })

    it('gives every chart its own range control, all following the one range', async () => {
        render(<DashboardContent />, {
            wrapper: withNuqsTestingAdapter({ hasMemory: true, searchParams: '?view=run' }),
        })

        expect(screen.getByTestId('progress-hero-range-12m')).toHaveAttribute(
            'aria-selected',
            'true'
        )
        fireEvent.click(screen.getByTestId('pace-chart-range-3m'))

        await waitFor(() =>
            expect(screen.getByTestId('progress-hero-range-3m')).toHaveAttribute(
                'aria-selected',
                'true'
            )
        )
        expect(screen.getByTestId('zone-chart-range-3m')).toHaveAttribute('aria-selected', 'true')
    })

    it('draws the page with loading cards while the profile loads and only the header when it fails', () => {
        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        const { unmount } = renderContent()
        expect(screen.getByTestId('dashboard-content')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('dashboard-title-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('dashboard-title')).toBeNull()
        expect(screen.getByTestId('triathlon-tab-overview')).toHaveAttribute(
            'aria-selected',
            'true'
        )
        expect(screen.getByTestId('activity-actions')).toBeInTheDocument()
        expect(screen.getByTestId('week-strip')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('week-tile-time-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('week-tile-time-value')).toBeNull()
        expect(screen.getByTestId('triathlon-progress-loading')).toBeInTheDocument()
        unmount()

        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: false,
            refetch: vi.fn(),
        })
        renderContent()
        expect(screen.getByTestId('dashboard-title')).toHaveTextContent('Hello')
        expect(screen.queryByTestId('dashboard-profile-error')).toBeNull()
        expect(screen.queryByTestId('week-strip')).toBeNull()
        expect(screen.queryByTestId('triathlon-progress-loading')).toBeNull()
        expect(mocks.queryMeta.get(JSON.stringify(['athlete', 'getProfile']))).toEqual({
            errorMessage: 'Could not load your profile.',
        })
    })

    it('draws only the header while neither the profile nor the mode is known', () => {
        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        render(<DashboardContent loadingMode={null} />, { wrapper: withNuqsTestingAdapter() })

        expect(screen.getByTestId('dashboard-title-loading')).toBeInTheDocument()
        expect(screen.getByTestId('activity-actions')).toBeInTheDocument()
        expect(screen.queryByTestId('week-strip')).toBeNull()
        expect(screen.queryByTestId('triathlon-progress-loading')).toBeNull()
        expect(screen.queryByTestId('strength-progress-loading')).toBeNull()
    })

    it('draws the strength loading layout when the remembered mode is strength', () => {
        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        render(<DashboardContent loadingMode="strength" />, { wrapper: withNuqsTestingAdapter() })

        expect(screen.getByTestId('strength-progress-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('triathlon-progress-loading')).toBeNull()
        expect(screen.queryByTestId('week-tile-run')).toBeNull()
    })

    it.each(['triathlon', 'run', 'ironman'])(
        'draws the triathlon loading layout for the %s cookie, old modes falling back to it',
        (cookie) => {
            mocks.getProfileQuery.mockReturnValue({
                data: undefined,
                isPending: true,
                refetch: vi.fn(),
            })
            render(
                <DashboardContent loadingMode={modeFromCookie(cookie) ?? LOADING_DASHBOARD_MODE} />,
                { wrapper: withNuqsTestingAdapter() }
            )

            expect(screen.getByTestId('triathlon-tab-overview')).toHaveAttribute(
                'aria-selected',
                'true'
            )
            expect(screen.getByTestId('triathlon-progress-loading')).toBeInTheDocument()
            expect(screen.getByTestId('week-tile-ride')).toBeInTheDocument()
        }
    )

    it('shows the triathlon view in triathlon mode, with the training error copy', () => {
        mocks.getProfileQuery.mockReturnValue(profile('triathlon'))
        mocks.getTriathlonProgressQuery.mockReturnValue({
            data: { buckets: [], nextRace: null },
            isPending: false,
            refetch: vi.fn(),
        })
        renderContent()

        expect(screen.getByTestId('triathlon-tab-overview')).toBeInTheDocument()
        expect(screen.getByTestId('week-strip')).toBeInTheDocument()
        expect(screen.getByTestId('triathlon-progress')).toBeInTheDocument()
        expect(screen.queryByTestId('run-progress-loading')).toBeNull()
        expect(mocks.queryMeta.get(JSON.stringify(['training', 'getTriathlonProgress']))).toEqual({
            errorMessage: 'Could not load your training progress.',
        })
        expect(screen.getByTestId('run-summary-loading')).toBeInTheDocument()
        expect(mocks.queryMeta.get(JSON.stringify(['training', 'getRunProgress']))).toEqual({
            errorMessage: 'Could not load your running progress.',
        })
    })

    it('renders from the server profile while the client query has no data yet', () => {
        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        mocks.getStrengthProgressQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        const initialProfile = {
            displayName: 'Athlete',
            timezone: 'UTC',
            maxHr: null,
            restingHr: null,
            hyroxDivision: null,
            notes: null,
            dashboardMode: 'strength' as const,
        }
        render(<DashboardContent initialProfile={initialProfile} />, {
            wrapper: withNuqsTestingAdapter(),
        })

        expect(screen.getByTestId('dashboard-content')).toHaveAttribute('aria-busy', 'false')
        expect(screen.getByTestId('strength-progress-loading')).toBeInTheDocument()
        expect(screen.getByTestId('volume-chart')).toHaveTextContent('Training volume')
        expect(screen.getByTestId('volume-chart-takeaway-loading')).toBeInTheDocument()
    })
})

describe('DashboardContent tabs', () => {
    beforeEach(setupQueries)

    afterEach(() => {
        vi.useRealTimers()
    })

    it('draws the loading layout of the tab the server read from the URL', () => {
        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        render(<DashboardContent loadingMode="triathlon" loadingView="run" />, {
            wrapper: withNuqsTestingAdapter(),
        })

        expect(screen.getByTestId('triathlon-tab-run')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('run-progress-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('week-strip')).toBeNull()
    })

    it('draws no tabs for strength, whatever the view', () => {
        mocks.getProfileQuery.mockReturnValue({
            data: undefined,
            isPending: true,
            refetch: vi.fn(),
        })
        const { unmount } = render(<DashboardContent loadingMode="strength" loadingView="run" />, {
            wrapper: withNuqsTestingAdapter(),
        })
        expect(screen.getByTestId('strength-progress-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('triathlon-tab-run')).toBeNull()
        unmount()

        mocks.getProfileQuery.mockReturnValue(profile('strength'))
        render(<DashboardContent />, {
            wrapper: withNuqsTestingAdapter({ searchParams: '?view=run' }),
        })
        expect(screen.getByTestId('week-strip')).toBeInTheDocument()
        expect(screen.getByTestId('strength-progress-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('triathlon-tab-run')).toBeNull()
        expect(mocks.getRunProgressQuery).not.toHaveBeenCalled()
    })
})
