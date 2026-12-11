import { coachModelLabel } from '@roxcoach/bff/core/constants/coach-models.constants'

type Props = { from: string; to: string }

export function CoachModelSwitchNote({ from, to }: Props) {
    return (
        <p
            data-testid="coach-model-switch-note"
            className="text-center text-xs text-muted-foreground"
        >
            {coachModelLabel(from)} is not available right now. Answering with {coachModelLabel(to)}
            .
        </p>
    )
}
