'use client'

import { createContext, use, useContext, useMemo, useState } from 'react'
import { COACH_ENABLED_COOKIE, COACH_ENABLED_COOKIE_MAX_AGE } from '@/modules/coach/constants'

type CoachPanelState = {
    open: boolean
    setOpen: (open: boolean) => void
    // The preference the server read from the cookie, until the athlete changes it here.
    initialEnabled: Promise<boolean>
    // Null until the athlete changes the preference in this session.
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

// Shares the coach panel state between the nav, the sidebar toggle and the chat island. The
// server passes the cookie read as a promise, so the shell and the page render without waiting for
// it: only the parts that show the preference wait (see `useCoachEnabled`).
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

/** Desktop only: whether the launcher bar is shown. Suspends until the server's cookie read lands. */
export function useCoachEnabled() {
    const { initialEnabled, enabledOverride } = useContext(CoachPanelContext)
    return enabledOverride ?? use(initialEnabled)
}
