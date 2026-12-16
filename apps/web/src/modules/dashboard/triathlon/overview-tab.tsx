'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { RunSummary } from '@/modules/dashboard/progress/run-summary'
import { RunSummaryCardLoading } from '@/modules/dashboard/progress/run-summary-card'
import { TriathlonProgress } from '@/modules/dashboard/progress/triathlon-progress'
import { TriathlonProgressLoading } from '@/modules/dashboard/progress/triathlon-progress-view'
import { WeekStrip } from '@/modules/dashboard/week-strip'
import { WeekStripLoading } from '@/modules/dashboard/week-strip-view'
import { WeeklyGoalsCard } from '@/modules/dashboard/weekly-goals-card'
import { WeeklyGoalsCardLoading } from '@/modules/dashboard/weekly-goals-card-view'

type Props = {
    range: ProgressRange
    today: string
    onOpenRun: () => void
}

const OVERVIEW = 'space-y-4'

export function OverviewTab({ range, today, onOpenRun }: Props) {
    return (
        <div data-testid="triathlon-overview">
            <TriathlonProgress range={range} today={today}>
                <div data-testid="dashboard-overview" className={OVERVIEW}>
                    <WeekStrip today={today} mode="triathlon" />
                    <WeeklyGoalsCard today={today} mode="triathlon" />
                    <RunSummary range={range} onOpenRun={onOpenRun} />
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
                <RunSummaryCardLoading />
            </div>
        </TriathlonProgressLoading>
    )
}
