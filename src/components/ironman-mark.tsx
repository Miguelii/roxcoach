import type { SVGProps } from 'react'
import { cn } from '@/lib/utils'

type Props = SVGProps<SVGSVGElement>

// The M-dot, drawn on the Tabler grid (24 units, 2 px stroke) so it sits with the other mode icons.
export function IronmanMark({ className, ...props }: Props) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            data-mark="ironman"
            className={cn('size-6', className)}
            {...props}
        >
            <circle cx="16.5" cy="4.5" r="2" fill="currentColor" stroke="none" />
            <path d="M3.5 20V8.5l6 7.5l6-7.5V20" />
        </svg>
    )
}
