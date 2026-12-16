'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import { activityDurationS } from '@roxcoach/bff/core/utils/activity-time.utils'
import {
    formatDuration,
    formatKm,
    formatPaceSeconds,
} from '@roxcoach/bff/core/utils/formatters.utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DASH } from '@/modules/activity/track-chart-config'
import { RUN_LIST_STEP } from '@/modules/compare-runs/constants'
import { dayWithYearLabel } from '@/modules/compare-runs/run-labels'
import { sortRunOptions } from '@/modules/compare-runs/run-options'
import { paceSPerKmOf, positiveOrNull } from '@/modules/compare-runs/run-values'

type Props = {
    runs: RunOptionDTO[] | null
    referenceDistanceM: number | null
    excludedId: string | null
    onSelect: (id: string) => void
}

const LOADING_ROWS = ['first', 'second', 'third', 'fourth', 'fifth']

const dateAndDurationOf = (run: RunOptionDTO) =>
    [dayWithYearLabel(run.localDate), formatDuration(activityDurationS(run))]
        .filter((part) => part !== null)
        .join(', ')

export function RunList({ runs, referenceDistanceM, excludedId, onSelect }: Props) {
    const [shown, setShown] = useState(RUN_LIST_STEP)

    if (runs === null)
        return (
            <div data-testid="run-list-loading" aria-busy className="space-y-3">
                {LOADING_ROWS.map((row) => (
                    <Skeleton key={row} className="h-14 rounded-[var(--radius-surface-inner)]" />
                ))}
            </div>
        )

    const options = sortRunOptions(runs, referenceDistanceM, excludedId)
    if (options.length === 0)
        return (
            <p data-testid="run-list-empty" className="text-sm text-muted-foreground">
                You need another run to compare. Upload one or{' '}
                <Link
                    href="/integrations"
                    data-testid="run-list-integrations"
                    className="text-ink underline underline-offset-4"
                >
                    sync an integration
                </Link>
                .
            </p>
        )

    return (
        <div data-testid="run-list" className="space-y-3">
            <p data-testid="run-list-order" className="text-sm text-muted-foreground">
                {referenceDistanceM === null
                    ? 'Most recent first.'
                    : `Closest distance to ${formatKm(referenceDistanceM)} first.`}
            </p>
            <ul className="divide-y divide-hairline rounded-[var(--radius-surface-inner)] bg-card px-4 shadow-soft">
                {options.slice(0, shown).map((run) => (
                    <li key={run.id}>
                        <button
                            type="button"
                            data-testid={`run-option-${run.id}`}
                            className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                            onClick={() => onSelect(run.id)}
                        >
                            <span className="min-w-0 flex-1 space-y-0.5">
                                <span className="block text-sm font-medium break-words">
                                    {run.name}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                    {dateAndDurationOf(run)}
                                </span>
                            </span>
                            <span className="shrink-0 text-right tabular-nums">
                                <span className="display block text-lg">
                                    {formatKm(positiveOrNull(run.distanceM)) ?? DASH}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                    {formatPaceSeconds(paceSPerKmOf(run)) ?? DASH}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            {options.length > shown && (
                <Button
                    type="button"
                    variant="outline"
                    data-testid="run-list-more"
                    className="md:h-11"
                    onClick={() => setShown((count) => count + RUN_LIST_STEP)}
                >
                    Show more
                </Button>
            )}
        </div>
    )
}
