import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SelectableBarChart } from '@/modules/dashboard-progress/components/shared/selectable-bar-chart'

const DATA = [20, 0, 30, 0, 25].map((value, week) => ({
    label: `week ${week}`,
    value,
    isSelected: week === 4,
}))

beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener() {},
        removeEventListener() {},
    }))
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
    )
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 400, 200)
    )
})

afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe('SelectableBarChart', () => {
    it('picks the tapped week from its column, an empty week too', () => {
        const onSelect = vi.fn()
        render(<SelectableBarChart data={DATA} onSelect={onSelect} formatAxis={String} />)
        for (const column of screen.getAllByTestId('chart-column')) fireEvent.click(column)

        expect(onSelect.mock.calls).toEqual([[0], [1], [2], [3], [4]])
    })
})
