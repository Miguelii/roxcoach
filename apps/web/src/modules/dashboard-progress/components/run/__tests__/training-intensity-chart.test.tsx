import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TrainingIntensityChart } from '@/modules/dashboard-progress/components/run/training-intensity-chart'

const SIZE = { width: 600, height: 260 }

beforeAll(() => {
    vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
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
        new DOMRect(0, 0, SIZE.width, SIZE.height)
    )
})

afterAll(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

it('outlines the 80% line so it stands out over every bar', () => {
    render(
        <TrainingIntensityChart
            weeks={[
                {
                    start: '2026-11-09',
                    from: '2026-10-19',
                    to: '2026-11-15',
                    shares: { 1: 20, 2: 40, 3: 10, 4: 20, 5: 10 },
                },
            ]}
        />
    )

    const outline = screen.getByTestId('easy-guideline-outline')
    const line = screen.getByTestId('easy-guideline')
    expect(outline).toHaveAttribute('stroke', 'var(--color-card)')
    expect(line).toHaveAttribute('stroke', 'var(--color-ink)')
    expect(line.getAttribute('y1')).toBe(outline.getAttribute('y1'))
    expect(Number(outline.getAttribute('stroke-width'))).toBeGreaterThan(
        Number(line.getAttribute('stroke-width'))
    )
    expect(outline.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
