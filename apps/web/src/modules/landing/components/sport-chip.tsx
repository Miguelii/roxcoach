import type { Icon } from '@tabler/icons-react'
import { IconBarbell, IconBike, IconFlag, IconRun } from '@tabler/icons-react'
import { cn } from '@/lib/utils'
import type { Sport } from '@/modules/landing/constants/example-data.constants'

type Props = { sport: Sport; label: string }

const SPORT_STYLES: Record<Sport, { icon: Icon; className: string }> = {
    run: { icon: IconRun, className: 'bg-blue-soft text-blue-deep' },
    ride: { icon: IconBike, className: 'bg-green-soft text-green-deep' },
    strength: { icon: IconBarbell, className: 'bg-plum-soft text-plum-deep' },
    race: { icon: IconFlag, className: 'bg-amber-soft text-amber-deep' },
}

export function SportChip({ sport, label }: Props) {
    const { icon: SportIcon, className } = SPORT_STYLES[sport]
    return (
        <span
            className={cn(
                'flex items-center justify-center gap-1 rounded-md p-1 text-[11px] leading-tight font-medium md:justify-start md:px-1.5',
                className
            )}
        >
            <SportIcon className="size-3.5 shrink-0" stroke={1.75} aria-hidden="true" />
            <span className="max-md:sr-only">{label}</span>
        </span>
    )
}
