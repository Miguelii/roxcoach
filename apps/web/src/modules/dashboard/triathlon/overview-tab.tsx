'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { TriathlonProgress } from '@/modules/dashboard/progress/triathlon-progress'
import { TriathlonProgressLoading } from '@/modules/dashboard/progress/triathlon-progress-view'
import { WeekStrip } from '@/modules/dashboard/week-strip'
import { WeekStripLoading } from '@/modules/dashboard/week-strip-view'
import { WeeklyGoalsCard } from '@/modules/dashboard/weekly-goals-card'
import { WeeklyGoalsCardLoading } from '@/modules/dashboard/weekly-goals-card-view'

type Props = {
    range: ProgressRange
    today: string
}

const OVERVIEW = 'space-y-4'

export function OverviewTab({ range, today }: Props) {
    return (
        <div data-testid="triathlon-overview">
            <TriathlonProgress range={range} today={today}>
                <div data-testid="dashboard-overview" className={OVERVIEW}>
                    <WeekStrip today={today} mode="triathlon" />
                    <WeeklyGoalsCard today={today} mode="triathlon" />
                </div>
            </TriathlonProgress>
        </div>
    )
}

export function OverviewTabLoading() {
    return (
        <TriathlonProgressLoading>
            <div data-testid="dashboard-overview" className={OVERVIEW}>
                <WeekStripLoading mode="triathlon" />
                <WeeklyGoalsCardLoading />
            </div>
        </TriathlonProgressLoading>
    )
}
