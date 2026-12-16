/* oxlint-disable unicorn/consistent-function-scoping -- test helpers stay next to the cases that use them */
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing'
import { ChangeBadge } from '@/modules/dashboard/progress/change-badge'
import { ChartCard } from '@/modules/dashboard/progress/chart-card'

const renderWithUrl = (ui: ReactElement) => render(ui, { wrapper: withNuqsTestingAdapter() })

describe('ChartCard', () => {
    it('shows the title, takeaway, children and footnote', () => {
        renderWithUrl(
            <ChartCard title="Pace" takeaway="Getting faster" testId="card" footnote="faster is up">
                <div data-testid="chart-body" />
            </ChartCard>
        )

        expect(screen.getByTestId('card')).toHaveTextContent('Pace')
        expect(screen.getByTestId('card-takeaway')).toHaveTextContent('Getting faster')
        expect(screen.getByTestId('card')).toHaveTextContent('faster is up')
        expect(screen.getByTestId('chart-body')).toBeInTheDocument()
    })

    it('has its own range control in the header', () => {
        renderWithUrl(
            <ChartCard title="Pace" takeaway="Getting faster" testId="card">
                <div data-testid="chart-body" />
            </ChartCard>
        )

        expect(screen.getByTestId('card-range-12m')).toHaveAttribute('aria-selected', 'true')
        expect(screen.getByTestId('card-range-3m')).toHaveTextContent('3M')
    })

    it('keeps the title and shows a placeholder takeaway while loading', () => {
        renderWithUrl(
            <ChartCard title="Pace" takeaway={null} testId="card">
                <div data-testid="chart-body" />
            </ChartCard>
        )

        expect(screen.getByTestId('card')).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByTestId('card')).toHaveTextContent('Pace')
        expect(screen.getByTestId('card-takeaway-loading')).toBeInTheDocument()
        expect(screen.queryByTestId('card-takeaway')).toBeNull()
    })

    it('draws no sentence, and is not busy, without a takeaway', () => {
        renderWithUrl(
            <ChartCard title="Pace" testId="card">
                <div data-testid="chart-body" />
            </ChartCard>
        )

        expect(screen.getByTestId('card')).toHaveAttribute('aria-busy', 'false')
        expect(screen.queryByTestId('card-takeaway')).toBeNull()
        expect(screen.queryByTestId('card-takeaway-loading')).toBeNull()
    })
})

describe('ChangeBadge', () => {
    const format = (absolute: number) => `${absolute} kg`

    it.each([
        [5, '+5 kg'],
        [-2.5, '-2.5 kg'],
        [0, '0 kg'],
    ])('shows a sign for %d', (delta, text) => {
        renderWithUrl(<ChangeBadge delta={delta} format={format} testId="b" />)

        expect(screen.getByTestId('b')).toHaveTextContent(text)
    })

    it('shows a dash without a change', () => {
        renderWithUrl(<ChangeBadge delta={null} format={format} testId="b" />)

        expect(screen.getByTestId('b')).toHaveTextContent('-')
    })
})
