import { formatSpeed } from '@roxcoach/bff/core/utils/formatters.utils'
import type { SportProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { BucketChartCard } from '@/modules/dashboard-progress/components/shared/bucket-chart-card'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrameSkeleton } from '@/modules/dashboard-progress/components/shared/chart-frame'
import {
    bucketLabel,
    bucketRangeLabel,
    speedSummary,
} from '@/modules/dashboard-progress/utils/progress.utils'
import { PACE_COLOR } from '@/modules/dashboard-progress/constants/series-styles.constants'

type Props = {
    data: SportProgressDTO
}

const TEST_ID = 'speed-chart'
const TITLE = 'Average speed'
const SECONDS_PER_HOUR = 3600
const KMH_PER_MPS = 3.6

const speedKmh = ({ distanceKm, movingTimeS, sessions }: SportProgressDTO['buckets'][number]) =>
    sessions === 0 ? null : distanceKm / (movingTimeS / SECONDS_PER_HOUR)

export function SpeedCard({ data }: Props) {
    const { buckets, granularity, range, totals } = data
    const summary = speedSummary(totals, range)

    return (
        <BucketChartCard
            testId={TEST_ID}
            title={TITLE}
            takeaway={summary}
            ariaLabel={summary}
            kind="line"
            color={PACE_COLOR}
            data={buckets.map((bucket) => ({
                label: bucketLabel(bucket.start, granularity),
                range: bucketRangeLabel(bucket.start, granularity),
                value: speedKmh(bucket),
            }))}
            format={(value) => formatSpeed(value / KMH_PER_MPS) ?? '-'}
            formatAxis={String}
            valueName="Speed"
        />
    )
}

export function SpeedCardLoading() {
    return (
        <ChartCard testId={TEST_ID} title={TITLE} takeaway={null}>
            <ChartFrameSkeleton />
        </ChartCard>
    )
}
