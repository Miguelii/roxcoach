import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import { RunList } from '@/modules/compare-runs/components/run-list'

const option = (id: string, overrides: Partial<RunOptionDTO> = {}): RunOptionDTO => ({
    id,
    name: 'Sunset run',
    localDate: '2026-10-24',
    distanceM: 8100,
    movingTimeS: 2700,
    elapsedTimeS: 2800,
    avgSpeedMps: 3,
    avgHr: 151.6,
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

        expect(row).toHaveTextContent('Sunset run')
        expect(row).toHaveTextContent('Sat 24 Oct 2026')
        expect(screen.getByTestId('run-distance-r1')).toHaveTextContent('8.1 km')
        expect(screen.getByTestId('run-pace-r1')).toHaveTextContent('5:33 /km')
        expect(screen.getByTestId('run-time-r1')).toHaveTextContent('45:00')
        expect(screen.getByTestId('run-hr-r1')).toHaveTextContent('152 bpm')

        fireEvent.click(row)
        expect(onSelect).toHaveBeenCalledWith('r1')
    })

    it('names every value once for the whole list', () => {
        renderList()

        expect(screen.getByTestId('run-list-headings')).toHaveTextContent('DistancePaceTimeAvg HR')
    })

    it('shows a dash for every missing value', () => {
        renderList({
            runs: [
                option('r1', {
                    distanceM: null,
                    avgSpeedMps: null,
                    movingTimeS: null,
                    elapsedTimeS: null,
                    avgHr: null,
                }),
            ],
        })

        for (const value of ['distance', 'pace', 'time', 'hr'])
            expect(screen.getByTestId(`run-${value}-r1`)).toHaveTextContent(/^-$/u)
    })

    it('treats a heart rate stored as zero as missing', () => {
        renderList({ runs: [option('r1', { avgHr: 0 })] })

        expect(screen.getByTestId('run-hr-r1')).toHaveTextContent(/^-$/u)
    })

    it('shows the elapsed time when the stored moving time is zero', () => {
        renderList({ runs: [option('r1', { movingTimeS: 0 })] })

        expect(screen.getByTestId('run-time-r1')).toHaveTextContent('46:40')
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
