'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import type { BucketPoint } from '@/modules/dashboard-progress/components/shared/bucket-chart'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrame } from '@/modules/dashboard-progress/components/shared/chart-frame'

type Props = {
    testId: string
    title: string
    takeaway: string
    ariaLabel: string
    kind: 'bar' | 'line'
    color: string
    data: BucketPoint[]
    format: (value: number) => string
    formatAxis: (value: number) => string
    valueName: string
    action?: ReactNode
}

const BucketChart = dynamic(
    () =>
        import('@/modules/dashboard-progress/components/shared/bucket-chart').then(
            (module) => module.BucketChart
        ),
    { ssr: false, loading: () => <Skeleton className="h-full w-full" /> }
)

export function BucketChartCard({
    testId,
    title,
    takeaway,
    ariaLabel,
    kind,
    color,
    data,
    format,
    formatAxis,
    valueName,
    action,
}: Props) {
    return (
        <ChartCard testId={testId} title={title} takeaway={takeaway} action={action}>
            <ChartFrame testId={`${testId}-figure`} label={ariaLabel}>
                <BucketChart
                    kind={kind}
                    data={data}
                    color={color}
                    format={format}
                    formatAxis={formatAxis}
                    name={valueName}
                />
            </ChartFrame>
        </ChartCard>
    )
}
