'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { RunProgress } from '@/modules/dashboard/progress/run-progress'
import { RunProgressLoading } from '@/modules/dashboard/progress/run-progress-view'

type Props = {
    range: ProgressRange
    today: string
}

export function RunTab({ range, today }: Props) {
    return (
        <div data-testid="triathlon-run">
            <RunProgress range={range} today={today} variant="tab" />
        </div>
    )
}

export function RunTabLoading() {
    return <RunProgressLoading variant="tab" />
}
