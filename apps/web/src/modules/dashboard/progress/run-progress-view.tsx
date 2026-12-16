'use client'

import dynamic from 'next/dynamic'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { BucketChartCard } from '@/modules/dashboard/progress/bucket-chart-card'
import { ChartCard } from '@/modules/dashboard/progress/chart-card'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'
import {
    bucketLabel,
    bucketRangeLabel,
    emptyRangeText,
    paceSummary,
} from '@/modules/dashboard/progress/progress-utils'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'
import { ProgressHero, ProgressHeroLoading } from '@/modules/dashboard/progress/progress-hero'
import { RecentActivities } from '@/modules/dashboard/progress/recent-activities'
import { HEART_RATE_COLOR } from '@/modules/dashboard/progress/series-styles'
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

function HeartRateCard({ data }: Props) {
    const { buckets, granularity } = data
    const rates = buckets.flatMap((bucket) => bucket.avgHrBpm ?? [])
    const first = rates[0]
    const last = rates.at(-1)
    if (first === undefined || last === undefined) return null

    return (
        <BucketChartCard
            testId="heart-rate-chart"
            title="Average heart rate"
            takeaway={
                rates.length < 2
                    ? `${last} bpm.`
                    : `From ${first} bpm to ${last} bpm, weighted by time.`
            }
            ariaLabel={`Average heart rate per ${granularity}, from ${first} bpm to ${last} bpm.`}
            kind="line"
            color={HEART_RATE_COLOR}
            data={buckets.map((bucket) => ({
                label: bucketLabel(bucket.start, granularity),
                range: bucketRangeLabel(bucket.start, granularity),
                value: bucket.avgHrBpm,
            }))}
            format={(value) => `${value} bpm`}
            formatAxis={String}
            valueName="Heart rate"
        />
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
                        {emptyRangeText(data.range, data.hasSessions)}
                    </p>
                    <RangeTabs testId="run-progress-empty-range" label="Running progress" />
                </div>
            </div>
        )

    return (
        <div data-testid="run-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="lg:col-span-2">
                <ProgressHero data={data} />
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
                <ProgressHeroLoading />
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
