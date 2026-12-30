'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { RunOptionDTO } from '@roxcoach/bff/modules/training/types'
import {
    formatBpm,
    formatClock,
    formatKm,
    formatPaceSeconds,
} from '@roxcoach/bff/core/utils/formatters.utils'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { DASH } from '@/modules/activity/constants/track-chart.constants'
import { RUN_LIST_STEP } from '@/modules/compare-runs/constants/compare-runs.constants'
import { dayWithYearLabel } from '@/modules/compare-runs/utils/run-labels.utils'
import { sortRunOptions } from '@/modules/compare-runs/utils/run-options.utils'
import {
    durationSOf,
    paceSPerKmOf,
    positiveOrNull,
} from '@/modules/compare-runs/utils/run-values.utils'

type Props = {
    runs: RunOptionDTO[] | null
    referenceDistanceM: number | null
    excludedId: string | null
    onSelect: (id: string) => void
}

const LOADING_ROWS = ['first', 'second', 'third', 'fourth', 'fifth']

const VALUE_HEADINGS = ['Distance', 'Pace', 'Time', 'Avg HR']

const ROW_GRID =
    'grid grid-cols-[4fr_5.5fr_4.25fr_4.5fr] gap-2 px-4 @min-[32rem]:grid-cols-[minmax(0,1fr)_4rem_5rem_4.25rem_4.25rem] @min-[32rem]:gap-x-3'

const VALUE_ALIGNMENT = 'whitespace-nowrap @min-[32rem]:text-right'

const valuesOf = (run: RunOptionDTO) => [
    { id: 'distance', text: formatKm(positiveOrNull(run.distanceM)) },
    { id: 'pace', text: formatPaceSeconds(paceSPerKmOf(run)) },
    { id: 'time', text: formatClock(durationSOf(run)) },
    { id: 'hr', text: formatBpm(run.avgHr) },
]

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
            <div className="@container overflow-hidden rounded-[var(--radius-surface-inner)] bg-card shadow-soft">
                <div
                    data-testid="run-list-headings"
                    className={cn(
                        ROW_GRID,
                        'border-b border-hairline py-2.5 text-xs text-muted-foreground'
                    )}
                >
                    {VALUE_HEADINGS.map((heading) => (
                        <span
                            key={heading}
                            className={cn(VALUE_ALIGNMENT, '@min-[32rem]:first:col-start-2')}
                        >
                            {heading}
                        </span>
                    ))}
                </div>
                <ul className="divide-y divide-hairline">
                    {options.slice(0, shown).map((run) => (
                        <li key={run.id}>
                            <button
                                type="button"
                                data-testid={`run-option-${run.id}`}
                                className={cn(
                                    ROW_GRID,
                                    'min-h-14 w-full cursor-pointer items-center py-3 text-left outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset'
                                )}
                                onClick={() => onSelect(run.id)}
                            >
                                <span className="col-span-full min-w-0 space-y-0.5 @min-[32rem]:col-span-1">
                                    <span className="block text-sm font-medium break-words">
                                        {run.name}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {dayWithYearLabel(run.localDate)}
                                    </span>
                                </span>
                                {valuesOf(run).map(({ id, text }) => (
                                    <span
                                        key={id}
                                        data-testid={`run-${id}-${run.id}`}
                                        className={cn(VALUE_ALIGNMENT, 'text-sm tabular-nums')}
                                    >
                                        {text ?? DASH}
                                    </span>
                                ))}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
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
