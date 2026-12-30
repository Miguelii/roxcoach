import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { AppPreview } from '@/modules/landing/components/app-preview'

const stubReducedMotion = (reducedMotion: boolean) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: reducedMotion,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
    }))
}

// jsdom has no AnimationEvent, so React listens to the prefixed event name there.
const endProgress = (cardIndex: number) =>
    fireEvent(
        screen.getByTestId(`preview-card-${cardIndex}-progress`),
        new Event('webkitAnimationEnd', { bubbles: true })
    )

beforeEach(() => stubReducedMotion(false))

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('AppPreview', () => {
    it('moves to the next screen when the progress of the active card ends, and wraps around', () => {
        render(<AppPreview />)

        endProgress(0)
        expect(screen.getByTestId('preview-card-1')).toHaveAttribute('aria-pressed', 'true')
        expect(screen.getByTestId('preview-screen-calendar')).not.toHaveAttribute('inert')
        expect(screen.getByTestId('preview-screen-dashboard')).toHaveAttribute('inert')

        endProgress(1)
        endProgress(2)
        expect(screen.getByTestId('preview-card-0')).toHaveAttribute('aria-pressed', 'true')
    })

    it('shows the picked screen and stops rotating', () => {
        render(<AppPreview />)
        expect(screen.getByTestId('preview-card-0-progress')).toHaveClass('landing-progress')

        fireEvent.click(screen.getByTestId('preview-card-2'))

        expect(screen.getByTestId('preview-screen-coach')).not.toHaveAttribute('inert')
        expect(screen.getByTestId('preview-card-2-progress')).not.toHaveClass('landing-progress')
    })

    it('does not rotate when the visitor asked to reduce motion', () => {
        stubReducedMotion(true)
        render(<AppPreview />)

        expect(screen.getByTestId('preview-card-0-progress')).not.toHaveClass('landing-progress')
    })
})
