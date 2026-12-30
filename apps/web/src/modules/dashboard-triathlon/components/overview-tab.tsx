'use client'

import { useQuery } from '@tanstack/react-query'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { useTRPC } from '@/lib/trpc'
import { DASHBOARD_QUERY_STALE_TIME } from '@/modules/dashboard/constants/dashboard.constants'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard-progress/components/shared/recent-activities'
import {
    HeartRateZonesCard,
    HeartRateZonesCardLoading,
} from '@/modules/dashboard-progress/components/shared/heart-rate-zones-card'
import {
    RunSummaryCard,
    RunSummaryCardLoading,
} from '@/modules/dashboard-progress/components/run/run-summary-card'
import { useRunProgress } from '@/modules/dashboard-progress/hooks/use-run-progress'
import { NextRace } from '@/modules/dashboard-triathlon/components/next-race'
import { weekStripWindow } from '@/modules/dashboard/utils/dashboard.utils'
import { WeekStrip } from '@/modules/dashboard/components/week-strip'
import { WeekStripLoading } from '@/modules/dashboard/components/week-strip-view'
import { WeeklyGoalsCard } from '@/modules/dashboard/components/weekly-goals-card'
import { WeeklyGoalsCardLoading } from '@/modules/dashboard/components/weekly-goals-card-view'

type Props = {
    range: ProgressRange
    today: string
    onOpenRun: () => void
}

type PairProps = {
    children: React.ReactNode
}

const OVERVIEW = 'space-y-4'
const CATEGORIES = ['run', 'ride'] as const

export function OverviewTab({ range, today, onOpenRun }: Props) {
    const trpc = useTRPC()
    const nextRace = useQuery(
        trpc.training.getNextRace.queryOptions(undefined, {
            staleTime: DASHBOARD_QUERY_STALE_TIME,
            meta: { errorMessage: 'Could not load your next event.' },
        })
    )
    const calendar = useQuery(
        trpc.training.getCalendar.queryOptions(weekStripWindow(today), {
            staleTime: DASHBOARD_QUERY_STALE_TIME,
        })
    )
    const runProgress = useRunProgress(range)
    const runProgressData = runProgress.data
    const runSummary =
        runProgressData === undefined ? (
            runProgress.isPending ? (
                <RunSummaryCardLoading />
            ) : null
        ) : (
            <RunSummaryCard data={runProgressData} onOpenRun={onOpenRun} />
        )
    const heartRateZones =
        runProgressData === undefined ? (
            runProgress.isPending ? (
                <HeartRateZonesCardLoading />
            ) : null
        ) : (
            <HeartRateZonesCard zoneBounds={runProgressData.zoneBounds} />
        )

    return (
        <div data-testid="triathlon-overview" className={OVERVIEW}>
            {nextRace.data ? <NextRace race={nextRace.data} /> : null}
            <WeekStrip today={today} mode="triathlon" />
            <Pair>
                <WeeklyGoalsCard today={today} mode="triathlon" />
                {runSummary}
            </Pair>
            {heartRateZones}
            {calendar.data === undefined && calendar.isPending ? (
                <RecentActivitiesLoading categories={CATEGORIES} />
            ) : (
                <RecentActivities items={calendar.data ?? []} categories={CATEGORIES} />
            )}
        </div>
    )
}

export function OverviewTabLoading() {
    return (
        <div data-testid="triathlon-overview-loading" aria-busy className={OVERVIEW}>
            <WeekStripLoading mode="triathlon" />
            <Pair>
                <WeeklyGoalsCardLoading />
                <RunSummaryCardLoading />
            </Pair>
            <HeartRateZonesCardLoading />
            <RecentActivitiesLoading categories={CATEGORIES} />
        </div>
    )
}

// Flex and not a grid: a card that failed to load leaves no gap, the other one takes the full row.
function Pair({ children }: PairProps) {
    return (
        <div
            data-testid="overview-pair"
            className="flex flex-col gap-4 lg:flex-row lg:*:min-w-0 lg:*:flex-1"
        >
            {children}
        </div>
    )
}
