import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'

type Props = {
    period: string
    backLabel?: string
    forwardLabel?: string
    canGoBack: boolean
    canGoForward: boolean
    onBack?: () => void
    onForward?: () => void
}

const STEP_BUTTON =
    'flex size-11 items-center justify-center rounded-full border border-ink/15 transition-colors enabled:hover:bg-muted disabled:opacity-40'

export function StepButtons({
    period,
    backLabel = `Previous ${period}`,
    forwardLabel = `Next ${period}`,
    canGoBack,
    canGoForward,
    onBack,
    onForward,
}: Props) {
    return (
        <div className="flex shrink-0 gap-1">
            <button
                type="button"
                data-testid="hero-previous"
                aria-label={backLabel}
                disabled={!canGoBack}
                onClick={onBack}
                className={STEP_BUTTON}
            >
                <IconChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                data-testid="hero-next"
                aria-label={forwardLabel}
                disabled={!canGoForward}
                onClick={onForward}
                className={STEP_BUTTON}
            >
                <IconChevronRight className="size-5" aria-hidden="true" />
            </button>
        </div>
    )
}
