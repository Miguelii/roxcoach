'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    RACE_DISTANCES,
    type RaceDistanceId,
} from '@roxcoach/bff/core/constants/race-distances.constants'
import { formatClock } from '@roxcoach/bff/core/utils/formatters.utils'
import type {
    PersonalBestDTO,
    PersonalBestsDTO,
} from '@roxcoach/bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import {
    PersonalBestMarker,
    POINT_MARKER_LABELS,
    POINT_MARKERS,
} from '@/modules/dashboard/personal-bests/personal-best-marker'
import {
    defaultDistance,
    distanceLabel,
    distanceName,
    formatResultDate,
    gapText,
    progressSentence,
    resultHref,
    resultSourceLabel,
} from '@/modules/dashboard/personal-bests/personal-bests-utils'
import { ChartCard } from '@/modules/dashboard/progress/chart-card'
import { ChartFrame, ChartFrameSkeleton } from '@/modules/dashboard/progress/chart-frame'

type Props = {
    data: PersonalBestsDTO
    range: ProgressRange
    isPreviousRange?: boolean
}

type TileProps = {
    item: PersonalBestDTO
    selected: boolean
    onPick: () => void
}

type DetailProps = {
    item: PersonalBestDTO
}

const TITLE = 'Personal bests'
const TEST_ID = 'personal-bests'
const FOOTNOTE = 'Faster is up. Run times are measured from GPS and can be off by a few seconds.'
const TILES_GRID = 'grid grid-cols-2 gap-2 lg:grid-cols-4'

const ChartSkeleton = () => <Skeleton className="h-full w-full" />

const PersonalBestsChart = dynamic(
    () =>
        import('@/modules/dashboard/personal-bests/personal-bests-chart').then(
            (module) => module.PersonalBestsChart
        ),
    { ssr: false, loading: ChartSkeleton }
)

function DistanceTile({ item, selected, onPick }: TileProps) {
    const testId = `personal-best-tile-${item.distance}`
    const gap = gapText(item.goal)

    return (
        <button
            type="button"
            data-testid={testId}
            aria-pressed={selected}
            onClick={onPick}
            className={cn(
                'flex min-h-11 min-w-0 flex-col items-start gap-0.5 rounded-xl border p-3 text-left transition-colors',
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                selected ? 'border-primary bg-muted' : 'border-hairline bg-card hover:bg-muted/50'
            )}
        >
            <span
                data-testid={`${testId}-label`}
                className="text-xs font-medium break-words text-muted-foreground"
            >
                {distanceLabel(item.distance)}
            </span>
            <span data-testid={`${testId}-time`} className="display text-2xl tabular-nums">
                {item.best === null ? '-' : formatClock(item.best.timeS)}
            </span>
            <span
                data-testid={`${testId}-source`}
                className="text-xs break-words text-muted-foreground"
            >
                {item.best === null
                    ? `No full ${distanceName(item.distance)} yet`
                    : resultSourceLabel(item.best)}
            </span>
            <span
                data-testid={`${testId}-gap`}
                className={cn(
                    'text-xs break-words tabular-nums',
                    gap.met ? 'font-medium text-foreground' : 'text-muted-foreground'
                )}
            >
                {gap.text}
            </span>
        </button>
    )
}

function Legend() {
    return (
        <ul
            data-testid="personal-bests-legend"
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
            {POINT_MARKERS.map((marker) => (
                <li key={marker} className="flex items-center gap-1.5">
                    <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
                        <PersonalBestMarker marker={marker} />
                    </svg>
                    {POINT_MARKER_LABELS[marker]}
                </li>
            ))}
        </ul>
    )
}

function BestDetail({ item }: DetailProps) {
    const { best, goal } = item
    if (best === null && goal === null) return null

    return (
        <div className="space-y-1 text-sm">
            {best === null ? null : (
                <p data-testid="personal-best-detail" className="break-words">
                    Best: {resultSourceLabel(best)}.{' '}
                    <Link
                        data-testid="personal-best-source"
                        href={resultHref(best)}
                        className="inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                        {best.activityId === null ? 'See your races' : 'See the run'}
                    </Link>
                </p>
            )}
            {goal === null ? null : (
                <p data-testid="personal-best-goal" className="break-words text-muted-foreground">
                    Goal: {goal.name}, {formatResultDate(goal.raceDate)}, in{' '}
                    {formatClock(goal.targetTimeS)}.
                </p>
            )}
        </div>
    )
}

export function PersonalBestsCard({ data, range, isPreviousRange = false }: Props) {
    const [picked, setPicked] = useState<RaceDistanceId | null>(null)
    const distance = picked ?? defaultDistance(data.distances)
    const item = data.distances.find((entry) => entry.distance === distance)
    const sentence = item === undefined ? '' : progressSentence(item, range)
    const takeaway = isPreviousRange ? null : sentence
    const showChart = item !== undefined && item.best !== null

    const tiles = (
        <div role="group" aria-label="Distance" className={TILES_GRID}>
            {data.distances.map((entry) => (
                <DistanceTile
                    key={entry.distance}
                    item={entry}
                    selected={entry.distance === distance}
                    onPick={() => setPicked(entry.distance)}
                />
            ))}
        </div>
    )

    return (
        <ChartCard
            testId={TEST_ID}
            title={TITLE}
            takeaway={takeaway}
            controls={tiles}
            footnote={showChart ? FOOTNOTE : undefined}
        >
            {showChart ? (
                <>
                    <ChartFrame
                        testId="personal-bests-figure"
                        label={`${distanceLabel(distance)} record over time. ${takeaway ?? ''}`.trim()}
                        interactive
                    >
                        <PersonalBestsChart
                            key={distance}
                            item={item}
                            from={data.from}
                            to={data.to}
                        />
                    </ChartFrame>
                    <Legend />
                </>
            ) : (
                <p data-testid="personal-bests-empty" className="text-sm text-muted-foreground">
                    Run the full distance to see it here.
                </p>
            )}
            {item === undefined ? null : <BestDetail item={item} />}
        </ChartCard>
    )
}

export function PersonalBestsCardLoading() {
    return (
        <ChartCard testId={TEST_ID} title={TITLE} takeaway={null}>
            <div data-testid="personal-bests-tiles-loading" className={TILES_GRID}>
                {RACE_DISTANCES.map((entry) => (
                    <Skeleton key={entry.id} className="h-24 rounded-xl" />
                ))}
            </div>
            <ChartFrameSkeleton />
        </ChartCard>
    )
}
