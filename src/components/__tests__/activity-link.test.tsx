import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { ActivityLink } from '@/components/activity-link'

describe('ActivityLink', () => {
    it('links to the activity page and prefetches it in full as soon as it shows', () => {
        render(
            <ActivityLink activityId="abc" prefetchOn="viewport" data-testid="link">
                Easy run
            </ActivityLink>
        )

        const link = screen.getByTestId('link')
        expect(link).toHaveAttribute('href', '/activities/abc')
        expect(link).toHaveAttribute('data-prefetch', 'full')
        expect(link).toHaveTextContent('Easy run')
    })

    it.each([
        ['pointed at', (link: HTMLElement) => fireEvent.mouseEnter(link)],
        ['focused', (link: HTMLElement) => fireEvent.focus(link)],
        ['touched', (link: HTMLElement) => fireEvent.touchStart(link)],
    ])('on intent, keeps the shared shell prefetch until it is %s', (_intent, showIntent) => {
        render(<ActivityLink activityId="abc" prefetchOn="intent" data-testid="link" />)

        const link = screen.getByTestId('link')
        expect(link).toHaveAttribute('data-prefetch', 'auto')

        showIntent(link)

        expect(link).toHaveAttribute('data-prefetch', 'full')
    })

    it('passes its other props to the link', () => {
        const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault())
        render(
            <ActivityLink
                activityId="abc"
                prefetchOn="intent"
                data-testid="link"
                className="chip"
                onClick={onClick}
            />
        )

        fireEvent.click(screen.getByTestId('link'))

        expect(screen.getByTestId('link')).toHaveClass('chip')
        expect(onClick).toHaveBeenCalledTimes(1)
    })
})
