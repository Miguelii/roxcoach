'use client'

import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { DrawerFormLayout } from '@/components/ui/drawer-form-layout'
import { DashboardModeToggle } from '@/modules/dashboard/components/dashboard-mode-toggle'

type Props = {
    open: boolean
    onOpenChange: (open: boolean) => void
    initialMode: DashboardMode | null
}

// The phone's way to change the dashboard mode, opened from the top bar, since the sidebar
// switch is hidden on a phone and few find it in Settings.
export function DashboardModeDrawer({ open, onOpenChange, initialMode }: Props) {
    return (
        <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
            <DrawerContent data-testid="dashboard-mode-drawer" className="bg-paper">
                <DrawerFormLayout
                    title="Dashboard"
                    description="Choose the charts your dashboard shows."
                    closeLabel="Close"
                    closeTestId="dashboard-mode-drawer-close"
                    closeDisabled={false}
                    onDismiss={() => onOpenChange(false)}
                >
                    <DashboardModeToggle
                        testIdPrefix="drawer-mode"
                        initialMode={initialMode}
                        onPicked={() => onOpenChange(false)}
                    />
                </DrawerFormLayout>
            </DrawerContent>
        </Drawer>
    )
}
