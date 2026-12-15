'use client'

import { MULTISPORT_RACE_TYPES, type RaceType } from '@roxcoach/bff/core/constants/race.constants'
import type { WeeklyGoals } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { TriathlonProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { RaceBanner } from '@/modules/dashboard/progress/race-banner'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard/progress/recent-activities'
import { TriathlonHero, TriathlonHeroLoading } from '@/modules/dashboard/progress/triathlon-hero'
import { RACE_TYPE_LABELS } from '@/modules/races/utils'

type Props = {
    data: TriathlonProgressDTO
    // Undefined while the goals load: no goal line and no set goal link yet.
    goals: WeeklyGoals | undefined
    items: CalendarItem[]
    children?: React.ReactNode
}

type SlotProps = {
    children?: React.ReactNode
}

const isMultisport = (raceType: RaceType) =>
    MULTISPORT_RACE_TYPES.some((multisportType) => multisportType === raceType)

export function TriathlonProgressView({ data, goals, items, children }: Props) {
    return (
        <div data-testid="triathlon-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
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
            <FullWidth>{children}</FullWidth>
            <TriathlonHero buckets={data.buckets} goals={goals} />
            <RecentActivities items={items} categories={['run', 'ride']} />
        </div>
    )
}

function FullWidth({ children }: SlotProps) {
    return children === undefined ? null : <div className="lg:col-span-2">{children}</div>
}

export function TriathlonProgressLoading({ children }: SlotProps) {
    return (
        <div
            data-testid="triathlon-progress-loading"
            aria-busy
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
            <FullWidth>{children}</FullWidth>
            <TriathlonHeroLoading />
            <RecentActivitiesLoading categories={['run', 'ride']} />
        </div>
    )
}
