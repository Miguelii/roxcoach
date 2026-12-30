import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

type Props = {
    label: string
    testId: string
    children: ReactNode
    interactive?: boolean
}

const FRAME = 'h-60 w-full min-w-0 shrink-0 grow md:h-72'

// Fixed minimum height so loading never shifts the page, and it grows to fill a taller card; the label tells screen readers the message.
export function ChartFrame({ label, testId, children, interactive = false }: Props) {
    return (
        <div
            role={interactive ? 'group' : 'img'}
            aria-label={label}
            data-testid={testId}
            className={FRAME}
        >
            {children}
        </div>
    )
}

export function ChartFrameSkeleton() {
    return <Skeleton className={FRAME} />
}
