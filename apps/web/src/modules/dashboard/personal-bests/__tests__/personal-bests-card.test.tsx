import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import type { PersonalBestsDTO } from '@roxcoach/bff/modules/training/types/progress'
import {
    PersonalBestsCard,
    PersonalBestsCardLoading,
} from '@/modules/dashboard/personal-bests/personal-bests-card'

const DATA: PersonalBestsDTO = {
    from: '2025-12-01',
    to: '2026-12-01',
    distances: [
        {
            distance: '5k',
            best: { timeS: 1338, date: '2026-10-18', kind: 'race', activityId: 'run-race' },
            goal: {
                raceId: 'race-5k',
                name: 'Lisbon 5K',
                raceDate: '2027-03-01',
                targetTimeS: 1290,
                gapS: 48,
            },
            previousBestS: 1422,
            points: [
                {
                    timeS: 1450,
                    date: '2026-09-20',
                    kind: 'segment',
                    activityId: 'run-a',
                    isNewBest: false,
                },
                {
                    timeS: 1338,
                    date: '2026-10-18',
                    kind: 'race',
                    activityId: 'run-race',
                    isNewBest: true,
                },
            ],
        },
        {
            distance: '10k',
            best: { timeS: 2825, date: '2026-11-22', kind: 'segment', activityId: 'run-10k' },
            goal: {
                raceId: 'race-10k',
                name: 'Porto 10K',
                raceDate: '2027-06-01',
                targetTimeS: 2700,
                gapS: 125,
            },
            previousBestS: null,
            points: [
                {
                    timeS: 2825,
                    date: '2026-11-22',
                    kind: 'segment',
                    activityId: 'run-10k',
                    isNewBest: true,
                },
            ],
        },
        {
            distance: 'half',
            best: { timeS: 6400, date: '2025-04-12', kind: 'race', activityId: null },
            goal: null,
            previousBestS: 6400,
            points: [],
        },
        { distance: 'marathon', best: null, goal: null, previousBestS: null, points: [] },
    ],
}

const renderCard = () =>
    render(<PersonalBestsCard data={DATA} range="12m" />, { wrapper: withNuqsTestingAdapter() })

const pick = (distance: string) =>
    fireEvent.click(screen.getByTestId(`personal-best-tile-${distance}`))

