import type { SportProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { BucketChartCard } from '@/modules/dashboard-progress/components/shared/bucket-chart-card'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrameSkeleton } from '@/modules/dashboard-progress/components/shared/chart-frame'
import { bucketLabel, bucketRangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import { HEART_RATE_COLOR } from '@/modules/dashboard-progress/constants/series-styles.constants'

type Props = {
    data: Pick<SportProgressDTO, 'buckets' | 'granularity'>
}

const TEST_ID = 'heart-rate-chart'
const TITLE = 'Average heart rate'

export function HeartRateCard({ data }: Props) {
    const { buckets, granularity } = data
    const rates = buckets.flatMap((bucket) => bucket.avgHrBpm ?? [])
    const first = rates[0]
    const last = rates.at(-1)
    if (first === undefined || last === undefined) return null

    return (
        <BucketChartCard
            testId={TEST_ID}
            title={TITLE}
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

export function HeartRateCardLoading() {
    return (
        <ChartCard testId={TEST_ID} title={TITLE} takeaway={null}>
            <ChartFrameSkeleton />
        </ChartCard>
    )
}
