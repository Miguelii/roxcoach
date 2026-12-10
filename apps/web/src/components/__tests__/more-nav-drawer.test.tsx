import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MORE_NAV_ITEMS } from '@/components/app-nav-items'
import { MoreNavDrawer } from '@/components/more-nav-drawer'

type RenderOptions = { onOpenChange?: (open: boolean) => void; onLogout?: () => void }

const renderDrawer = ({ onOpenChange = () => {}, onLogout = () => {} }: RenderOptions = {}) =>
    render(
        <MoreNavDrawer
            open
            onOpenChange={onOpenChange}
            items={MORE_NAV_ITEMS}
            isActive={(href) => href === '/goals'}
            isLoggingOut={false}
            onLogout={onLogout}
        />
    )

describe('MoreNavDrawer', () => {
    beforeEach(() => {
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: false,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            dispatchEvent: () => false,
            onchange: null,
        }))
    })

    it('links to Events, Goals and Settings', () => {
        renderDrawer()
        expect(screen.getByTestId('more-nav-races')).toHaveAttribute('href', '/races')
        expect(screen.getByTestId('more-nav-races')).toHaveTextContent('Events')
        expect(screen.getByTestId('more-nav-goals')).toHaveAttribute('href', '/goals')
        expect(screen.getByTestId('more-nav-settings')).toHaveAttribute('href', '/settings')
    })

    it('marks the active destination', () => {
        renderDrawer()
        expect(screen.getByTestId('more-nav-goals')).toHaveAttribute('aria-current', 'page')
        expect(screen.getByTestId('more-nav-races')).not.toHaveAttribute('aria-current')
    })

    it('closes when a link is chosen', () => {
        const onOpenChange = vi.fn()
        renderDrawer({ onOpenChange })
        fireEvent.click(screen.getByTestId('more-nav-settings'))
        expect(onOpenChange).toHaveBeenCalledWith(false)
    })

    it('logs out from its Log out button', () => {
        const onLogout = vi.fn()
        renderDrawer({ onLogout })
        expect(screen.getByTestId('logout-button-drawer')).toHaveTextContent('Log out')
        fireEvent.click(screen.getByTestId('logout-button-drawer'))
        expect(onLogout).toHaveBeenCalledTimes(1)
    })
})
