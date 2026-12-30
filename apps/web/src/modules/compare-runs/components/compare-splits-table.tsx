import { Skeleton } from '@/components/ui/skeleton'
import { DASH } from '@/modules/activity/constants/track-chart.constants'
import type { ComparedSplits } from '@/modules/compare-runs/utils/compare-splits.utils'
import type { RunLabels } from '@/modules/compare-runs/utils/run-labels.utils'
import { RunMarker } from '@/modules/compare-runs/components/run-marker'

type Props = { splits: ComparedSplits | null; dates: RunLabels | null }

const RUNS = ['first', 'second'] as const

export function CompareSplitsTable({ splits, dates }: Props) {
    return (
        <section aria-label="Splits" className="flex flex-col gap-3">
            <h2 className="display text-3xl">Splits</h2>
            {(splits === null || dates === null) && (
                <Skeleton
                    data-testid="compare-splits-loading"
                    className="h-64 rounded-[var(--radius-surface-inner)]"
                />
            )}
            {splits?.status === 'unavailable' && (
                <p
                    data-testid="compare-splits-unavailable"
                    className="text-sm text-muted-foreground"
                >
                    {splits.message}
                </p>
            )}
            {splits?.status === 'ready' && dates !== null && (
                <div className="rounded-[var(--radius-surface-inner)] bg-card px-4 py-4 shadow-soft sm:px-6">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-hairline text-muted-foreground">
                            <tr data-testid="compare-splits-head">
                                <th scope="col" className="pr-3 pb-3 font-normal">
                                    Km
                                </th>
                                {RUNS.map((run) => (
                                    <th key={run} scope="col" className="pr-3 pb-3 font-normal">
                                        <span className="flex flex-wrap items-center gap-x-2">
                                            <RunMarker run={run} />
                                            {dates[run]}
                                        </span>
                                    </th>
                                ))}
                                <th scope="col" className="pb-3 text-right font-normal">
                                    Difference
                                </th>
                            </tr>
                        </thead>
                        <tbody className="font-mono tabular-nums">
                            {splits.rows.map((row) => (
                                <tr key={row.km} data-testid={`compare-split-${row.km}`}>
                                    <td className="py-1.5 pr-3">{row.km}</td>
                                    <td className="py-1.5 pr-3">{row.first ?? DASH}</td>
                                    <td className="py-1.5 pr-3">{row.second ?? DASH}</td>
                                    <td className="py-1.5 text-right">{row.difference ?? DASH}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}
