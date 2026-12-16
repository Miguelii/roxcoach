import type { ActivityDTO } from '@roxcoach/bff/modules/training/types'
import { ActivityLink } from '@/components/activity-link'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RUN_PLACES, RUN_TYPE_LABELS } from '@/modules/compare-runs/constants'
import { dayWithYearLabel } from '@/modules/compare-runs/run-labels'
import { RunMarker } from '@/modules/compare-runs/run-marker'

export type RunSlot =
    | { status: 'empty' }
    | { status: 'loading' }
    | { status: 'failed' }
    | { status: 'ready'; activity: ActivityDTO }

type Props = {
    run: 'first' | 'second'
    slot: RunSlot
    onChange: () => void
}

export function RunSlotCard({ run, slot, onChange }: Props) {
    const testId = `compare-${run}`
    const place = RUN_PLACES[run]

    return (
        <section
            data-testid={testId}
            aria-label={place}
            className="flex min-w-0 flex-col gap-2 rounded-[var(--radius-surface-inner)] bg-card p-4 shadow-soft"
        >
            <p className="eyebrow flex items-center gap-2 text-muted-foreground">
                <RunMarker run={run} />
                {place}
            </p>
            {slot.status === 'empty' && <p className="font-medium">Choose a run</p>}
            {slot.status === 'loading' && (
                <div data-testid={`${testId}-loading`} aria-busy className="space-y-2">
                    <Skeleton className="h-5 w-4/5" />
                    <Skeleton className="h-4 w-2/5" />
                </div>
            )}
            {slot.status === 'ready' && (
                <div className="space-y-1">
                    <ActivityLink
                        activityId={slot.activity.id}
                        prefetchOn="intent"
                        data-testid={`${testId}-link`}
                        className="inline-block font-medium break-words underline-offset-4 hover:underline"
                    >
                        {slot.activity.name}
                    </ActivityLink>
                    <p className="text-sm text-muted-foreground">
                        {dayWithYearLabel(slot.activity.localDate)}
                    </p>
                    {slot.activity.runType !== null && (
                        <p className="text-sm text-muted-foreground">
                            {RUN_TYPE_LABELS[slot.activity.runType]}
                        </p>
                    )}
                </div>
            )}
            {slot.status !== 'empty' && (
                <Button
                    type="button"
                    variant="secondary"
                    data-testid={`${testId}-change`}
                    aria-label={`Change the ${place.toLowerCase()}`}
                    className="mt-auto h-11 self-start md:h-11"
                    onClick={onChange}
                >
                    Change
                </Button>
            )}
        </section>
    )
}
