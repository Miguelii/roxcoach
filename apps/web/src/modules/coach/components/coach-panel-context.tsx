'use client'

import { createContext, use, useContext, useMemo, useState } from 'react'
import {
    COACH_ENABLED_COOKIE,
    COACH_ENABLED_COOKIE_MAX_AGE,
} from '@/modules/coach/constants/coach.constants'

type CoachPanelState = {
    open: boolean
    setOpen: (open: boolean) => void
    initialEnabled: Promise<boolean>
    enabledOverride: boolean | null
    setEnabled: (enabled: boolean) => void
}

type Props = {
    children: React.ReactNode
    initialEnabled?: Promise<boolean>
}

// One shared promise, so use() learns it is settled once and then reads it without suspending.
const ENABLED_BY_DEFAULT = Promise.resolve(true)

// Without a provider (isolated tests) the panel is closed, enabled, and setters are no-ops.
const CoachPanelContext = createContext<CoachPanelState>({
    open: false,
    setOpen: () => {},
    initialEnabled: ENABLED_BY_DEFAULT,
    enabledOverride: null,
    setEnabled: () => {},
})

export function CoachPanelProvider({ children, initialEnabled = ENABLED_BY_DEFAULT }: Props) {
    const [open, setOpen] = useState(false)
    const [enabledOverride, setEnabledOverride] = useState<boolean | null>(null)

    const value = useMemo(
        () => ({
            open,
            setOpen,
            initialEnabled,
            enabledOverride,
            setEnabled: (next: boolean) => {
                setEnabledOverride(next)
                document.cookie = `${COACH_ENABLED_COOKIE}=${next ? '1' : '0'}; path=/; max-age=${COACH_ENABLED_COOKIE_MAX_AGE}; samesite=lax`
            },
        }),
        [open, initialEnabled, enabledOverride]
    )
    return <CoachPanelContext.Provider value={value}>{children}</CoachPanelContext.Provider>
}

export function useCoachPanel() {
    const { open, setOpen, setEnabled } = useContext(CoachPanelContext)
    return { open, setOpen, setEnabled }
}

// Suspends until the server's cookie read lands.
export function useCoachEnabled() {
    const { initialEnabled, enabledOverride } = useContext(CoachPanelContext)
    return enabledOverride ?? use(initialEnabled)
}
