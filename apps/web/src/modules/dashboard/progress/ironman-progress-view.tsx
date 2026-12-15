'use client'

import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { TriathlonProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { IronmanHero, IronmanHeroLoading } from '@/modules/dashboard/progress/ironman-hero'
import { MULTISPORT_RACE_TYPES, type RaceType } from '@roxcoach/bff/core/constants/race.constants'
import { RaceBanner } from '@/modules/dashboard/progress/race-banner'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard/progress/recent-activities'
import { RACE_TYPE_LABELS } from '@/modules/races/utils'

const isMultisport = (raceType: RaceType) =>
    MULTISPORT_RACE_TYPES.some((multisportType) => multisportType === raceType)

type Props = {
    data: TriathlonProgressDTO
    // Undefined while the goals load: no goal line and no set goal link yet.
    goals: WeeklyGoals | undefined
    items: CalendarItem[]
}

export function IronmanProgressView({ data, goals, items }: Props) {
    return (
        <div data-testid="ironman-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.nextRace === null ? null : (
                <div className="lg:col-span-2">
                    <RaceBanner
                        race={
                            isMultisport(data.nextRace.raceType)
                                ? {
                                      ...data.nextRace,
                                      racePaceSPerKm: null,
                                      typeLabel: RACE_TYPE_LABELS[data.nextRace.raceType],
                                  }
                                : data.nextRace
                        }
                    />
                </div>
            )}
            <IronmanHero buckets={data.buckets} goals={goals} />
            <RecentActivities items={items} categories={['run', 'ride']} />
        </div>
    )
}

export function IronmanProgressLoading() {
    return (
        <div
            data-testid="ironman-progress-loading"
            aria-busy
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
            <IronmanHeroLoading />
            <RecentActivitiesLoading />
        </div>
    )
}
