import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { IconHome } from '@tabler/icons-react'
import { MobileNav } from '@/components/mobile-nav'

type NavOptions = {
    active?: string
    moreActive?: boolean
    coachOpen?: boolean
    moreOpen?: boolean
}

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    onCoach: vi.fn(),
    onMore: vi.fn(),
    pathname: '/dashboard',
    reducedTransparency: false,
}))

vi.mock('next/navigation', () => ({
    usePathname: () => mocks.pathname,
    useRouter: () => ({ push: mocks.push, replace: vi.fn(), prefetch: vi.fn() }),
}))

const ITEMS = [
    { href: '/dashboard', label: 'Dashboard', Icon: IconHome },
    { href: '/calendar', label: 'Calendar', Icon: IconHome },
    { href: '/integrations', label: 'Integrations', Icon: IconHome },
]

const navAt = (pathname: string, options: NavOptions = {}) => {
    mocks.pathname = pathname
    return (
        <MobileNav
            items={ITEMS}
            isActive={(href) => href === pathname}
            moreActive={options.moreActive ?? false}
            coachOpen={options.coachOpen ?? false}
            moreOpen={options.moreOpen ?? false}
            onCoach={mocks.onCoach}
            onMore={mocks.onMore}
        />
    )
}

const expectSelected = (testId: string) =>
    expect(screen.getByTestId(testId)).toHaveAttribute('aria-selected', 'true')

describe('MobileNav', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mocks.reducedTransparency = false
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query.includes('reduced-transparency') && mocks.reducedTransparency,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
        }))
    })

    it('navigates to the tapped tab and keeps it selected until the route changes', () => {
        const { rerender } = render(navAt('/dashboard'))
        fireEvent.click(screen.getByTestId('nav-mobile-link-calendar'))
        expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/calendar')
        expectSelected('nav-mobile-link-calendar')

        rerender(navAt('/integrations'))
        expectSelected('nav-mobile-link-integrations')
    })

    it('opens the coach', () => {
        render(navAt('/dashboard'))
        fireEvent.click(screen.getByTestId('nav-coach'))
        expect(mocks.onCoach).toHaveBeenCalledTimes(1)
        expect(mocks.push).not.toHaveBeenCalled()
    })

    it('opens More', () => {
        render(navAt('/dashboard'))
        fireEvent.click(screen.getByTestId('nav-more'))
        expect(mocks.onMore).toHaveBeenCalledTimes(1)
        expect(mocks.push).not.toHaveBeenCalled()
    })

    it('selects Coach while its panel is open and the page again after it closes', () => {
        const { rerender } = render(navAt('/calendar', { coachOpen: true }))
        expectSelected('nav-coach')

        rerender(navAt('/calendar'))
        expectSelected('nav-mobile-link-calendar')
    })

    it('opens More again from a More destination', () => {
        render(navAt('/goals', { moreActive: true }))
        expectSelected('nav-more')
        fireEvent.click(screen.getByTestId('nav-more'))
        expect(mocks.onMore).toHaveBeenCalledTimes(1)
    })

    it('keeps the last tab selected on a page without a tab', () => {
        const { rerender } = render(navAt('/calendar'))
        rerender(navAt('/activities/1'))
        expectSelected('nav-mobile-link-calendar')
        fireEvent.click(screen.getByTestId('nav-mobile-link-calendar'))
        expect(mocks.push).toHaveBeenCalledExactlyOnceWith('/calendar')
    })

    it('keeps its labels without a glass scene', () => {
        render(navAt('/dashboard'))
        expect(screen.getByTestId('nav-mobile').textContent).toMatch(
            /Dashboard.*Calendar.*Integrations.*More/u
        )
    })

    it('draws a solid bar when transparency is reduced', () => {
        mocks.reducedTransparency = true
        render(navAt('/dashboard'))
        expect(screen.getByTestId('nav-mobile-bar')).toHaveClass('bg-card')
    })
})
