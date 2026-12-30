'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useState } from 'react'
import type { EnduranceSport, ProgressRange } from '@roxcoach/bff/core/constants/progress.constants'
import {
    BEST_EFFORTS,
    type BestEffortDistanceId,
} from '@roxcoach/bff/core/constants/best-efforts.constants'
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
} from '@/modules/dashboard-personal-bests/components/personal-best-marker'
import {
    averageSentence,
    defaultDistance,
    distanceLabel,
    distanceName,
    formatResultDate,
    gapText,
    goalGapOf,
    granularityOf,
    isCurrentRecord,
    markerOf,
    type PeriodBest,
    periodBests,
    periodResultLabel,
    periodSummary,
    resultHref,
    resultSourceLabel,
    resultSpeed,
} from '@/modules/dashboard-personal-bests/utils/personal-bests.utils'
import { ChartCard } from '@/modules/dashboard-progress/components/shared/chart-card'
import {
    ChartFrame,
    ChartFrameSkeleton,
} from '@/modules/dashboard-progress/components/shared/chart-frame'
import { SPORT_COPY } from '@/modules/dashboard-progress/constants/sport-copy.constants'

type Props = {
    data: PersonalBestsDTO
    range: ProgressRange
    sport: EnduranceSport
    isPreviousRange?: boolean
}

type SportProps = {
    sport: EnduranceSport
}

type TileProps = SportProps & {
    item: PersonalBestDTO
    selected: boolean
    onPick: () => void
}

type GoalProps = {
    item: PersonalBestDTO
}

type TileDetailProps = {
    item: PersonalBestDTO
    testId: string
}

type ResultPanelProps = SportProps & {
    item: PersonalBestDTO
    period: PeriodBest | undefined
}

const TITLE = 'Personal bests'
const TEST_ID = 'personal-bests'
const TILES_GRID = 'grid grid-cols-2 gap-2 @min-[30rem]:grid-cols-4'

const ChartSkeleton = () => <Skeleton className="h-full w-full" />

const PersonalBestsChart = dynamic(
    () =>
        import('@/modules/dashboard-personal-bests/components/personal-bests-chart').then(
            (module) => module.PersonalBestsChart
        ),
    { ssr: false, loading: ChartSkeleton }
)

function GoalGap({ item, testId }: TileDetailProps) {
    const gap = gapText(item.goal)

    return (
        <span
            data-testid={`${testId}-gap`}
            className={cn(
                'text-xs break-words tabular-nums',
                gap.met ? 'font-medium text-foreground' : 'text-muted-foreground'
            )}
        >
            {gap.text}
        </span>
    )
}

function RecordSpeed({ item, testId }: TileDetailProps) {
    if (item.best === null) return null

    return (
        <span
            data-testid={`${testId}-speed`}
            className="text-xs break-words text-muted-foreground tabular-nums"
        >
            {resultSpeed(item.distance, item.best.timeS)}
        </span>
    )
}

function DistanceTile({ item, sport, selected, onPick }: TileProps) {
    const testId = `personal-best-tile-${item.distance}`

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
                    : resultSourceLabel(item.best, sport)}
            </span>
            {sport === 'run' ? (
                <GoalGap item={item} testId={testId} />
            ) : (
                <RecordSpeed item={item} testId={testId} />
            )}
        </button>
    )
}

