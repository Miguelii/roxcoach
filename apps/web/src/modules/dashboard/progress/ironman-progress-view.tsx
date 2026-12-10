'use client'

import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { IronmanProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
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
    items: CalendarItem[]
}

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

export function IronmanProgressLoading() {
    return (
        <div data-testid="ironman-progress-loading" aria-busy className="space-y-4">
            <IronmanHeroLoading />
            <RecentActivitiesLoading />
        </div>
    )
}
