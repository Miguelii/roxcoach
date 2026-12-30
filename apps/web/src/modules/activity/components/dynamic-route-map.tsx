'use client'

import dynamic from 'next/dynamic'
import { Skeleton } from '@/components/ui/skeleton'

// MapLibre needs the browser (WebGL, window), so the map is loaded on the client only.
export const DynamicRouteMap = dynamic(
    () =>
        import('@/modules/activity/components/run-route-map').then((module) => module.RunRouteMap),
    { ssr: false, loading: () => <Skeleton className="size-full" /> }
)
