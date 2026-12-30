import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__fixtures__/fixtures'
import { compareMetrics } from '@/modules/compare-runs/utils/compare-metrics.utils'
import { CompareSplitsTable } from '@/modules/compare-runs/components/compare-splits-table'
import { CompareTiles } from '@/modules/compare-runs/components/compare-tiles'
import { RunSlotCard, type RunSlot } from '@/modules/compare-runs/components/run-slot-card'

const DATES = { first: '13 Dec', second: '12 Nov' }

const renderSlot = (slot: RunSlot) => {
    const onChoose = vi.fn()
    render(<RunSlotCard run="first" slot={slot} onChoose={onChoose} />)
    return { onChoose }
}

describe('RunSlotCard', () => {
    it('shows the run with a link to its page and a way to change it', () => {
        const { onChoose } = renderSlot({ status: 'ready', activity: FIRST_RUN })

        const link = screen.getByTestId('compare-first-link')
        expect(link).toHaveTextContent('Easy run Monsanto')
        expect(link).toHaveAttribute('href', `/activities/${FIRST_RUN.id}`)
        expect(screen.getByTestId('compare-first')).toHaveTextContent('Sun 13 Dec 2026')
        expect(screen.getByTestId('compare-first')).toHaveTextContent('Chill run')

        const change = screen.getByTestId('compare-first-choose')
        expect(change).toHaveAttribute('aria-label', 'Change the first run')
        fireEvent.click(change)
        expect(onChoose).toHaveBeenCalledTimes(1)
    })

    it('offers a button to choose a run when the slot is empty', () => {
        const { onChoose } = renderSlot({ status: 'empty' })

        const choose = screen.getByTestId('compare-first-choose')
        expect(choose).toHaveTextContent('Choose a run')
        fireEvent.click(choose)
        expect(onChoose).toHaveBeenCalledTimes(1)
    })

    it('keeps only the button when the run failed to load', () => {
        renderSlot({ status: 'failed' })

        expect(screen.getByTestId('compare-first-choose')).toBeInTheDocument()
        expect(screen.queryByTestId('compare-first-link')).toBeNull()
        expect(screen.queryByTestId('compare-first-loading')).toBeNull()
    })

    it('shows placeholders and keeps the button while the run loads', () => {
        renderSlot({ status: 'loading' })

        expect(screen.getByTestId('compare-first-loading')).toBeInTheDocument()
        expect(screen.getByTestId('compare-first-choose')).toBeInTheDocument()
    })
})

describe('CompareTiles', () => {
    it('puts the difference first and both values under it', () => {
        render(<CompareTiles metrics={compareMetrics(FIRST_RUN, SECOND_RUN)} />)

        expect(screen.getByTestId('compare-tile-pace-difference')).toHaveTextContent(
            '12 s/km faster'
        )
        expect(screen.getByTestId('compare-tile-pace-first')).toHaveTextContent('5:24 /km')
        expect(screen.getByTestId('compare-tile-pace-second')).toHaveTextContent('5:36 /km')
    })

    it('never turns a missing value into a number', () => {
        render(<CompareTiles metrics={compareMetrics(FIRST_RUN, SECOND_RUN)} />)

        expect(screen.getByTestId('compare-tile-elevation-difference')).toHaveTextContent(
            'Cannot compare'
        )
        expect(screen.getByTestId('compare-tile-elevation-first')).toHaveTextContent('Unavailable')
        expect(screen.getByTestId('compare-tile-elevation-second')).toHaveTextContent('64 m')
    })

    it('keeps the six tiles while the runs load', () => {
        render(<CompareTiles metrics={null} />)

        for (const id of ['pace', 'hr', 'distance', 'moving-time', 'elapsed-time', 'elevation']) {
            expect(screen.getByTestId(`compare-tile-${id}`)).toBeInTheDocument()
            expect(screen.queryByTestId(`compare-tile-${id}-difference`)).toBeNull()
        }
    })
})

describe('CompareSplitsTable', () => {
    it('shows one row per kilometre with a dash where a run has none', () => {
        render(
            <CompareSplitsTable
                dates={DATES}
                splits={{
                    status: 'ready',
                    rows: [
                        { km: 1, first: '5:31', second: '5:28', difference: '3 s slower' },
                        { km: 2, first: null, second: '5:34', difference: null },
                    ],
                }}
            />
        )

        expect(screen.getByTestId('compare-splits-head')).toHaveTextContent(
            'Km13 Dec12 NovDifference'
        )
        expect(screen.getByTestId('compare-split-1')).toHaveTextContent('15:315:283 s slower')
        expect(screen.getByTestId('compare-split-2')).toHaveTextContent('2-5:34-')
    })

    it('says why the splits are not compared', () => {
        const message = 'Evening run has no kilometre splits, so they are not compared.'
        render(<CompareSplitsTable dates={DATES} splits={{ status: 'unavailable', message }} />)

        expect(screen.getByTestId('compare-splits-unavailable')).toHaveTextContent(message)
        expect(screen.queryByTestId('compare-splits-head')).toBeNull()
    })

    it('shows placeholders while the runs load', () => {
        render(<CompareSplitsTable dates={null} splits={null} />)

        expect(screen.getByTestId('compare-splits-loading')).toBeInTheDocument()
    })
})
