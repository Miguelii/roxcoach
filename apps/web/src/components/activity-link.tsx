'use client'

import Link from 'next/link'
import { useState, type ComponentProps } from 'react'

export type ActivityPrefetch = 'viewport' | 'intent'

type Props = Omit<
    ComponentProps<typeof Link>,
    'href' | 'prefetch' | 'onMouseEnter' | 'onTouchStart' | 'onFocus'
> & {
    activityId: string
    prefetchOn: ActivityPrefetch
}

// The activity page keeps its content in the router cache for 5 minutes, so a full prefetch makes
// the click instant. Each full prefetch is a server render, so a view that shows many links at once
// (the month grid) prefetches a link only once it is pointed at, focused or touched; until then it
// only shares the route's App Shell prefetch.
export function ActivityLink({ activityId, prefetchOn, ...props }: Props) {
    const [intent, setIntent] = useState(false)
    const full = prefetchOn === 'viewport' || intent
    const showIntent = () => setIntent(true)

    return (
        <Link
            {...props}
            href={`/activities/${activityId}`}
            prefetch={full ? true : 'auto'}
            data-prefetch={full ? 'full' : 'auto'}
            onMouseEnter={showIntent}
            onTouchStart={showIntent}
            onFocus={showIntent}
        />
    )
}
