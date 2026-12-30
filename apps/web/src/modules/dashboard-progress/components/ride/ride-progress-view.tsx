import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import type { SportProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { CardCell } from '@/modules/dashboard-progress/components/shared/card-grid'
import { EmptyRangeCard } from '@/modules/dashboard-progress/components/shared/empty-range-card'
import {
    HeartRateCard,
    HeartRateCardLoading,
} from '@/modules/dashboard-progress/components/ride/heart-rate-card'
import {
    ProgressHero,
    ProgressHeroLoading,
} from '@/modules/dashboard-progress/components/shared/progress-hero'
import {
    RecentActivities,
    RecentActivitiesLoading,
} from '@/modules/dashboard-progress/components/shared/recent-activities'
import {
    SpeedCard,
    SpeedCardLoading,
} from '@/modules/dashboard-progress/components/ride/speed-card'

type Props = {
    data: SportProgressDTO
    items: CalendarItem[]
}

export function RideProgressView({ data, items }: Props) {
    if (data.totals.sessions === 0)
        return (
            <CardCell width="full">
                <EmptyRangeCard range={data.range} hasSessions={data.hasSessions} sport="ride" />
            </CardCell>
        )

    return (
        <div data-testid="ride-progress" className="contents">
            <CardCell width="half">
                <ProgressHero data={data} sport="ride" />
            </CardCell>
            <CardCell width="third">
                <SpeedCard data={data} />
            </CardCell>
            <CardCell width="third" className="xl:order-last">
                <RecentActivities items={items} categories={['ride']} />
            </CardCell>
            <CardCell width="third">
                <HeartRateCard data={data} />
            </CardCell>
        </div>
    )
}

export function RideProgressLoading() {
    return (
        <div data-testid="ride-progress-loading" aria-busy className="contents">
            <CardCell width="half">
                <ProgressHeroLoading sport="ride" />
            </CardCell>
            <CardCell width="third">
                <SpeedCardLoading />
            </CardCell>
            <CardCell width="third" className="xl:order-last">
                <RecentActivitiesLoading categories={['ride']} />
            </CardCell>
            <CardCell width="third">
                <HeartRateCardLoading />
            </CardCell>
        </div>
    )
}
