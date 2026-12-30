import type { ReactNode } from 'react'
import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { ToneIcon } from '@/components/tone-icon'
import { cn } from '@/lib/utils'
import { KINDS } from '@/modules/calendar/constants/kinds.constants'

type Props = {
    category: ActivityDTO['category']
    title: string
    description: string
    testId: string
    className?: string
    children: ReactNode
}

export function GoalsSection({ category, title, description, testId, className, children }: Props) {
    const { tone, Icon } = KINDS[category]

    return (
        <section
            data-testid={testId}
            className={cn(
                'flex flex-col gap-6 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft md:p-6',
                className
            )}
        >
            <header className="flex items-start gap-3">
                <ToneIcon icon={Icon} tone={tone} />
                <div className="space-y-1">
                    <h2 data-testid={`${testId}-title`} className="type-heading">
                        {title}
                    </h2>
                    <p className="text-sm text-muted-foreground">{description}</p>
                </div>
            </header>
            {children}
        </section>
    )
}
