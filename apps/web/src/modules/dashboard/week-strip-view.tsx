import type { ComponentProps } from 'react'
import { IconCalendarCheck, IconClockHour4, type Icon } from '@tabler/icons-react'
import {
    DASHBOARD_MODE_CATEGORIES,
    type DashboardMode,
} from '@roxcoach/bff/core/constants/athlete.constants'
import { formatDuration } from '@roxcoach/bff/core/utils/formatters.utils'
import type { CalendarItem } from '@roxcoach/bff/modules/training/types'
import { addDays, startOfWeek } from '@roxcoach/bff/core/utils/week-dates.utils'
import { ToneIcon } from '@/components/tone-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { KINDS } from '@/modules/calendar/kinds'
import { isoWeekNumber } from '@/modules/calendar/date-utils'
import { cn } from '@/lib/utils'
import { computeTotals } from '@roxcoach/bff/core/utils/week-stats.utils'

type Props = {
    items: CalendarItem[]
    today: string
    mode: DashboardMode
}

type LoadingProps = {
    mode: DashboardMode
}

type TileValues = {
    time: string
    sessions: string
    run: string
    ride: string
}

type TilesProps = {
    mode: DashboardMode
    label: string
    // Null while the week loads.
    values: TileValues | null
}

type TileProps = {
    id: string
    label: string
    value: string | null
    icon: Icon
    tone: ComponentProps<typeof ToneIcon>['tone']
}

const SO_FAR = 'this week so far'

function Tile({ id, label, value, icon, tone }: TileProps) {
    return (
        <div
            data-testid={`week-tile-${id}`}
            className="rounded-[var(--radius-surface-inner)] shadow-soft bg-card p-4"
        >
            <div className="flex items-start justify-between gap-2">
                <p className="eyebrow text-muted-foreground">{label}</p>
                <ToneIcon icon={icon} tone={tone} className="-mt-1 -mr-1 size-9" />
            </div>
            {value === null ? (
                <Skeleton data-testid={`week-tile-${id}-loading`} className="mt-2 h-8 w-20" />
            ) : (
                <p data-testid={`week-tile-${id}-value`} className="display mt-1 text-3xl">
                    {value}
                </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">{SO_FAR}</p>
        </div>
    )
}

const GRID_COLUMNS: Record<DashboardMode, string> = {
    run: 'lg:grid-cols-3',
    strength: 'lg:grid-cols-2',
    ironman: 'lg:grid-cols-4',
}

function WeekTiles({ mode, label, values }: TilesProps) {
    return (
        <section data-testid="week-strip" aria-label={label} aria-busy={values === null}>
            <div
                data-testid="week-strip-grid"
                className={cn('grid grid-cols-2 gap-3', GRID_COLUMNS[mode])}
            >
                <Tile
                    id="time"
                    label="Time this week"
                    value={values?.time ?? null}
                    icon={IconClockHour4}
                    tone="amber"
                />
                <Tile
                    id="sessions"
                    label="Sessions"
                    value={values?.sessions ?? null}
                    icon={IconCalendarCheck}
                    tone="signal"
                />
                {mode === 'strength' ? null : (
                    <Tile
                        id="run"
                        label="Run distance"
                        value={values?.run ?? null}
                        icon={KINDS.run.Icon}
                        tone={KINDS.run.tone}
                    />
                )}
                {mode === 'ironman' ? (
                    <Tile
                        id="ride"
                        label="Bike distance"
                        value={values?.ride ?? null}
                        icon={KINDS.ride.Icon}
                        tone={KINDS.ride.tone}
                    />
                ) : null}
            </div>
        </section>
    )
}

/**
 * This week at a glance, from real activities. Time and sessions count the workouts of the mode only (`DASHBOARD_MODE_CATEGORIES`); strength mode has no run
 * distance and only ironman mode has a bike distance.
 */
export function WeekStripView({ items, today, mode }: Props) {
    const start = startOfWeek(today)
    const categories: readonly string[] = DASHBOARD_MODE_CATEGORIES[mode]
    const scoped = items.filter(
        (item) => item.type === 'activity' && categories.includes(item.activity.category)
    )
    const totals = computeTotals(scoped, start, addDays(start, 6))

    return (
        <WeekTiles
            mode={mode}
            label={`Week ${isoWeekNumber(today)} at a glance`}
            values={{
                time:
                    totals.doneMinutes > 0
                        ? (formatDuration(totals.doneMinutes * 60) ?? '0m')
                        : '0m',
                sessions: String(totals.doneSessions),
                run: `${totals.runKm.toFixed(1)} km`,
                ride: `${totals.rideKm.toFixed(1)} km`,
            }}
        />
    )
}

/** The same tiles with their labels while the week loads, so nothing reads as zero before it is known. */
export function WeekStripLoading({ mode }: LoadingProps) {
    return <WeekTiles mode={mode} label="This week at a glance" values={null} />
}
