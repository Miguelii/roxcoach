import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { DrawerFormLayout } from '@/components/ui/drawer-form-layout'

const renderLayout = (primaryAction?: React.ReactNode) =>
    render(
        <Drawer open>
            <DrawerContent>
                <DrawerFormLayout
                    title="More"
                    description="Events, goals and settings."
                    closeLabel="Close"
                    closeTestId="layout-close"
                    cancelTestId="layout-cancel"
                    closeDisabled={false}
                    onDismiss={() => {}}
                    primaryAction={primaryAction}
                >
                    <div data-testid="layout-child" />
                </DrawerFormLayout>
            </DrawerContent>
        </Drawer>
    )

describe('DrawerFormLayout', () => {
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

    it('renders only the header and children without a primary action', () => {
        renderLayout()
        expect(screen.getByTestId('layout-child')).toBeInTheDocument()
        expect(screen.getByTestId('layout-close')).toBeInTheDocument()
        expect(screen.queryByTestId('drawer-form-footer')).toBeNull()
        expect(screen.queryByTestId('layout-cancel')).toBeNull()
    })

    it('renders the footer with cancel and the primary action when given one', () => {
        renderLayout(<button type="button" data-testid="layout-save" />)
        expect(screen.getByTestId('drawer-form-footer')).toBeInTheDocument()
        expect(screen.getByTestId('layout-cancel')).toBeInTheDocument()
        expect(screen.getByTestId('layout-save')).toBeInTheDocument()
    })
})
