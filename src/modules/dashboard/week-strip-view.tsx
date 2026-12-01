import {
    DASHBOARD_MODE_CATEGORIES,
    type DashboardMode,
} from '@/_bff/core/constants/athlete.constants'
import { formatDuration } from '@/_bff/core/utils/formatters.utils'
import type { CalendarItem } from '@/_bff/modules/training/types'
import { addDays, startOfWeek } from '@/_bff/core/utils/week-dates.utils'
import { Skeleton } from '@/components/ui/skeleton'
import { isoWeekNumber } from '@/modules/calendar/date-utils'
import { cn } from '@/lib/utils'
import { computeTotals } from '@/_bff/core/utils/week-stats.utils'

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
}

const SO_FAR = 'this week so far'

function Tile({ id, label, value }: TileProps) {
    return (
        <div
            data-testid={`week-tile-${id}`}
            className="rounded-[var(--radius-surface-inner)] shadow-soft bg-card p-4"
        >
            <p className="eyebrow text-muted-foreground">{label}</p>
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
                <Tile id="time" label="Time this week" value={values?.time ?? null} />
                <Tile id="sessions" label="Sessions" value={values?.sessions ?? null} />
                {mode === 'strength' ? null : (
                    <Tile id="run" label="Run distance" value={values?.run ?? null} />
                )}
                {mode === 'ironman' ? (
                    <Tile id="ride" label="Bike distance" value={values?.ride ?? null} />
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
