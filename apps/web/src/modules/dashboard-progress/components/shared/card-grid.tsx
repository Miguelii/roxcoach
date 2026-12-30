import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type CardWidth = 'full' | 'half' | 'pair' | 'third'

type GridProps = {
    testId?: string
    children: ReactNode
}

type CellProps = {
    width: CardWidth
    className?: string
    children: ReactNode
}

// Each basis is under its share of the row so the gaps fit, and the cells grow to fill what is left.
const WIDTHS: Record<CardWidth, string> = {
    full: 'basis-full',
    half: 'basis-full xl:basis-5/12',
    pair: 'basis-full lg:basis-5/12',
    third: 'basis-full lg:basis-5/12 xl:basis-1/4',
}

// Flex instead of grid columns, so a card that renders nothing leaves no hole in its row.
export function CardGrid({ testId, children }: GridProps) {
    return (
        <div data-testid={testId} className="flex flex-wrap gap-4">
            {children}
        </div>
    )
}

export function CardCell({ width, className, children }: CellProps) {
    return (
        <div
            className={cn(
                'grid min-w-0 grow grid-cols-[minmax(0,1fr)] empty:hidden',
                WIDTHS[width],
                className
            )}
        >
            {children}
        </div>
    )
}
