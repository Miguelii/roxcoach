'use client'

import { useRouter } from 'next/navigation'

// Activity pages stay in the router cache for 5 minutes once visited or prefetched (`'use cache:
// private'` on the page), so whatever changes what they show drops that cache. The refresh also
// re-renders the current page from the server.
export function useRefreshActivityPages() {
    const router = useRouter()
    return () => router.refresh()
}