describe('PersonalBestsCard', () => {
    it('shows every distance as a tile with its time, source and gap', () => {
        renderCard()

        const expected = [
            ['5k', '5K', '22:18', 'Race, 18 Oct 2026', '48 s to go'],
            ['10k', '10K', '47:05', 'In a run, 22 Nov 2026', '2:05 to go'],
            ['half', 'Half marathon', '1:46:40', 'Race, 12 Apr 2025', 'No goal set'],
            ['marathon', 'Marathon', '-', 'No full marathon yet', 'No goal set'],
        ] as const
        for (const [id, label, time, source, gap] of expected) {
            expect(screen.getByTestId(`personal-best-tile-${id}-label`)).toHaveTextContent(label)
            expect(screen.getByTestId(`personal-best-tile-${id}-time`)).toHaveTextContent(
                new RegExp(`^${time}$`, 'u')
            )
            expect(screen.getByTestId(`personal-best-tile-${id}-source`)).toHaveTextContent(source)
            expect(screen.getByTestId(`personal-best-tile-${id}-gap`)).toHaveTextContent(gap)
        }
    })

    it('opens on the distance of the earliest goal and says how the record moved', () => {
        renderCard()

        expect(screen.getByTestId('personal-best-tile-5k')).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByTestId('personal-best-tile-10k')).toHaveAttribute(
            'aria-pressed',
            'false'
        )
        expect(screen.getByTestId('personal-bests-takeaway')).toHaveTextContent(
            '1:24 faster over 5K in the last 12 months.'
        )
    })

    it('uses buttons tall enough to tap as the distance picker', () => {
        renderCard()

        const tile = screen.getByTestId('personal-best-tile-half')
        expect(tile.tagName).toBe('BUTTON')
        expect(tile).toHaveClass('min-h-11')
    })

    it('switches the chart and the sentence to the picked distance', () => {
        renderCard()
        const before = screen.getByTestId('personal-bests-figure').getAttribute('aria-label')

        pick('10k')

        expect(screen.getByTestId('personal-best-tile-10k')).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByTestId('personal-best-tile-5k')).toHaveAttribute('aria-pressed', 'false')
        expect(screen.getByTestId('personal-bests-figure').getAttribute('aria-label')).not.toBe(
            before
        )
        expect(screen.getByTestId('personal-bests-figure')).toHaveAttribute(
            'aria-label',
            expect.stringContaining('10K')
        )
        expect(screen.getByTestId('personal-bests-takeaway')).toHaveTextContent(
            'Your first 10K result in this period.'
        )
    })

    it('links a best to its run, and an unlinked race to the races page', () => {
        renderCard()

        expect(screen.getByTestId('personal-best-detail')).toHaveTextContent(
            'Best: Race, 18 Oct 2026.'
        )
        expect(screen.getByTestId('personal-best-source')).toHaveAttribute(
            'href',
            '/activities/run-race'
        )

        pick('half')
        expect(screen.getByTestId('personal-best-source')).toHaveAttribute('href', '/races')
    })

    it('keeps the source link at least 44 px tall on every screen', () => {
        renderCard()

        const source = screen.getByTestId('personal-best-source')
        expect(source).toHaveClass('min-h-11')
        expect(source).not.toHaveClass('sm:min-h-0')
    })

    it('says nothing about the range while showing the previous range data', () => {
        render(<PersonalBestsCard data={DATA} range="3m" isPreviousRange />, {
            wrapper: withNuqsTestingAdapter(),
        })

        expect(screen.queryByTestId('personal-bests-takeaway')).toBeNull()
        expect(screen.getByTestId('personal-bests-takeaway-loading')).toBeInTheDocument()
        expect(screen.getByTestId('personal-bests-figure')).toHaveAttribute(
            'aria-label',
            '5K record over time.'
        )
    })

    it('names the goal race with its date and time', () => {
        renderCard()

        const goal = screen.getByTestId('personal-best-goal')
        expect(goal).toHaveTextContent('Lisbon 5K')
        expect(goal).toHaveTextContent('1 Mar 2027')
        expect(goal).toHaveTextContent('21:30')

        pick('half')
        expect(screen.queryByTestId('personal-best-goal')).toBeNull()
    })

    it('asks for a full run in place of the chart for a distance without a result', () => {
        renderCard()

        pick('marathon')

        expect(screen.getByTestId('personal-bests-empty')).toHaveTextContent(
            'Run the full distance to see it here.'
        )
        expect(screen.queryByTestId('personal-bests-figure')).toBeNull()
        expect(screen.queryByTestId('personal-best-source')).toBeNull()
        expect(screen.getByTestId('personal-bests-takeaway')).toHaveTextContent(
            'No full marathon yet.'
        )
    })

    it('draws the chart with a single point', () => {
        renderCard()

        pick('10k')

        expect(screen.getByTestId('personal-bests-figure')).toBeInTheDocument()
        expect(screen.queryByTestId('personal-bests-empty')).toBeNull()
    })

    it('draws the standing record when no result is in the range', () => {
        renderCard()

        pick('half')

        expect(screen.getByTestId('personal-bests-figure')).toBeInTheDocument()
        expect(screen.getByTestId('personal-bests-takeaway')).toHaveTextContent(
            'No new half marathon best in the last 12 months.'
        )
    })

    it('explains the axis and the precision, and names every marker', () => {
        renderCard()

        const footnote = screen.getByTestId('personal-bests-footnote')
        expect(footnote).toHaveTextContent('Faster is up.')
        expect(footnote).toHaveTextContent(
            'Run times are measured from GPS and can be off by a few seconds.'
        )
        const legend = screen.getByTestId('personal-bests-legend')
        expect(legend).toHaveTextContent('New best in a run')
        expect(legend).toHaveTextContent('Other run')
        expect(legend).toHaveTextContent('Race result')
    })

    it('offers the shared range tabs', () => {
        renderCard()

        expect(screen.getByTestId('personal-bests-range-12m')).toBeInTheDocument()
    })
})

describe('PersonalBestsCardLoading', () => {
    it('keeps the title and reserves the tiles and the chart', () => {
        render(<PersonalBestsCardLoading />, { wrapper: withNuqsTestingAdapter() })

        expect(screen.getByTestId('personal-bests')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('personal-bests-tiles-loading')).toBeInTheDocument()
    })
})
