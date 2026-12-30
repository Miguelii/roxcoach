import { cn } from '@/lib/utils'

type Props = {
    title: string
    description: string
    testId: string
    isActive: boolean
    isRotating: boolean
    onSelect: () => void
    onAdvance: () => void
    className?: string
}

export function RotatingCard({
    title,
    description,
    testId,
    isActive,
    isRotating,
    onSelect,
    onAdvance,
    className,
}: Props) {
    return (
        <button
            type="button"
            data-testid={testId}
            aria-pressed={isActive}
            onClick={onSelect}
            className={cn(
                'relative flex flex-col gap-2 px-6 py-6 text-left transition-colors duration-500 ease-spring outline-none focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-ring',
                isActive ? 'bg-card' : 'hover:bg-card/50',
                className
            )}
        >
            {isActive && (
                <span className="absolute inset-x-0 top-0 h-0.5 bg-hairline" aria-hidden="true">
                    <span
                        data-testid={`${testId}-progress`}
                        onAnimationEnd={onAdvance}
                        className={cn('block h-full bg-ink', isRotating && 'landing-progress')}
                    />
                </span>
            )}
            <span className="text-sm font-semibold">{title}</span>
            <span className="text-[13px] leading-[22px] text-muted-foreground">{description}</span>
        </button>
    )
}
