'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { formatVolumeKg, formatCompact } from '@roxcoach/bff/core/utils/formatters.utils'
import type { StrengthProgressDTO } from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { BucketChartCard } from '@/modules/dashboard-progress/components/shared/bucket-chart-card'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import { ChartFrameSkeleton } from '@/modules/dashboard-progress/components/shared/chart-frame'
import {
    ExerciseCard,
    ExerciseCardLoading,
} from '@/modules/dashboard-progress/components/strength/exercise-card'
import {
    StrengthOverviewCard,
    StrengthOverviewLoading,
} from '@/modules/dashboard-progress/components/strength/strength-overview-card'
import {
    ExerciseFilter,
    TOP_FILTER,
} from '@/modules/dashboard-progress/components/strength/exercise-filter'
import {
    bucketLabel,
    bucketRangeLabel,
    rangeLabel,
} from '@/modules/dashboard-progress/utils/progress.utils'
import { RangeTabs } from '@/modules/dashboard-progress/components/shared/range-tabs'
import {
    FREQUENCY_COLOR,
    VOLUME_COLOR,
} from '@/modules/dashboard-progress/constants/series-styles.constants'

type Props = {
    data: StrengthProgressDTO
}

type HeadingProps = {
    filter: ReactNode
}

const TOP_SHOWN = 4

const round1 = (value: number) => Math.round(value * 10) / 10

const VOLUME_TITLE = 'Training volume'
const WORKOUTS_TITLE = 'Workouts'

function TopExercisesHeading({ filter }: HeadingProps) {
    return (
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
                <h2 className="display text-xl">Top exercises</h2>
                <p className="text-sm text-muted-foreground">
                    The heaviest set of every workout, for your most used lifts.
                </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                {filter === null ? null : <div className="w-full sm:w-auto">{filter}</div>}
                <RangeTabs testId="top-exercises-range" label="Top exercises" />
            </div>
        </header>
    )
}

export function StrengthProgressView({ data }: Props) {
    const { buckets, granularity, range } = data
    const [filter, setFilter] = useState(TOP_FILTER)
    const totalWorkouts = buckets.reduce((sum, bucket) => sum + bucket.workouts, 0)
    const totalVolume = buckets.reduce((sum, bucket) => sum + bucket.volumeKg, 0)

    // A chosen exercise that is not in the data anymore (another range) falls back to the top ones.
    const chosen = data.exercises.find((exercise) => exercise.key === filter)
    const shown = chosen === undefined ? data.exercises.slice(0, TOP_SHOWN) : [chosen]

    if (totalWorkouts === 0 && data.exercises.length === 0)
        return (
            <div className="flex flex-col gap-3 rounded-[var(--radius-surface)] shadow-soft bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
                <p data-testid="strength-progress-empty" className="text-sm text-muted-foreground">
                    <Link
                        href="/integrations"
                        data-testid="strength-progress-empty-link"
                        className="underline"
                    >
                        Sync Lyfta
                    </Link>{' '}
                    to see your progress.
                </p>
                <RangeTabs testId="strength-progress-empty-range" label="Strength progress" />
            </div>
        )

    return (
        <div data-testid="strength-progress" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.exercises.length === 0 ? null : (
                <div className="lg:col-span-2">
                    <StrengthOverviewCard exercises={data.exercises} />
                </div>
            )}

            <section aria-label="Top exercises" className="space-y-3 lg:col-span-2">
                <TopExercisesHeading
                    filter={
                        data.exercises.length === 0 ? null : (
                            <ExerciseFilter
                                exercises={data.exercises}
                                value={chosen === undefined ? TOP_FILTER : filter}
                                onChange={setFilter}
                                topCount={TOP_SHOWN}
                            />
                        )
                    }
                />
                {data.exercises.length === 0 ? (
                    <p data-testid="top-exercises-empty" className="text-sm text-muted-foreground">
                        No weighted sets in this range.
                    </p>
                ) : (
                    <div
                        className={
                            shown.length > 1
                                ? 'grid grid-cols-1 gap-3 lg:grid-cols-2'
                                : 'grid grid-cols-1 gap-3'
                        }
                    >
                        {shown.map((exercise) => (
                            <ExerciseCard key={exercise.key} exercise={exercise} />
                        ))}
                    </div>
                )}
            </section>
            <BucketChartCard
                testId="volume-chart"
                action={<RangeTabs testId="volume-chart-range" label={VOLUME_TITLE} />}
                title={VOLUME_TITLE}
                takeaway={`${formatVolumeKg(totalVolume) ?? '-'} lifted over ${rangeLabel(range)}.`}
                ariaLabel={`Volume lifted per ${granularity}, ${formatVolumeKg(totalVolume) ?? '-'} in total.`}
                kind="bar"
                color={VOLUME_COLOR}
                data={buckets.map((bucket) => ({
                    label: bucketLabel(bucket.start, granularity),
                    range: bucketRangeLabel(bucket.start, granularity),
                    value: bucket.volumeKg > 0 ? bucket.volumeKg : null,
                }))}
                format={(value) => formatVolumeKg(value) ?? ''}
                formatAxis={formatCompact}
                valueName="Volume"
            />
            <BucketChartCard
                testId="workouts-chart"
                action={<RangeTabs testId="workouts-chart-range" label={WORKOUTS_TITLE} />}
                title={WORKOUTS_TITLE}
                takeaway={`${totalWorkouts} workouts, ${round1(totalWorkouts / buckets.length)} per ${granularity}.`}
                ariaLabel={`Workouts per ${granularity}, ${totalWorkouts} in total.`}
                kind="bar"
                color={FREQUENCY_COLOR}
                data={buckets.map((bucket) => ({
                    label: bucketLabel(bucket.start, granularity),
                    range: bucketRangeLabel(bucket.start, granularity),
                    value: bucket.workouts > 0 ? bucket.workouts : null,
                }))}
                format={(value) => `${value} ${value === 1 ? 'workout' : 'workouts'}`}
                formatAxis={String}
                valueName="Workouts"
            />
        </div>
    )
}

export function StrengthProgressLoading() {
    return (
        <div
            data-testid="strength-progress-loading"
            aria-busy
            className="grid grid-cols-1 gap-4 lg:grid-cols-2"
        >
            <div className="lg:col-span-2">
                <StrengthOverviewLoading />
            </div>
            <section aria-label="Top exercises" className="space-y-3 lg:col-span-2">
                <TopExercisesHeading filter={<Skeleton className="h-9 w-full sm:w-48" />} />
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    <ExerciseCardLoading />
                    <ExerciseCardLoading />
                </div>
            </section>
            <ChartCard
                testId="volume-chart"
                action={<RangeTabs testId="volume-chart-range" label={VOLUME_TITLE} />}
                title={VOLUME_TITLE}
                takeaway={null}
            >
                <ChartFrameSkeleton />
            </ChartCard>
            <ChartCard
                testId="workouts-chart"
                action={<RangeTabs testId="workouts-chart-range" label={WORKOUTS_TITLE} />}
                title={WORKOUTS_TITLE}
                takeaway={null}
            >
                <ChartFrameSkeleton />
            </ChartCard>
        </div>
    )
}
