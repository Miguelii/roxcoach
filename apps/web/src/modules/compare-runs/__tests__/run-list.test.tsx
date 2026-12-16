import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import { RunList } from '@/modules/compare-runs/run-list'

const option = (id: string, overrides: Partial<RunOptionDTO> = {}): RunOptionDTO => ({
    id,
    name: 'Sunset run',
    localDate: '2026-10-24',
    distanceM: 8100,
    movingTimeS: 2700,
    elapsedTimeS: 2800,
    avgSpeedMps: 3,
    ...overrides,
})

const optionsOf = (count: number) =>
    Array.from({ length: count }, (_, index) => option(`r${index + 1}`))

const renderList = (props: Partial<Parameters<typeof RunList>[0]> = {}) => {
    const onSelect = vi.fn()
    render(
        <RunList
            runs={optionsOf(25)}
            referenceDistanceM={8200}
            excludedId={null}
            onSelect={onSelect}
            {...props}
        />
    )
    return { onSelect }
}

describe('RunList', () => {
    it('shows 20 runs and the rest on demand', () => {
        renderList()
        expect(screen.getByTestId('run-option-r20')).toBeInTheDocument()
        expect(screen.queryByTestId('run-option-r21')).toBeNull()

        fireEvent.click(screen.getByTestId('run-list-more'))

        expect(screen.getByTestId('run-option-r25')).toBeInTheDocument()
        expect(screen.queryByTestId('run-list-more')).toBeNull()
    })

    it('says how the runs are ordered', () => {
        renderList()

        expect(screen.getByTestId('run-list-order')).toHaveTextContent(
            'Closest distance to 8.2 km first.'
        )
    })

    it('says the most recent come first without a distance to compare with', () => {
        renderList({ referenceDistanceM: null })

        expect(screen.getByTestId('run-list-order')).toHaveTextContent('Most recent first.')
    })

    it('orders by the closest distance and leaves out the other run', () => {
        renderList({
            runs: [option('far', { distanceM: 3000 }), option('other'), option('close')],
            excludedId: 'other',
        })

        expect(screen.getAllByTestId(/^run-option-/u).map((row) => row.dataset['testid'])).toEqual([
            'run-option-close',
            'run-option-far',
        ])
    })

    it('shows what tells a run apart and chooses it on click', () => {
        const { onSelect } = renderList()
        const row = screen.getByTestId('run-option-r1')

        for (const text of ['Sunset run', 'Sat 24 Oct 2026, 45m', '8.1 km', '5:33 /km'])
            expect(row).toHaveTextContent(text)
        fireEvent.click(row)
        expect(onSelect).toHaveBeenCalledWith('r1')
    })

    it('shows a dash for a missing distance and pace', () => {
        renderList({ runs: [option('r1', { distanceM: null, avgSpeedMps: null })] })

        expect(screen.getByTestId('run-option-r1')).toHaveTextContent('Sat 24 Oct 2026, 45m--')
    })

    it('shows the elapsed time when the stored moving time is zero', () => {
        renderList({ runs: [option('r1', { movingTimeS: 0 })] })

        expect(screen.getByTestId('run-option-r1')).toHaveTextContent('Sat 24 Oct 2026, 46m')
    })

    it('says what to do when there is no other run', () => {
        renderList({ runs: [option('r1')], excludedId: 'r1' })

        expect(screen.getByTestId('run-list-empty')).toHaveTextContent(
            'You need another run to compare. Upload one or sync an integration.'
        )
        expect(screen.getByTestId('run-list-integrations')).toHaveAttribute('href', '/integrations')
    })

    it('shows placeholders while the runs load', () => {
        renderList({ runs: null })

        expect(screen.getByTestId('run-list-loading')).toBeInTheDocument()
    })
})
