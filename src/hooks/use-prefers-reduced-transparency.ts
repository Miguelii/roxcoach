import * as React from 'react'

const REDUCED_TRANSPARENCY_QUERY = '(prefers-reduced-transparency: reduce)'

function subscribe(callback: () => void) {
    const mql = window.matchMedia(REDUCED_TRANSPARENCY_QUERY)
    mql.addEventListener('change', callback)
    return () => mql.removeEventListener('change', callback)
}

export function usePrefersReducedTransparency() {
    return React.useSyncExternalStore(
        subscribe,
        () => window.matchMedia(REDUCED_TRANSPARENCY_QUERY).matches,
        () => false
    )
}
