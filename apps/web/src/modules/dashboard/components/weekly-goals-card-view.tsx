import Link from 'next/link'
import { CheckIcon } from 'lucide-react'
import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import { formatKmNumber } from '@roxcoach/bff/core/utils/formatters.utils'
import type { RunTypeRules } from '@roxcoach/bff/core/constants/weekly-goals.constants'
import type { WeeklyGoalProgress } from '@roxcoach/bff/core/utils/weekly-goals.utils'
import { RunTypeRulesDetails } from '@/components/run-type-rules-details'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type Props = {
    progress: WeeklyGoalProgress
    mode: DashboardMode
    runTypeRules: RunTypeRules
}

type GoalId = 'distance' | 'ride' | 'long' | 'fast' | 'chill' | 'strength'

type GoalProgress = NonNullable<WeeklyGoalProgress['distanceM']>

type GoalRowProps = {
    id: GoalId
    label: string
    value: string
    remaining: string
    met: boolean
    ratio?: number
}

type CardShellProps = {
    children: React.ReactNode
    daysLeft?: number
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

const stillNeed = (remaining: number, kind: string) =>
    remaining === 1 ? `You still need a ${kind} run` : `You still need ${remaining} ${kind} runs`

const daysLeftLabel = (daysLeft: number) =>
    daysLeft <= 1 ? 'Last day' : `${plural(daysLeft, 'day')} left`

function CardShell({ children, daysLeft }: CardShellProps) {
    return (
        <section
            data-testid="weekly-goals-card"
            aria-label="This week's goals"
            className="@container min-h-40 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft"
        >
            <div className="flex items-baseline justify-between gap-3">
                <h2 className="eyebrow text-muted-foreground">This week&apos;s goals</h2>
                {daysLeft === undefined ? null : (
                    <p
                        data-testid="weekly-goals-days-left"
                        className="text-xs text-muted-foreground"
                    >
                        {daysLeftLabel(daysLeft)}
                    </p>
                )}
            </div>
            {children}
        </section>
    )
}

function GoalRow({ id, label, value, remaining, met, ratio }: GoalRowProps) {
    return (
        <li
            data-testid={`weekly-goal-${id}`}
            className={cn(
                'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1',
                ratio === undefined
                    ? '@min-[26rem]:grid-cols-[7.5rem_auto_minmax(0,1fr)_auto]'
                    : '@min-[26rem]:grid-cols-[7.5rem_minmax(6rem,auto)_minmax(0,1fr)_auto]'
            )}
        >
            <span className="text-sm">{label}</span>
            <span
                data-testid={`weekly-goal-${id}-value`}
                className="text-right text-sm tabular-nums @min-[26rem]:text-left"
            >
                {value}
            </span>
            {ratio === undefined ? (
                <span className="hidden @min-[26rem]:block" />
            ) : (
                <div
                    role="progressbar"
                    aria-label={label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(ratio * 100)}
                    className="col-span-2 h-2 overflow-hidden rounded-full bg-muted @min-[26rem]:col-span-1"
                >
                    <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${ratio * 100}%` }}
                    />
                </div>
            )}
            <span
                data-testid={`weekly-goal-${id}-remaining`}
                className={cn(
                    'col-span-2 flex items-center gap-1 text-sm @min-[26rem]:col-span-1 @min-[26rem]:justify-end',
                    met ? 'text-foreground' : 'text-muted-foreground'
                )}
            >
                {met ? (
                    <CheckIcon
                        data-testid={`weekly-goal-${id}-done-icon`}
                        aria-hidden
                        className="size-4"
                    />
                ) : null}
                {remaining}
            </span>
        </li>
    )
}

const distanceRow = (id: GoalId, label: string, progress: GoalProgress): GoalRowProps => ({
    id,
    label,
    value: `${formatKmNumber(progress.done)} / ${formatKmNumber(progress.goal)} km`,
    remaining: progress.remaining === 0 ? 'Done' : `${formatKmNumber(progress.remaining)} km to go`,
    met: progress.remaining === 0,
    ratio: progress.goal > 0 ? Math.min(progress.done / progress.goal, 1) : 1,
})

export function WeeklyGoalsCardView({ progress, mode, runTypeRules }: Props) {
    const { distanceM, rideDistanceM, longRuns, fastRuns, chillRuns, strengthSessions } = progress
    const rows: GoalRowProps[] = []
    const hasRunTypeGoal =
        mode === 'triathlon' && (longRuns !== null || fastRuns !== null || chillRuns !== null)

    if (mode === 'triathlon') {
        if (distanceM) rows.push(distanceRow('distance', 'Run distance', distanceM))
        if (rideDistanceM) rows.push(distanceRow('ride', 'Bike distance', rideDistanceM))

        if (longRuns)
            rows.push({
                id: 'long',
                label: 'Long runs',
                value: `${longRuns.done} / ${longRuns.goal}`,
                remaining:
                    longRuns.remaining === 0 ? 'Done' : stillNeed(longRuns.remaining, 'long'),
                met: longRuns.remaining === 0,
            })
        if (fastRuns)
            rows.push({
                id: 'fast',
                label: 'Fast runs',
                value: `${fastRuns.done} / ${fastRuns.goal}`,
                remaining:
                    fastRuns.remaining === 0 ? 'Done' : stillNeed(fastRuns.remaining, 'fast'),
                met: fastRuns.remaining === 0,
            })
        if (chillRuns)
            rows.push({
                id: 'chill',
                label: 'Chill runs',
                value: `${chillRuns.done} / ${chillRuns.goal}`,
                remaining:
                    chillRuns.remaining === 0 ? 'Done' : stillNeed(chillRuns.remaining, 'chill'),
                met: chillRuns.remaining === 0,
            })
    }
    if (strengthSessions) {
        rows.push({
            id: 'strength',
            label: 'Strength sessions',
            value: `${strengthSessions.done} / ${strengthSessions.goal}`,
            remaining:
                strengthSessions.remaining === 0
                    ? 'Done'
                    : `${plural(strengthSessions.remaining, 'more strength session')} to go`,
            met: strengthSessions.remaining === 0,
        })
    }

    if (rows.length === 0)
        return (
            <CardShell>
                <p data-testid="weekly-goals-empty" className="mt-3 text-sm text-muted-foreground">
                    <Link
                        data-testid="weekly-goals-empty-link"
                        href="/goals"
                        className="underline underline-offset-4 hover:text-foreground"
                    >
                        Set weekly goals to see what is left this week
                    </Link>
                </p>
            </CardShell>
        )

    return (
        <CardShell daysLeft={progress.daysLeft}>
            <ul className="mt-3 space-y-3">
                {rows.map((row) => (
                    <GoalRow key={row.id} {...row} />
                ))}
            </ul>
            {hasRunTypeGoal ? <RunTypeRulesDetails rules={runTypeRules} className="mt-3" /> : null}
        </CardShell>
    )
}

/** A skeleton with the card's height, so the dashboard does not jump when the goals arrive. */
export function WeeklyGoalsCardLoading() {
    return (
        <section
            data-testid="weekly-goals-loading"
            aria-label="This week's goals"
            aria-busy
            className="min-h-40 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft"
        >
            <Skeleton className="h-3 w-32" />
            <div className="mt-4 space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-2/3" />
            </div>
        </section>
    )
}
