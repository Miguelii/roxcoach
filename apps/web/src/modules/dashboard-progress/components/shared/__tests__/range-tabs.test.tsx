import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing'
import { RangeTabs } from '@/modules/dashboard-progress/components/shared/range-tabs'

const setup = (searchParams = '') => {
    const updates: UrlUpdateEvent[] = []
    render(
        <>
            <RangeTabs testId="pace-range" label="Pace trend" />
            <RangeTabs testId="volume-range" label="Training volume" />
        </>,
        {
            wrapper: withNuqsTestingAdapter({
                searchParams,
                hasMemory: true,
                onUrlUpdate: (event) => updates.push(event),
            }),
        }
    )
    return { updates }
}

describe('RangeTabs', () => {
    it('opens on 1Y when the URL has no range', () => {
        setup()

        expect(screen.getByTestId('pace-range-12m')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('pace-range-6m')).toHaveAttribute('aria-selected', 'false')
    })

    it('marks the range in the URL', () => {
        setup('?range=6m')

        expect(screen.getByTestId('pace-range-6m')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('volume-range-6m')).toHaveAttribute('aria-selected', 'true')
    })

    it('labels the ranges 3M, 6M and 1Y', () => {
        setup()

        expect(screen.getByTestId('pace-range-3m')).toHaveTextContent('3M')
        expect(screen.getByTestId('pace-range-6m')).toHaveTextContent('6M')
        expect(screen.getByTestId('pace-range-12m')).toHaveTextContent('1Y')
    })

    it('writes the picked range to the URL and moves every other range control with it', async () => {
        const { updates } = setup()

        fireEvent.click(screen.getByTestId('pace-range-3m'))

        await waitFor(() =>
            expect(screen.getByTestId('volume-range-3m')).toHaveAttribute('aria-selected', 'true')
        )
        expect(screen.getByTestId('pace-range-3m')).toHaveAttribute('aria-selected', 'true')
        expect(updates.at(-1)?.searchParams.get('range')).toBe('3m')
    })
})
