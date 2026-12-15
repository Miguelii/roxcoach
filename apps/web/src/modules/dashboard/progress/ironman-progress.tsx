'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants'
import {
    IronmanProgressLoading,
    IronmanProgressView,
} from '@/modules/dashboard/progress/ironman-progress-view'
import { weekStripWindow } from '@/modules/dashboard/utils'

type Props = {
    range: ProgressRange
    today: string
}

export function IronmanProgress({ range, today }: Props) {
    const trpc = useTRPC()
    const query = useQuery(
        trpc.training.getTriathlonProgress.queryOptions(
            { range },
            {
                staleTime: DASHBOARD_QUERY_STALE_TIME,
                placeholderData: keepPreviousData,
                meta: { errorMessage: 'Could not load your training progress.' },
            }
        )
    )

    // The same queries as the week strip and the goals card, so they share one request each.
    const calendar = useQuery(
        trpc.training.getCalendar.queryOptions(weekStripWindow(today), {
            staleTime: DASHBOARD_QUERY_STALE_TIME,
        })
    )
    const goals = useQuery(
        trpc.athlete.getWeeklyGoals.queryOptions(undefined, {
            meta: { errorMessage: "Could not load this week's goals." },
        })
    )

    if (query.data === undefined && query.isPending) return <IronmanProgressLoading />
    if (query.data === undefined) return null

    return <IronmanProgressView data={query.data} goals={goals.data} items={calendar.data ?? []} />
}
