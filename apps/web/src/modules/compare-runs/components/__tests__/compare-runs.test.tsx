import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing'
import type { ActivityDTO, RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import type { TrackDTO } from '@roxcoach/bff/modules/training/types/progress'
import { fakeTrpc } from '@/lib/__mocks__/trpc'
import { makeLap } from '@/modules/calendar/__fixtures__/fixtures'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__fixtures__/fixtures'
import { stubMatchMedia } from '@/modules/compare-runs/__fixtures__/stub-match-media'
import { CompareRuns } from '@/modules/compare-runs/components/compare-runs'

vi.mock('@/lib/trpc', () => import('@/lib/__mocks__/trpc'))

const THIRD_RUN: ActivityDTO = {
    ...SECOND_RUN,
    id: '5e2a7c14-9d3b-4f6a-b1c8-0d9e8f7a6b55',
    name: 'Sunset run',
    localDate: '2026-10-24',
    distanceM: 8100,
}
const RUNS = [FIRST_RUN, SECOND_RUN, THIRD_RUN]

const TRACK: TrackDTO = {
    stepS: 30,
    points: Array.from({ length: 71 }, (_, index) => [index * 33, index * 100, null, null, 150, 3]),
}

const detailOf = (activity: ActivityDTO) => ({
    activity,
    laps: [makeLap({ lapIndex: 1 }), makeLap({ lapIndex: 2 })],
    strengthSets: [],
    strengthComparisons: [],
    hrSeries: null,
    hrHistogram: null,
    hrZoneBounds: null,
    track: TRACK,
})

const optionOf = ({
    id,
    name,
    localDate,
    distanceM,
    movingTimeS,
    elapsedTimeS,
    avgSpeedMps,
    avgHr,
}: ActivityDTO): RunOptionDTO => ({
    id,
    name,
    localDate,
    distanceM,
    movingTimeS,
    elapsedTimeS,
    avgSpeedMps,
    avgHr,
})

type PageOptions = { deletedIds?: string[]; notLoadedIds?: string[]; rideIds?: string[] }

const renderPage = (
    searchParams: Record<string, string>,
    { deletedIds = [], notLoadedIds = [], rideIds = [] }: PageOptions = {}
) => {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    for (const run of RUNS) {
        if (notLoadedIds.includes(run.id)) continue
        queryClient.setQueryData(
            fakeTrpc.training.getActivity.queryKey({ id: run.id }),
            deletedIds.includes(run.id)
                ? null
                : detailOf(rideIds.includes(run.id) ? { ...run, category: 'ride' } : run)
        )
    }
    queryClient.setQueryData(
        fakeTrpc.training.listRuns.queryKey(),
        RUNS.map((run) => optionOf(run))
    )

    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>()
    const NuqsAdapter = withNuqsTestingAdapter({ searchParams, hasMemory: true, onUrlUpdate })
    render(
        <NuqsAdapter>
            <QueryClientProvider client={queryClient}>
                <CompareRuns />
            </QueryClientProvider>
        </NuqsAdapter>
    )
    return { onUrlUpdate, queryClient }
}

const listedIds = () =>
    screen
        .getAllByTestId(/^run-option-/u)
        .map((row) => row.dataset['testid']?.replace('run-option-', ''))

describe('CompareRuns', () => {
    beforeEach(stubMatchMedia)

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('compares the two runs of the URL', () => {
        renderPage({ first: FIRST_RUN.id, second: SECOND_RUN.id })

        expect(screen.getByTestId('compare-caption')).toHaveTextContent(
            'Differences describe the 13 Dec run against the 12 Nov run, 31 days earlier.'
        )
        expect(screen.getByTestId('compare-tile-pace-difference')).toHaveTextContent(
            '12 s/km faster'
        )
        expect(screen.getByTestId('compare-chart-pace-plot')).toBeInTheDocument()
        expect(screen.getByTestId('compare-chart-hr-plot')).toBeInTheDocument()
        expect(screen.getByTestId('compare-split-2')).toHaveTextContent('Same')
        expect(screen.queryByTestId('compare-choose-drawer')).toBeNull()
    })

    it('chooses the second run from the drawer', async () => {
        const { onUrlUpdate } = renderPage({ first: FIRST_RUN.id })
        expect(screen.queryByTestId('run-list')).toBeNull()
        expect(screen.queryByTestId('compare-tile-pace')).toBeNull()

        const choose = screen.getByTestId('compare-second-choose')
        expect(choose).toHaveTextContent('Choose a run')
        fireEvent.click(choose)

        expect(screen.getByTestId('compare-choose-drawer-title')).toHaveTextContent(
            'Choose the second run'
        )
        expect(screen.getByTestId('run-list-order')).toHaveTextContent(
            'Closest distance to 8.2 km first.'
        )
        expect(listedIds()).toEqual([THIRD_RUN.id, SECOND_RUN.id])

        fireEvent.click(screen.getByTestId(`run-option-${SECOND_RUN.id}`))

        await waitFor(() =>
            expect(screen.getByTestId('compare-tile-pace-difference')).toBeInTheDocument()
        )
        expect(screen.getByTestId('compare-second-choose')).toBe(choose)
        expect(choose).toHaveTextContent('Change')
        expect(screen.getByTestId('compare-choose-drawer')).toHaveAttribute('data-state', 'closed')
        const update = onUrlUpdate.mock.lastCall?.[0]
        expect(update?.searchParams.get('first')).toBe(FIRST_RUN.id)
        expect(update?.searchParams.get('second')).toBe(SECOND_RUN.id)
        expect(update?.options.history).toBe('replace')
    })

    it('chooses the first run when the page has none', async () => {
        const { onUrlUpdate } = renderPage({})

        fireEvent.click(screen.getByTestId('compare-first-choose'))
        expect(screen.getByTestId('run-list-order')).toHaveTextContent('Most recent first.')
        fireEvent.click(screen.getByTestId(`run-option-${THIRD_RUN.id}`))

        await waitFor(() =>
            expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('first')).toBe(THIRD_RUN.id)
        )
    })

    it('treats the same run twice as an empty second slot', () => {
        renderPage({ first: FIRST_RUN.id, second: FIRST_RUN.id })

        expect(screen.getByTestId('compare-first-link')).toBeInTheDocument()
        expect(screen.getByTestId('compare-second')).toHaveTextContent('Choose a run')
    })

    it('changes one run from the drawer and keeps the other', async () => {
        const { onUrlUpdate } = renderPage({ first: FIRST_RUN.id, second: SECOND_RUN.id })
        expect(screen.queryByTestId('compare-choose')).toBeNull()

        fireEvent.click(screen.getByTestId('compare-first-choose'))
        expect(screen.getByTestId('compare-choose-drawer')).toBeInTheDocument()
        expect(screen.getByTestId('run-list-order')).toHaveTextContent(
            'Closest distance to 7.0 km first.'
        )
        expect(listedIds()).not.toContain(SECOND_RUN.id)

        fireEvent.click(screen.getByTestId(`run-option-${THIRD_RUN.id}`))

        await waitFor(() =>
            expect(screen.getByTestId('compare-first-link')).toHaveTextContent('Sunset run')
        )
        expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get('second')).toBe(SECOND_RUN.id)
        expect(screen.getByTestId('compare-choose-drawer')).toHaveAttribute('data-state', 'closed')
    })

    it('drops the chart cursor when a run changes', async () => {
        renderPage({ first: FIRST_RUN.id, second: SECOND_RUN.id })
        fireEvent.keyDown(screen.getByTestId('compare-chart-pace-plot'), { key: 'ArrowLeft' })
        expect(screen.getByTestId('compare-chart-pace-tooltip')).toBeInTheDocument()

        fireEvent.click(screen.getByTestId('compare-first-choose'))
        fireEvent.click(screen.getByTestId(`run-option-${THIRD_RUN.id}`))

        await waitFor(() =>
            expect(screen.getByTestId('compare-first-link')).toHaveTextContent('Sunset run')
        )
        expect(screen.queryByTestId('compare-chart-pace-tooltip')).toBeNull()
    })

    it('never compares an activity that is not a run', () => {
        renderPage({ first: FIRST_RUN.id, second: SECOND_RUN.id }, { rideIds: [SECOND_RUN.id] })

        expect(screen.getByTestId('compare-second')).toHaveTextContent('Choose a run')
        expect(screen.queryByTestId('compare-tile-pace')).toBeNull()
    })

    it('empties the slot of a run deleted while the comparison is open', async () => {
        const { queryClient } = renderPage({ first: FIRST_RUN.id, second: SECOND_RUN.id })
        expect(screen.getByTestId('compare-tile-pace-difference')).toBeInTheDocument()

        act(() => {
            queryClient.setQueryData(
                fakeTrpc.training.getActivity.queryKey({ id: SECOND_RUN.id }),
                null
            )
        })

        await waitFor(() => expect(screen.queryByTestId('compare-tile-pace')).toBeNull())
        fireEvent.click(screen.getByTestId('compare-second-choose'))
        expect(screen.getByTestId('run-list')).toBeInTheDocument()
    })

    it('empties the slot of a run that was deleted before', () => {
        renderPage({ first: FIRST_RUN.id, second: SECOND_RUN.id }, { deletedIds: [SECOND_RUN.id] })

        expect(screen.getByTestId('compare-second')).toHaveTextContent('Choose a run')
        expect(screen.queryByTestId('compare-tile-pace')).toBeNull()
    })

    it('keeps the loaded run on screen while the other loads and drops the rest if it fails', async () => {
        renderPage(
            { first: FIRST_RUN.id, second: SECOND_RUN.id },
            { notLoadedIds: [SECOND_RUN.id] }
        )

        expect(screen.getByTestId('compare-first-link')).toBeInTheDocument()
        expect(screen.getByTestId('compare-second-loading')).toBeInTheDocument()
        expect(screen.getByTestId('compare-tile-pace')).toBeInTheDocument()
        expect(screen.queryByTestId('compare-tile-pace-difference')).toBeNull()

        await waitFor(() => expect(screen.queryByTestId('compare-tile-pace')).toBeNull())
        expect(screen.getByTestId('compare-first-link')).toBeInTheDocument()
        expect(screen.getByTestId('compare-second-choose')).toBeInTheDocument()
        expect(screen.queryByTestId('compare-second-loading')).toBeNull()
    })

    it.each([
        ['/dashboard?view=run&range=12m', '/dashboard?view=run&range=12m'],
        [`/activities/${THIRD_RUN.id}`, `/activities/${THIRD_RUN.id}`],
        ['https://example.com', `/activities/${FIRST_RUN.id}`],
        ['//example.com/dashboard', `/activities/${FIRST_RUN.id}`],
        ['/dashboard.example.com', `/activities/${FIRST_RUN.id}`],
    ])('links Back for a page opened from %s', (from, href) => {
        renderPage({ first: FIRST_RUN.id, from })

        expect(screen.getByTestId('compare-back')).toHaveAttribute('href', href)
    })

    it('keeps the origin when a run changes', async () => {
        renderPage({ first: FIRST_RUN.id, from: '/dashboard?view=run' })

        fireEvent.click(screen.getByTestId('compare-second-choose'))
        fireEvent.click(screen.getByTestId(`run-option-${SECOND_RUN.id}`))

        await waitFor(() => expect(screen.getByTestId('compare-caption')).toBeInTheDocument())
        expect(screen.getByTestId('compare-back')).toHaveAttribute('href', '/dashboard?view=run')
    })

    it('links Back to the first run without an origin', () => {
        renderPage({ first: FIRST_RUN.id })
        expect(screen.getByTestId('compare-back')).toHaveAttribute(
            'href',
            `/activities/${FIRST_RUN.id}`
        )
    })

    it('links Back to the calendar without an origin and a first run', () => {
        renderPage({})

        expect(screen.getByTestId('compare-back')).toHaveAttribute('href', '/calendar')
    })
})
