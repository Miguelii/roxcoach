'use client'

import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    RunSummaryCard,
    RunSummaryCardLoading,
} from '@/modules/dashboard/progress/run-summary-card'
import { useRunProgress } from '@/modules/dashboard/progress/use-run-progress'

type Props = {
    range: ProgressRange
    onOpenRun: () => void
}

export function RunSummary({ range, onOpenRun }: Props) {
    const query = useRunProgress(range)

    if (query.data === undefined) return query.isPending ? <RunSummaryCardLoading /> : null

    return <RunSummaryCard data={query.data} onOpenRun={onOpenRun} />
}
