import { ROLLING_WEEKS } from '@roxcoach/bff/core/constants/progress.constants'
import type { RunProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { dateRangeLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import {
    RunSummaryRows,
    RunSummaryRowsLoading,
} from '@/modules/dashboard-progress/components/run/run-summary-rows'

type Props = {
    data: RunProgressDTO
    onOpenRun: () => void
}

type ShellProps = {
    testId: string
    busy?: boolean
    children: React.ReactNode
}

const TITLE = `Running, last ${ROLLING_WEEKS} weeks`
const FOOTER =
    'flex flex-col gap-4 @min-[26rem]:flex-row @min-[26rem]:items-center @min-[26rem]:justify-between'

export function RunSummaryCard({ data, onOpenRun }: Props) {
    if (!data.hasSessions)
        return (
            <Shell testId="run-summary">
                <p data-testid="run-summary-empty" className="text-sm text-muted-foreground">
                    Upload a run to see your running progress.
                </p>
            </Shell>
        )

    const { recent } = data.volume

    return (
        <Shell testId="run-summary">
            <h2
                data-testid="run-summary-heading"
                className="eyebrow flex w-fit text-muted-foreground"
            >
                <span>
                    {TITLE} ·{' '}
                    <span data-testid="run-summary-period">
                        {dateRangeLabel(recent.from, recent.to)}
                    </span>
                </span>
            </h2>
            <RunSummaryRows
                volume={data.volume}
                zoneComparison={data.zoneComparison}
                runTypes={data.runTypePaces}
            />
            <div className={FOOTER}>
                <Button
                    variant="outline"
                    data-testid="run-summary-open"
                    onClick={onOpenRun}
                    className="h-11 w-full @min-[26rem]:ml-auto @min-[26rem]:w-auto md:h-11"
                >
                    See your running
                </Button>
            </div>
        </Shell>
    )
}

export function RunSummaryCardLoading() {
    return (
        <Shell testId="run-summary-loading" busy>
            <h2 className="eyebrow flex w-fit text-muted-foreground">{TITLE}</h2>
            <RunSummaryRowsLoading />
            <div className={FOOTER}>
                <Skeleton className="h-4 w-64 max-w-full" />
                <Skeleton className="h-11 w-full @min-[26rem]:w-32" />
            </div>
        </Shell>
    )
}

function Shell({ testId, busy = false, children }: ShellProps) {
    return (
        <section
            data-testid={testId}
            aria-label="Running progress"
            aria-busy={busy}
            className="@container space-y-4 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft"
        >
            {children}
        </section>
    )
}
