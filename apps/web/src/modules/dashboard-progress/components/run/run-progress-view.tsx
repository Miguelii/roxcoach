'use client'

import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { CardCell } from '@/modules/dashboard-progress/components/shared/card-grid'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrameSkeleton } from '@/modules/dashboard-progress/components/shared/chart-frame'
import { EmptyRangeCard } from '@/modules/dashboard-progress/components/shared/empty-range-card'
import {
    ProgressHero,
    ProgressHeroLoading,
} from '@/modules/dashboard-progress/components/shared/progress-hero'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard-progress/components/shared/recent-activities'
import {
    PACE_TITLE,
    RunTypePaceCard,
} from '@/modules/dashboard-progress/components/run/run-type-pace-card'
import {
    INTENSITY_TITLE,
    TrainingIntensityCard,
} from '@/modules/dashboard-progress/components/run/training-intensity-card'
import { ZONE_TITLE, ZoneCard } from '@/modules/dashboard-progress/components/run/zone-card'

type Props = {
    data: RunProgressDTO
    items: CalendarItem[]
}

export function RunProgressView({ data, items }: Props) {
    if (data.kpis.runs === 0)
        return (
            <CardCell width="full">
                <EmptyRangeCard range={data.range} hasSessions={data.hasSessions} sport="run" />
            </CardCell>
        )

    return (
        <div data-testid="run-progress" className="contents">
            <CardCell width="half">
                <ProgressHero data={data} sport="run" />
            </CardCell>
            <CardCell width="half">
                <TrainingIntensityCard intensity={data.intensity} />
            </CardCell>
            <CardCell width="half">
                <ZoneCard data={data} />
            </CardCell>
            <CardCell width="pair">
                <RunTypePaceCard data={data} />
            </CardCell>
            <CardCell width="pair">
                <RecentActivities items={items} categories={['run']} />
            </CardCell>
        </div>
    )
}

export function RunProgressLoading() {
    return (
        <div data-testid="run-progress-loading" aria-busy className="contents">
            <CardCell width="half">
                <ProgressHeroLoading sport="run" />
            </CardCell>
            <CardCell width="half">
                <ChartCard testId="training-intensity" title={INTENSITY_TITLE} takeaway={null}>
                    <ChartFrameSkeleton />
                </ChartCard>
            </CardCell>
            <CardCell width="half">
                <ChartCard testId="zone-chart" title={ZONE_TITLE} takeaway={null}>
                    <ChartFrameSkeleton />
                </ChartCard>
            </CardCell>
            <CardCell width="pair">
                <ChartCard testId="pace-chart" title={PACE_TITLE} takeaway={null}>
                    <ChartFrameSkeleton />
                </ChartCard>
            </CardCell>
            <CardCell width="pair">
                <RecentActivitiesLoading categories={['run']} />
            </CardCell>
        </div>
    )
}
