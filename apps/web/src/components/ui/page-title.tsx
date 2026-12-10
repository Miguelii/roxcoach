import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

type Props = ComponentProps<'h1'>

export function PageTitle({ className, ...props }: Props) {
    return <h1 data-slot="page-title" className={cn('type-title', className)} {...props} />
}
