import type { EnduranceSport, ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import { emptyRangeText } from '@/modules/dashboard-progress/utils/progress.utils'

type Props = {
    range: ProgressRange
    hasSessions: boolean
    sport: EnduranceSport
}

export function EmptyRangeCard({ range, hasSessions, sport }: Props) {
    return (
        <div className="rounded-[var(--radius-surface)] shadow-soft bg-card p-5">
            <p data-testid={`${sport}-progress-empty`} className="text-sm text-muted-foreground">
                {emptyRangeText(range, hasSessions, sport)}
            </p>
        </div>
    )
}