function Legend({ sport }: SportProps) {
    const markers =
        sport === 'run' ? POINT_MARKERS : POINT_MARKERS.filter((marker) => marker !== 'race')

    return (
        <ul
            data-testid="personal-bests-legend"
            className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
            {markers.map((marker) => (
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

function ResultPanel({ item, sport, period }: ResultPanelProps) {
    const result = period?.best ?? item.best
    if (result === null) return null
    const gap = period === undefined ? null : goalGapOf(item.goal, period.best.timeS)
    const currentRecord = period !== undefined && isCurrentRecord(item.best, period.best)

    return (
        <div
            data-testid="personal-bests-readout"
            aria-live="polite"
            className="flex min-h-20 flex-wrap items-center justify-between gap-x-4 gap-y-1"
        >
            <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                    <span data-testid="personal-bests-readout-time" className="display text-3xl">
                        {formatClock(result.timeS)}
                    </span>
                    {sport === 'run' ? null : (
                        <span data-testid="personal-bests-readout-speed" className="text-sm">
                            {resultSpeed(item.distance, result.timeS)}
                        </span>
                    )}
                </p>
                <p
                    data-testid="personal-best-detail"
                    className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground"
                >
                    {period === undefined ? null : (
                        <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
                            <PersonalBestMarker
                                marker={markerOf(period.best)}
                                currentRecord={currentRecord}
                            />
                        </svg>
                    )}
                    <span>
                        {period === undefined
                            ? `Current record: ${resultSourceLabel(result, sport)}`
                            : periodResultLabel(period, sport)}
                    </span>
                </p>
                {period === undefined ? null : (
                    <p
                        data-testid="personal-best-period"
                        className="text-xs break-words text-muted-foreground"
                    >
                        {periodSummary(period)}
                        {gap === null ? '' : `. ${gap}`}
                    </p>
                )}
            </div>
            <Link
                data-testid="personal-best-source"
                href={resultHref(result)}
                className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
            >
                {result.activityId === null
                    ? 'See your races'
                    : `See the ${SPORT_COPY[sport].session}`}
            </Link>
        </div>
    )
}

function GoalDetail({ item }: GoalProps) {
    const { goal } = item
    if (goal === null) return null

    return (
        <p data-testid="personal-best-goal" className="text-sm break-words text-muted-foreground">
            Goal: {goal.name}, {formatResultDate(goal.raceDate)}, in {formatClock(goal.targetTimeS)}
            .
        </p>
    )
}

export function PersonalBestsCard({ data, range, sport, isPreviousRange = false }: Props) {
    const [picked, setPicked] = useState<BestEffortDistanceId | null>(null)
    const [pinnedStart, setPinnedStart] = useState<string | null>(null)
    const [previewStart, setPreviewStart] = useState<string | null>(null)
    const distance = picked ?? defaultDistance(data.distances)
    const item = data.distances.find((entry) => entry.distance === distance)
    const sentence = item === undefined ? '' : averageSentence(item, range)
    const takeaway = isPreviousRange ? null : sentence
    const period = periodBests(item?.points ?? [], granularityOf(data.from, data.to)).find(
        (entry) => entry.start === (pinnedStart ?? previewStart)
    )
    const showChart = item !== undefined && item.best !== null

    const tiles = (
        <div className="@container">
            <div role="group" aria-label="Distance" className={TILES_GRID}>
                {data.distances.map((entry) => (
                    <DistanceTile
                        key={entry.distance}
                        item={entry}
                        sport={sport}
                        selected={entry.distance === distance}
                        onPick={() => {
                            setPicked(entry.distance)
                            setPinnedStart(null)
                            setPreviewStart(null)
                        }}
                    />
                ))}
            </div>
        </div>
    )

    return (
        <ChartCard testId={TEST_ID} title={TITLE} takeaway={takeaway} controls={tiles}>
            {showChart ? (
                <>
                    <ResultPanel item={item} sport={sport} period={period} />
                    <ChartFrame
                        testId="personal-bests-figure"
                        label={`${distanceLabel(item.distance)} record over time. ${takeaway ?? ''}`.trim()}
                        interactive
                    >
                        <PersonalBestsChart
                            key={item.distance}
                            item={item}
                            sport={sport}
                            from={data.from}
                            to={data.to}
                            pinnedStart={pinnedStart}
                            previewStart={previewStart}
                            onPin={setPinnedStart}
                            onPreview={setPreviewStart}
                        />
                    </ChartFrame>
                    <Legend sport={sport} />
                </>
            ) : (
                <p data-testid="personal-bests-empty" className="text-sm text-muted-foreground">
                    {SPORT_COPY[sport].doIt} the full distance to see it here.
                </p>
            )}
            {item === undefined ? null : <GoalDetail item={item} />}
        </ChartCard>
    )
}

export function PersonalBestsCardLoading({ sport }: SportProps) {
    return (
        <ChartCard testId={TEST_ID} title={TITLE} takeaway={null}>
            <div className="@container">
                <div data-testid="personal-bests-tiles-loading" className={TILES_GRID}>
                    {BEST_EFFORTS[sport].distances.map((entry) => (
                        <Skeleton key={entry.id} className="h-24 rounded-xl" />
                    ))}
                </div>
            </div>
            <ChartFrameSkeleton />
        </ChartCard>
    )
}
