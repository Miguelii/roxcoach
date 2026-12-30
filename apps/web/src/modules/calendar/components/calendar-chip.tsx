import Link from 'next/link'
import { Match } from 'effect'
import { IconFlag } from '@tabler/icons-react'
import { formatDuration, formatKmNumber } from '@roxcoach/bff/core/utils/formatters.utils'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import { activityDurationS } from '@roxcoach/bff/core/utils/activity-time.utils'
import { KINDS } from '@/modules/calendar/constants/kinds.constants'
import { ActivityLink, type ActivityPrefetch } from '@/components/activity-link'
import { cn } from '@/lib/utils'

type Props = {
    item: CalendarItem
    prefetchOn: ActivityPrefetch
    touch?: boolean
}

type ActivityProps = {
    activity: Extract<CalendarItem, { type: 'activity' }>['activity']
    prefetchOn: ActivityPrefetch
    touch: boolean
}

type RaceProps = {
    race: Extract<CalendarItem, { type: 'race' }>['race']
    touch: boolean
}

const TOUCH_CLASSES = 'max-md:min-h-11 max-md:gap-2 max-md:px-3 max-md:text-[13px]'

/** One race on the calendar: amber tone, flag icon (never colour alone), priority letter. */
function RaceChip({ race, touch }: RaceProps) {
    return (
        <Link
            href="/races"
            data-testid={`calendar-race-chip-${race.id}`}
            data-tone="amber"
            onClick={(event) => event.stopPropagation()}
            className={cn(
                'flex w-full items-center gap-1 rounded-md px-1.5 py-1 text-left text-[11px] leading-tight',
                'bg-tone-soft text-tone-deep hover:brightness-95',
                touch && TOUCH_CLASSES
            )}
        >
            <IconFlag
                className={cn('size-3 shrink-0', touch && 'max-md:size-4')}
                aria-label="Event"
            />
            <span className="truncate">{race.name}</span>
            <span
                data-testid={`calendar-race-chip-${race.id}-priority`}
                className="ml-auto shrink-0 font-mono font-semibold"
            >
                {race.priority}
            </span>
        </Link>
    )
}

function ActivityChip({ activity, prefetchOn, touch }: ActivityProps) {
    const { Icon, tone } = KINDS[activity.category]
    const duration = formatDuration(activityDurationS(activity))?.replace('h ', 'h')
    const distanceKm = formatKmNumber(activity.distanceM)

    return (
        <ActivityLink
            activityId={activity.id}
            prefetchOn={prefetchOn}
            data-testid={`calendar-chip-${activity.id}`}
            data-tone={tone}
            onClick={(event) => event.stopPropagation()}
            className={cn(
                'flex w-full items-center gap-1 rounded-md px-1.5 py-1 text-left text-[11px] leading-tight',
                'bg-tone-soft text-tone-deep hover:brightness-95',
                touch && TOUCH_CLASSES
            )}
        >
            <Icon className={cn('size-3 shrink-0', touch && 'max-md:size-4')} />
            {activity.category !== 'run' && <span className="truncate">{activity.name}</span>}
            <span className="ml-auto flex shrink-0 items-center gap-0.5 whitespace-nowrap font-mono text-[10px] max-md:text-[11px]">
                {duration}
                {distanceKm && (
                    <>
                        {' · '}
                        {distanceKm}km
                    </>
                )}
            </span>
        </ActivityLink>
    )
}

export function CalendarChip({ item, prefetchOn, touch = false }: Props) {
    return Match.value(item).pipe(
        Match.when({ type: 'activity' }, ({ activity }) => (
            <ActivityChip activity={activity} prefetchOn={prefetchOn} touch={touch} />
        )),
        Match.when({ type: 'race' }, ({ race }) => <RaceChip race={race} touch={touch} />),
        Match.exhaustive
    )
}
