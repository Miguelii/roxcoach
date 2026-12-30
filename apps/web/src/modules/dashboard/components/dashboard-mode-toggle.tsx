'use client'

import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import { Skeleton } from '@/components/ui/skeleton'
import { DashboardModeSwitch } from '@/modules/dashboard/components/dashboard-mode-switch'
import { useDashboardMode } from '@/modules/dashboard/hooks/use-dashboard-mode'

type Props = {
    testIdPrefix: string
    compact?: boolean
    initialMode?: DashboardMode | null
    onPicked?: () => void
}

export function DashboardModeToggle({
    testIdPrefix,
    compact = false,
    initialMode = null,
    onPicked,
}: Props) {
    const { profile, setMode } = useDashboardMode()
    const mode = profile.data?.dashboardMode ?? initialMode

    if (mode === null)
        return (
            <Skeleton
                data-testid={`${testIdPrefix}-loading`}
                className={compact ? 'h-9 w-full' : 'h-11 w-full sm:h-9'}
            />
        )

    return (
        <DashboardModeSwitch
            mode={mode}
            onChange={(next) => {
                setMode(next)
                onPicked?.()
            }}
            testIdPrefix={testIdPrefix}
            compact={compact}
        />
    )
}
