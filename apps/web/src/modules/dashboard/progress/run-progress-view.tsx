'use client'

import dynamic from 'next/dynamic'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { ChartCard } from '@/modules/dashboard/progress/chart-card'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import { paceSummary } from '@/modules/dashboard/progress/progress-utils'
import { EmptyRangeCard } from '@/modules/dashboard/progress/empty-range-card'
import { ProgressHero, ProgressHeroLoading } from '@/modules/dashboard/progress/progress-hero'
import { RecentActivities } from '@/modules/dashboard/progress/recent-activities'
import {
    INTENSITY_TITLE,
    TrainingIntensityCard,
} from '@/modules/dashboard/progress/training-intensity-card'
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
        return <EmptyRangeCard range={data.range} hasSessions={data.hasSessions} sport="run" />

    return (
        <div data-testid="run-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
                <ProgressHero data={data} sport="run" />
            </div>
            <div className="empty:hidden lg:col-span-2">
                <TrainingIntensityCard intensity={data.intensity} />
            </div>
            <div className="lg:col-span-2">
                <ZoneCard data={data} />
            </div>
            <PaceCard data={data} />
            <RecentActivities items={items} categories={['run']} />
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
                <ChartCard testId="training-intensity" title={INTENSITY_TITLE} takeaway={null}>
                    <ChartFrameSkeleton />
                </ChartCard>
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
