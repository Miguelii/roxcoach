'use client'

import type { WeeklyGoals } from '@/_bff/core/constants/weekly-goals.constants'
import type { CalendarItem } from '@/_bff/modules/training/types'
import type { IronmanProgressDTO } from '@/_bff/modules/training/types/progress'
import { IronmanHero, IronmanHeroLoading } from '@/modules/dashboard/progress/ironman-hero'
import { RaceBanner } from '@/modules/dashboard/progress/race-banner'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard/progress/recent-activities'
import { RACE_TYPE_LABELS } from '@/modules/races/utils'

type Props = {
    data: IronmanProgressDTO
    // Undefined while the goals load: no goal line and no set goal link yet.
    goals: WeeklyGoals | undefined
    // The last weeks of activities, for the feed.
    items: CalendarItem[]
}

// The Ironman mode of the dashboard: the next multisport race, run, bike and strength volume per
// week against the weekly goals, then the latest runs and rides.
export function IronmanProgressView({ data, goals, items }: Props) {
    return (
        <div data-testid="ironman-progress" className="space-y-4">
            {data.nextRace === null ? null : (
                <RaceBanner
                    race={{ ...data.nextRace, typeLabel: RACE_TYPE_LABELS[data.nextRace.raceType] }}
                />
            )}
            <IronmanHero buckets={data.buckets} goals={goals} />
            <RecentActivities items={items} categories={['run', 'ride']} />
        </div>
    )
}

/** The Ironman layout while the series loads: the headline with its tabs and the feed frame. */
export function IronmanProgressLoading() {
    return (
        <div data-testid="ironman-progress-loading" aria-busy className="space-y-4">
            <IronmanHeroLoading />
            <RecentActivitiesLoading />
        </div>
    )
}
