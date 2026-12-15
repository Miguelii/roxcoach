'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard/progress/recent-activities'
import { TriathlonHero, TriathlonHeroLoading } from '@/modules/dashboard/progress/triathlon-hero'
import { useTriathlonProgress } from '@/modules/dashboard/progress/triathlon-progress'

type Props = {
    range: ProgressRange
    today: string
}

const GRID = 'grid grid-cols-1 gap-4 lg:grid-cols-2'

export function BikeTab({ range, today }: Props) {
    const { progress, calendar, goals } = useTriathlonProgress(range, today)

    if (progress.data === undefined && progress.isPending) return <BikeTabLoading />
    if (progress.data === undefined) return null

    return (
        <div data-testid="triathlon-bike" className={GRID}>
            <TriathlonHero buckets={progress.data.buckets} goals={goals.data} sport="ride" />
            <RecentActivities items={calendar.data ?? []} categories={['ride']} />
        </div>
    )
}

export function BikeTabLoading() {
    return (
        <div data-testid="triathlon-bike-loading" aria-busy className={GRID}>
            <TriathlonHeroLoading sport="ride" />
            <RecentActivitiesLoading categories={['ride']} />
        </div>
    )
}
