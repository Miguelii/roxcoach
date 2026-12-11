import type { Icon } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

type Tone = 'blue' | 'signal' | 'plum' | 'slate' | 'green' | 'amber'

type Props = {
    icon: Icon
    tone: Tone
    className?: string
}

export function ToneIcon({ icon: IconComponent, tone, className }: Props) {
    return (
        <span
            data-tone={tone}
            className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full bg-tone-soft text-tone-deep',
                className
            )}
        >
            <IconComponent className="size-5" stroke={1.5} aria-hidden />
        </span>
    )
}
