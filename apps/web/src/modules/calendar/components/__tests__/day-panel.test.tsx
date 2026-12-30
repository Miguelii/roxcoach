import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DayPanel } from '@/modules/calendar/components/day-panel'
import { makeItem } from '@/modules/calendar/__fixtures__/fixtures'

describe('DayPanel', () => {
    beforeEach(() => {
        // jsdom has no matchMedia; the day panel reads it through useIsMobile.
        vi.stubGlobal('matchMedia', () => ({
            matches: false,
            addEventListener: () => {},
            removeEventListener: () => {},
        }))
    })

    afterEach(() => {
        vi.unstubAllGlobals()
    })

    it('links each activity of the day to its page, prefetched in full', () => {
        render(
            <DayPanel
                date="2026-11-18"
                items={[makeItem({ id: 'abc', name: 'Easy run', localDate: '2026-11-18' })]}
                onClose={() => {}}
            />
        )

        const item = screen.getByTestId('day-panel-item-abc')
        expect(item).toHaveAttribute('href', '/activities/abc')
        expect(item).toHaveAttribute('data-prefetch', 'full')
        expect(item).toHaveTextContent('Easy run')
    })
})
