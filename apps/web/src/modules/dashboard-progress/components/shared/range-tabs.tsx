'use client'

import {
    PROGRESS_RANGES,
    type ProgressRange,
} from '@roxcoach/bff/core/constants/progress.constants'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useProgressRange } from '@/modules/dashboard/hooks/use-progress-range'

type Props = {
    testId: string
    label: string
}

const RANGE_LABELS: Record<ProgressRange, string> = { '3m': '3M', '6m': '6M', '12m': '1Y' }

const asRange = (value: string) => PROGRESS_RANGES.find((range) => range === value)

export function RangeTabs({ testId, label }: Props) {
    const { range, setRange } = useProgressRange()

    return (
        <Tabs
            data-testid={testId}
            value={range}
            onValueChange={(value) => {
                const next = asRange(value)
                if (next !== undefined) void setRange(next)
            }}
            className="w-full shrink-0 sm:w-auto"
        >
            <TabsList
                aria-label={`${label} time range`}
                className="grid h-auto w-full grid-cols-3 sm:w-fit"
            >
                {PROGRESS_RANGES.map((value) => (
                    <TabsTrigger
                        key={value}
                        value={value}
                        data-testid={`${testId}-${value}`}
                        className="h-11 sm:h-9 sm:px-3"
                    >
                        {RANGE_LABELS[value]}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    )
}
