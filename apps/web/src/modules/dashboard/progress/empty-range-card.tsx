import type { EnduranceSport, ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { emptyRangeText } from '@/modules/dashboard/progress/progress-utils'
import { RangeTabs } from '@/modules/dashboard/progress/range-tabs'

type Props = {
    range: ProgressRange
    hasSessions: boolean
    sport: EnduranceSport
}

const RANGE_LABELS: Record<EnduranceSport, string> = {
    run: 'Running progress',
    ride: 'Cycling progress',
}

export function EmptyRangeCard({ range, hasSessions, sport }: Props) {
    return (
        <div className="flex flex-col gap-3 rounded-[var(--radius-surface)] shadow-soft bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
            <p data-testid={`${sport}-progress-empty`} className="text-sm text-muted-foreground">
                {emptyRangeText(range, hasSessions, sport)}
            </p>
            <RangeTabs testId={`${sport}-progress-empty-range`} label={RANGE_LABELS[sport]} />
        </div>
    )
}
