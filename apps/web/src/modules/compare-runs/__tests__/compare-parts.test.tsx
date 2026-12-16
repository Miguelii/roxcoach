import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FIRST_RUN, SECOND_RUN } from '@/modules/compare-runs/__tests__/fixtures'
import { stubMatchMedia } from '@/modules/compare-runs/__tests__/stub-match-media'
import type { CompareCheck } from '@/modules/compare-runs/compare-checks'
import { compareMetrics } from '@/modules/compare-runs/compare-metrics'
import { CompareNotice } from '@/modules/compare-runs/compare-notice'
import { CompareSplitsTable } from '@/modules/compare-runs/compare-splits-table'
import { CompareTiles } from '@/modules/compare-runs/compare-tiles'
import { RunSlotCard, type RunSlot } from '@/modules/compare-runs/run-slot-card'

const DATES = { first: '13 Dec', second: '12 Nov' }

const renderSlot = (slot: RunSlot) => {
    const onChange = vi.fn()
    render(<RunSlotCard run="first" slot={slot} onChange={onChange} />)
    return { onChange }
}

describe('RunSlotCard', () => {
    it('shows the run with a link to its page and a way to change it', () => {
        const { onChange } = renderSlot({ status: 'ready', activity: FIRST_RUN })

        const link = screen.getByTestId('compare-first-link')
        expect(link).toHaveTextContent('Easy run Monsanto')
        expect(link).toHaveAttribute('href', `/activities/${FIRST_RUN.id}`)
        expect(screen.getByTestId('compare-first')).toHaveTextContent('Sun 13 Dec 2026')
        expect(screen.getByTestId('compare-first')).toHaveTextContent('Chill run')

        const change = screen.getByTestId('compare-first-change')
        expect(change).toHaveAttribute('aria-label', 'Change the first run')
        fireEvent.click(change)
        expect(onChange).toHaveBeenCalledTimes(1)
    })

    it('asks for a run when the slot is empty', () => {
        renderSlot({ status: 'empty' })

        expect(screen.getByTestId('compare-first')).toHaveTextContent('Choose a run')
        expect(screen.queryByTestId('compare-first-change')).toBeNull()
    })

    it('keeps only the button when the run failed to load', () => {
        renderSlot({ status: 'failed' })

        expect(screen.getByTestId('compare-first-change')).toBeInTheDocument()
        expect(screen.queryByTestId('compare-first-link')).toBeNull()
        expect(screen.queryByTestId('compare-first-loading')).toBeNull()
    })

    it('shows placeholders and keeps the button while the run loads', () => {
        renderSlot({ status: 'loading' })

        expect(screen.getByTestId('compare-first-loading')).toBeInTheDocument()
        expect(screen.getByTestId('compare-first-change')).toBeInTheDocument()
    })
})

const OK_CHECKS: CompareCheck[] = [
    { id: 'distance', outcome: 'ok', message: null },
    { id: 'climb', outcome: 'ok', message: null },
    { id: 'run-type', outcome: 'ok', message: null },
    { id: 'pace-measure', outcome: 'ok', message: null },
]
const UNCHECKED_CLIMB: CompareCheck = {
    id: 'climb',
    outcome: 'unchecked',
    message: 'Elevation gain is unavailable for both runs, so the climb was not checked.',
}
const DIFFERENT_TYPE: CompareCheck = {
    id: 'run-type',
    outcome: 'differs',
    message: 'Run types differ: Chill run against Fast run.',
}

describe('CompareNotice', () => {
    beforeEach(stubMatchMedia)

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('warns first and then lists what was not checked', () => {
        render(<CompareNotice checks={[UNCHECKED_CLIMB, DIFFERENT_TYPE]} />)

        const notice = screen.getByTestId('compare-notice')
        expect(notice).toHaveAttribute('data-tone', 'amber')
        expect(screen.getByTestId('compare-notice-title')).toHaveTextContent(
            'Read this comparison with care'
        )
        expect(
            screen.getAllByTestId('compare-notice-message').map((item) => item.textContent)
        ).toEqual([DIFFERENT_TYPE.message, UNCHECKED_CLIMB.message])
    })

    it('stays neutral when a check was only not possible', () => {
        render(<CompareNotice checks={[...OK_CHECKS.slice(0, 1), UNCHECKED_CLIMB]} />)

        expect(screen.getByTestId('compare-notice')).toHaveAttribute('data-tone', 'slate')
        expect(screen.getByTestId('compare-notice-title')).toHaveTextContent(
            'Some checks were not possible'
        )
    })

    it('says when nothing stands out', () => {
        render(<CompareNotice checks={OK_CHECKS} />)

        expect(screen.getByTestId('compare-notice')).toHaveAttribute('data-tone', 'slate')
        expect(screen.getByTestId('compare-notice-title')).toHaveTextContent(
            'No large differences in distance, climb, run type or pace measure.'
        )
        expect(screen.queryByTestId('compare-notice-message')).toBeNull()
    })

    it.each([[[DIFFERENT_TYPE]], [[UNCHECKED_CLIMB]], [OK_CHECKS]])(
        'always explains how the runs are compared',
        (checks) => {
            render(<CompareNotice checks={checks} />)
            expect(screen.queryByTestId('compare-rules')).toBeNull()

            fireEvent.click(screen.getByTestId('compare-rules-open'))

            const rules = screen.getByTestId('compare-rules')
            for (const text of [
                '10%',
                '10 m per km',
                'Run type',
                'pauses',
                'Route and effort are not compared: two runs of the same distance can be very different.',
            ])
                expect(rules).toHaveTextContent(text)
        }
    )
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
