'use client'

import dynamic from 'next/dynamic'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ChartCard } from '@/modules/dashboard/progress/chart-card'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import { emptyRangeText, paceSummary } from '@/modules/dashboard/progress/progress-utils'
import { HeartRateCard } from '@/modules/dashboard/progress/heart-rate-card'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'
import { ProgressHero, ProgressHeroLoading } from '@/modules/dashboard/progress/progress-hero'
import { RecentActivities } from '@/modules/dashboard/progress/recent-activities'
import { ZONE_TITLE, ZoneCard } from '@/modules/dashboard/progress/zone-card'

type Props = {
    data: RunProgressDTO
}

type ViewProps = Props & {
    items: CalendarItem[]
}

const ChartSkeleton = () => <Skeleton className="h-full w-full" />

const PaceChart = dynamic(
    () => import('@/modules/dashboard/progress/pace-chart').then((module) => module.PaceChart),
    { ssr: false, loading: ChartSkeleton }
)
const PACE_TITLE = 'Pace trend'
function PaceCard({ data }: Props) {
    const { buckets, granularity, goal, range, kpis } = data
    const summary = paceSummary(kpis.avgPaceSecPerKm, range)

    return (
        <ChartCard
            testId="pace-chart"
            title={PACE_TITLE}
            takeaway={summary}
            footnote="Faster is up."
        >
            <ChartFrame testId="pace-chart-figure" label={summary}>
                <PaceChart buckets={buckets} goal={goal} granularity={granularity} />
            </ChartFrame>
        </ChartCard>
    )
}

export function RunProgressView({ data, items }: ViewProps) {
    if (data.kpis.runs === 0)
        return (
            <div
                data-testid="run-progress-empty-wrap"
                className="grid grid-cols-1 gap-4 lg:grid-cols-2"
            >
                <div className="flex flex-col gap-3 rounded-[var(--radius-surface)] shadow-soft bg-card p-5 sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
                    <p data-testid="run-progress-empty" className="text-sm text-muted-foreground">
                        {emptyRangeText(data.range, data.hasSessions, 'run')}
                    </p>
                    <RangeTabs testId="run-progress-empty-range" label="Running progress" />
                </div>
            </div>
        )

    return (
        <div data-testid="run-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
                <ProgressHero data={data} sport="run" />
            </div>
            <div className="lg:col-span-2">
                <ZoneCard data={data} />
            </div>
            <PaceCard data={data} />
            <RecentActivities items={items} categories={['run']} />
            <div className="lg:col-span-2">
                <HeartRateCard data={data} />
            </div>
        </div>
    )
}

export function RunProgressLoading() {
    return (
        <div
            data-testid="run-progress-loading"
            aria-busy
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
            <div className="lg:col-span-2">
                <ProgressHeroLoading sport="run" />
            </div>
            <div className="lg:col-span-2">
                <ChartCard testId="zone-chart" title={ZONE_TITLE} takeaway={null}>
                    <ChartFrameSkeleton />
                </ChartCard>
            </div>
            <ChartCard testId="pace-chart" title={PACE_TITLE} takeaway={null}>
                <ChartFrameSkeleton />
            </ChartCard>
        </div>
    )
}
