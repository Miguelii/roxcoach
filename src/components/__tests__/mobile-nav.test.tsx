import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { IconHome } from '@tabler/icons-react'
import { MobileNav } from '@/components/mobile-nav'

const mocks = vi.hoisted(() => ({ push: vi.fn(), pathname: '/dashboard' }))

vi.mock('next/navigation', () => ({
    usePathname: () => mocks.pathname,
    useRouter: () => ({ push: mocks.push, replace: vi.fn(), prefetch: vi.fn() }),
}))

const ITEMS = [
    { href: '/dashboard', label: 'Dashboard', Icon: IconHome },
    { href: '/calendar', label: 'Calendar', Icon: IconHome },
    { href: '/integrations', label: 'Integrations', Icon: IconHome },
]

const TRACK_WIDTH = 500

type RenderOptions = { active?: string; moreActive?: boolean; onMore?: () => void }

const renderNav = ({ active, moreActive = false, onMore = () => {} }: RenderOptions = {}) =>
    render(
        <MobileNav
            items={ITEMS}
            isActive={(href) => href === active}
            onCoach={() => {}}
            onMore={onMore}
            moreActive={moreActive}
        />
    )

describe('MobileNav', () => {
    beforeEach(() => {
        mocks.push.mockClear()
        Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
            configurable: true,
            get: () => TRACK_WIDTH,
        })
        HTMLElement.prototype.setPointerCapture = vi.fn()
    })

    afterEach(() => {
        Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
    })

    it('falls back to a solid card when transparency is reduced', () => {
        renderNav()
        const nav = screen.getByTestId('nav-mobile')
        expect(nav.className).toContain('[@media(prefers-reduced-transparency:reduce)]:bg-card')
        expect(nav.className).not.toContain('reduce)]:bg-paper')
    })

    it('floats as white glass with a lifted shadow', () => {
        renderNav()
        expect(screen.getByTestId('nav-mobile')).toHaveClass('bg-white/55', 'backdrop-blur-2xl')
    })

    it('calls onMore from the More button', () => {
        const onMore = vi.fn()
        renderNav({ onMore })
        expect(screen.getByTestId('nav-more')).toHaveTextContent('More')
        fireEvent.click(screen.getByTestId('nav-more'))
        expect(onMore).toHaveBeenCalledTimes(1)
    })

    it('puts the bubble on the More slot when a More destination is active', () => {
        renderNav({ moreActive: true })
        expect(screen.getByTestId('nav-mobile-bubble').style.transform).toBe(
            'translate3d(400%, 0px, 0px)'
        )
    })

    it('puts the bubble on the slot after Coach for the third item', () => {
        renderNav({ active: '/integrations' })
        expect(screen.getByTestId('nav-mobile-bubble').style.transform).toBe(
            'translate3d(300%, 0px, 0px)'
        )
    })

    it('has no bubble when nothing is active', () => {
        renderNav()
        expect(screen.queryByTestId('nav-mobile-bubble')).toBeNull()
    })

    it('navigates to the last route slot when the bubble is dropped on More', () => {
        const onMore = vi.fn()
        renderNav({ active: '/dashboard', onMore })
        const track = screen.getByTestId('nav-mobile-track')
        fireEvent.pointerDown(track, { clientX: 10, pointerId: 1 })
        fireEvent.pointerMove(track, { clientX: 450, pointerId: 1 })
        fireEvent.pointerUp(track, { clientX: 450, pointerId: 1 })
        expect(mocks.push).toHaveBeenCalledWith('/integrations')
        expect(onMore).not.toHaveBeenCalled()
    })

    it('keeps the bubble on More after leaving a More page from the bar and coming back', () => {
        const navAt = (pathname: string, active: string | undefined, moreActive: boolean) => {
            mocks.pathname = pathname
            return (
                <MobileNav
                    items={ITEMS}
                    isActive={(href) => href === active}
                    onCoach={() => {}}
                    onMore={() => {}}
                    moreActive={moreActive}
                />
            )
        }
        const { rerender } = render(navAt('/goals', undefined, true))
        fireEvent.click(screen.getByTestId('nav-mobile-link-dashboard'))
        rerender(navAt('/dashboard', '/dashboard', false))
        rerender(navAt('/goals', undefined, true))
        expect(screen.getByTestId('nav-mobile-bubble').style.transform).toBe(
            'translate3d(400%, 0px, 0px)'
        )
        expect(screen.getByTestId('nav-mobile-link-dashboard')).not.toHaveClass('text-ink')
        mocks.pathname = '/dashboard'
    })

    it('can drag the bubble away from the More slot', () => {
        renderNav({ moreActive: true })
        const track = screen.getByTestId('nav-mobile-track')
        fireEvent.pointerDown(track, { clientX: 450, pointerId: 1 })
        fireEvent.pointerMove(track, { clientX: 20, pointerId: 1 })
        fireEvent.pointerUp(track, { clientX: 20, pointerId: 1 })
        expect(mocks.push).toHaveBeenCalledWith('/dashboard')
    })
})
