'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants/dashboard.constants'
import {
    RideProgressLoading,
    RideProgressView,
} from '@/modules/dashboard-progress/components/ride/ride-progress-view'
import { weekStripWindow } from '@/modules/dashboard/utils/dashboard.utils'

type Props = {
    range: ProgressRange
    today: string
}

export function RideProgress({ range, today }: Props) {
    const trpc = useTRPC()
    const query = useQuery(
        trpc.training.getRideProgress.queryOptions(
            { range },
            {
                staleTime: DASHBOARD_QUERY_STALE_TIME,
                placeholderData: keepPreviousData,
                meta: { errorMessage: 'Could not load your cycling progress.' },
            }
        )
    )
    const calendar = useQuery(
        trpc.training.getCalendar.queryOptions(weekStripWindow(today), {
            staleTime: DASHBOARD_QUERY_STALE_TIME,
        })
    )

    if (query.data === undefined && query.isPending) return <RideProgressLoading />
    if (query.data === undefined) return null

    return <RideProgressView data={query.data} items={calendar.data ?? []} />
}
