'use client'

import { useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants/dashboard.constants'
import {
    RunProgressLoading,
    RunProgressView,
} from '@/modules/dashboard-progress/components/run/run-progress-view'
import { useRunProgress } from '@/modules/dashboard-progress/hooks/use-run-progress'
import { weekStripWindow } from '@/modules/dashboard/utils/dashboard.utils'

type Props = {
    range: ProgressRange
    today: string
}

export function RunProgress({ range, today }: Props) {
    const trpc = useTRPC()
    const query = useRunProgress(range)

    // The same window as the recent activity list, so both share one request.
    const calendar = useQuery(
        trpc.training.getCalendar.queryOptions(weekStripWindow(today), {
            staleTime: DASHBOARD_QUERY_STALE_TIME,
        })
    )

    if (query.data === undefined && query.isPending) return <RunProgressLoading />
    if (query.data === undefined) return null

    return <RunProgressView data={query.data} items={calendar.data ?? []} />
}
