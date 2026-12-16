'use client'

import { useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard/progress/recent-activities'
import { BikeHero, BikeHeroLoading } from '@/modules/dashboard/triathlon/bike-hero'
import { useTriathlonProgress } from '@/modules/dashboard/triathlon/use-triathlon-progress'
import { weekStripWindow } from '@/modules/dashboard/utils'

type Props = {
    range: ProgressRange
    today: string
}

const GRID = 'grid grid-cols-1 gap-4 lg:grid-cols-2'

export function BikeTab({ range, today }: Props) {
    const trpc = useTRPC()
    const progress = useTriathlonProgress(range)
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

    if (progress.data === undefined && progress.isPending) return <BikeTabLoading />
    if (progress.data === undefined) return null

    return (
        <div data-testid="triathlon-bike" className={GRID}>
            <BikeHero buckets={progress.data.buckets} goals={goals.data} />
            <RecentActivities items={calendar.data ?? []} categories={['ride']} />
        </div>
    )
}

export function BikeTabLoading() {
    return (
        <div data-testid="triathlon-bike-loading" aria-busy className={GRID}>
            <BikeHeroLoading />
            <RecentActivitiesLoading categories={['ride']} />
        </div>
    )
}
