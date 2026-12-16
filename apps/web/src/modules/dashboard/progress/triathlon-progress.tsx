'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants'
import {
    TriathlonProgressLoading,
    TriathlonProgressView,
} from '@/modules/dashboard/progress/triathlon-progress-view'
import { weekStripWindow } from '@/modules/dashboard/utils'

type Props = {
    range: ProgressRange
    today: string
    children?: React.ReactNode
}

// The same calendar and goals queries as the week strip and the goals card, so they share one
// request each.
export function useTriathlonProgress(range: ProgressRange, today: string) {
    const trpc = useTRPC()
    const progress = useQuery(
        trpc.training.getTriathlonProgress.queryOptions(
            { range },
            {
                staleTime: DASHBOARD_QUERY_STALE_TIME,
                placeholderData: keepPreviousData,
                meta: { errorMessage: 'Could not load your training progress.' },
            }
        )
    )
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
    return { progress, calendar, goals }
}

export function TriathlonProgress({ range, today, children }: Props) {
    const { progress, calendar, goals } = useTriathlonProgress(range, today)

    if (progress.data === undefined && progress.isPending)
        return <TriathlonProgressLoading>{children}</TriathlonProgressLoading>
    if (progress.data === undefined) return children

    return (
        <TriathlonProgressView data={progress.data} goals={goals.data} items={calendar.data ?? []}>
            {children}
        </TriathlonProgressView>
    )
}
