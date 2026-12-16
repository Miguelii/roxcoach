import type { SportProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { BucketChartCard } from '@/modules/dashboard/progress/bucket-chart-card'
import { bucketLabel, bucketRangeLabel } from '@/modules/dashboard/progress/progress-utils'
import { HEART_RATE_COLOR } from '@/modules/dashboard/progress/series-styles'

type Props = {
    data: Pick<SportProgressDTO, 'buckets' | 'granularity'>
}

export function HeartRateCard({ data }: Props) {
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
