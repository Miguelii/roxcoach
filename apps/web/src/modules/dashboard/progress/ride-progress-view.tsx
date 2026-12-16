import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { SportProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { EmptyRangeCard } from '@/modules/dashboard/progress/empty-range-card'
import { HeartRateCard } from '@/modules/dashboard/progress/heart-rate-card'
import { ProgressHero, ProgressHeroLoading } from '@/modules/dashboard/progress/progress-hero'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard/progress/recent-activities'
import { SpeedCard, SpeedCardLoading } from '@/modules/dashboard/progress/speed-card'

type Props = {
    data: SportProgressDTO
    items: CalendarItem[]
}

const GRID = 'grid grid-cols-1 gap-4 lg:grid-cols-2'

export function RideProgressView({ data, items }: Props) {
    if (data.totals.sessions === 0)
        return <EmptyRangeCard range={data.range} hasSessions={data.hasSessions} sport="ride" />

    return (
        <div data-testid="ride-progress" className={GRID}>
            <div className="lg:col-span-2">
                <ProgressHero data={data} sport="ride" />
            </div>
            <SpeedCard data={data} />
            <RecentActivities items={items} categories={['ride']} />
            <div className="lg:col-span-2">
                <HeartRateCard data={data} />
            </div>
        </div>
    )
}

export function RideProgressLoading() {
    return (
        <div data-testid="ride-progress-loading" aria-busy className={GRID}>
            <div className="lg:col-span-2">
                <ProgressHeroLoading sport="ride" />
            </div>
            <SpeedCardLoading />
            <RecentActivitiesLoading categories={['ride']} />
        </div>
    )
}
