'use client'

import { createContext, memo, type PointerEvent, useContext, useMemo } from 'react'
import {
    CartesianGrid,
    ComposedChart,
    Line,
    ReferenceLine,
    ResponsiveContainer,
    Scatter,
    usePlotArea,
    XAxis,
    YAxis,
} from 'recharts'
import type { EnduranceSport } from '@roxcoach/bff/core/constants/progress.constants'
import { formatClock } from '@roxcoach/bff/core/utils/formatters.utils'
import type { PersonalBestDTO } from '@roxcoach/bff/modules/training/types/progress'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import {
    PersonalBestMarker,
    type PointMarker,
} from '@/modules/dashboard-personal-bests/components/personal-best-marker'
import {
    granularityOf,
    isCurrentRecord,
    markerOf,
    monthTicks,
    type PeriodBest,
    periodBests,
    periodResultLabel,
    periodStartNear,
    periodSummary,
} from '@/modules/dashboard-personal-bests/utils/personal-bests.utils'
import { bucketLabel } from '@/modules/dashboard-progress/utils/progress.utils'
import {
    AXIS_COLOR,
    GOAL_COLOR,
    GRID_COLOR,
    PACE_COLOR,
} from '@/modules/dashboard-progress/constants/series-styles.constants'

type Props = {
    item: PersonalBestDTO
    sport: EnduranceSport
    from: string
    to: string
    pinnedStart: string | null
    previewStart: string | null
    onPin: (start: string | null) => void
    onPreview: (start: string | null) => void
    size?: { width: number; height: number }
}

type PlotProps = Pick<Props, 'item' | 'sport' | 'from' | 'to' | 'size'>

type PeriodPoint = {
    x: number
    y: number
    start: string
    readout: string
    marker: PointMarker
    currentRecord: boolean
}

type MarkerProps = { cx?: number; cy?: number; index?: number; payload?: PeriodPoint }

type OtherResultProps = {
    cx?: number
    cy?: number
    index?: number
    payload?: { marker: PointMarker }
}

type Selection = Pick<Props, 'pinnedStart' | 'previewStart' | 'onPin' | 'onPreview'>

type ScrubberProps = { periods: PeriodBest[]; from: string; to: string }

const MIN_PADDING_S = 10
const PADDING_SHARE = 0.03
const ROUND_TO_S = 10
const ACTIVE_RING_RADIUS = 10
const SelectionContext = createContext<Selection>({
    pinnedStart: null,
    previewStart: null,
    onPin: () => {},
    onPreview: () => {},
})

const toMs = (date: string) => Date.parse(`${date}T00:00:00Z`)

const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10)

const timeDomain = (values: number[]): [number, number] => {
    const min = Math.min(...values)
    const max = Math.max(...values)
    const padding = Math.max(MIN_PADDING_S, Math.round(max * PADDING_SHARE))
    return [
        Math.floor((min - padding) / ROUND_TO_S) * ROUND_TO_S,
        Math.ceil((max + padding) / ROUND_TO_S) * ROUND_TO_S,
    ]
}

const periodPointOf = (
    period: PeriodBest,
    currentBest: PersonalBestDTO['best'],
    sport: EnduranceSport
): PeriodPoint => ({
    x: toMs(period.best.date),
    y: period.best.timeS,
    start: period.start,
    readout: `${formatClock(period.best.timeS) ?? '-'}. ${periodResultLabel(period, sport)}. ${periodSummary(period)}`,
    marker: markerOf(period.best),
    currentRecord: isCurrentRecord(currentBest, period.best),
})

const standingRecordLine = (item: PersonalBestDTO, from: string, to: string) =>
    item.best === null
        ? []
        : [from, to].map((date) => ({ x: toMs(date), y: item.best?.timeS ?? 0 }))

function OtherResultMarker({ cx, cy, index, payload }: OtherResultProps) {
    if (cx === undefined || cy === undefined || payload === undefined) return <g />
    return (
        <g
            data-testid={`personal-bests-other-${index}`}
            data-marker={payload.marker}
            aria-hidden="true"
        >
            <PersonalBestMarker marker={payload.marker} x={cx} y={cy} />
        </g>
    )
}

function ResultMarker({ cx, cy, index, payload }: MarkerProps) {
    const { pinnedStart, previewStart, onPin } = useContext(SelectionContext)
    const area = usePlotArea()
    if (cx === undefined || cy === undefined || payload === undefined) return <g />
    const pinned = payload.start === pinnedStart
    const active = payload.start === (pinnedStart ?? previewStart)
    return (
        <g
            data-testid={`personal-bests-point-${index}`}
            data-marker={payload.marker}
            data-current-record={payload.currentRecord}
            role="button"
            tabIndex={0}
            aria-label={payload.readout}
            aria-pressed={active}
            className="outline-none focus-visible:[&>*]:stroke-ring focus-visible:[&>*]:stroke-[3px]"
            onFocus={() => onPin(payload.start)}
            onClick={() => onPin(payload.start)}
        >
            {active && area !== undefined ? (
                <>
                    <line
                        data-testid="personal-bests-guide"
                        x1={cx}
                        x2={cx}
                        y1={area.y}
                        y2={area.y + area.height}
                        stroke={AXIS_COLOR}
                        strokeDasharray={pinned ? undefined : '3 3'}
                    />
                    <circle
                        cx={cx}
                        cy={cy}
                        r={ACTIVE_RING_RADIUS}
                        fill="none"
                        stroke={PACE_COLOR}
                        strokeWidth={2}
                    />
                </>
            ) : null}
            <PersonalBestMarker
                marker={payload.marker}
                currentRecord={payload.currentRecord}
                testId={
                    payload.currentRecord && index !== undefined
                        ? `personal-bests-current-record-marker-${index}`
                        : undefined
                }
                x={cx}
                y={cy}
            />
        </g>
    )
}

// Covers the whole plot so a finger never has to hit a marker: the week or month
// under it wins, and `pan-y` leaves vertical swipes to the page.
function Scrubber({ periods, from, to }: ScrubberProps) {
    const { pinnedStart, onPin, onPreview } = useContext(SelectionContext)
    const area = usePlotArea()
    if (area === undefined || periods.length === 0) return null
    const span = toMs(to) - toMs(from)

    const periodUnder = (event: PointerEvent<SVGRectElement>) => {
        const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
        if (bounds === undefined) return null
        const share = (event.clientX - bounds.left - area.x) / area.width
        const pointed = toMs(from) + Math.min(1, Math.max(0, share)) * span
        return periodStartNear(periods, isoDate(pointed))
    }

    return (
        <rect
            data-testid="personal-bests-scrubber"
            x={area.x}
            y={area.y}
            width={area.width}
            height={area.height}
            fill="transparent"
            className="cursor-crosshair touch-pan-y"
            onPointerDown={(event) => {
                const start = periodUnder(event)
                const releases = event.pointerType === 'mouse' && start === pinnedStart
                onPin(releases ? null : start)
            }}
            onPointerMove={(event) => {
                const show = event.pointerType === 'mouse' ? onPreview : onPin
                show(periodUnder(event))
            }}
            onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') onPreview(null)
            }}
        />
    )
}

// The time axis is reversed: a lower time is faster, so faster sits higher.
// Memoized so picking a period never re-renders the plot: Recharts would replace the marker nodes and
// drop the keyboard focus.
const Plot = memo(function Plot({ item, sport, from, to, size }: PlotProps) {
    const reduceMotion = usePrefersReducedMotion()
    const periods = periodBests(item.points, granularityOf(from, to))
    const points = periods.map((period) => periodPointOf(period, item.best, sport))
    const line = points.length === 0 ? standingRecordLine(item, from, to) : points
    const goalS = item.goal?.targetTimeS ?? null
    const [low, high] = timeDomain([
        ...line.map((point) => point.y),
        ...item.points.flatMap((point) => (point.kind === 'race' ? [point.timeS] : [])),
        ...(goalS === null ? [] : [goalS]),
    ])
    const bests = new Set(periods.map((period) => period.best))
    // The axis follows the bests and the races: one slow long run would otherwise flatten the whole line.
    const otherResults = item.points
        .filter((point) => !bests.has(point) && point.timeS <= high)
        .map((point) => ({
            x: toMs(point.date),
            y: point.timeS,
            marker: point.kind === 'race' ? ('race' as const) : ('otherResult' as const),
        }))

    return (
        <ResponsiveContainer width={size?.width ?? '100%'} height={size?.height ?? '100%'}>
            <ComposedChart
                accessibilityLayer={false}
                margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            >
                <CartesianGrid vertical={false} stroke={GRID_COLOR} />
                <XAxis
                    type="number"
                    dataKey="x"
                    ticks={monthTicks(from, to)}
                    domain={[toMs(from), toMs(to)]}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                    tickFormatter={(value: number) => bucketLabel(isoDate(value), 'month')}
                    tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                />
                <YAxis
                    type="number"
                    dataKey="y"
                    reversed
                    domain={[low, high]}
                    allowDecimals={false}
                    width={56}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => formatClock(value) ?? ''}
                    tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                />
                {goalS === null ? null : (
                    <ReferenceLine
                        y={goalS}
                        stroke={GOAL_COLOR}
                        strokeDasharray="6 4"
                        strokeWidth={2}
                        label={{
                            value: `Goal ${formatClock(goalS) ?? ''}`,
                            position: 'insideBottomRight',
                            fill: GOAL_COLOR,
                            fontSize: 12,
                        }}
                    />
                )}
                <Scatter
                    data={otherResults}
                    dataKey="y"
                    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- shape is the Recharts Scatter prop that draws a custom marker
                    shape={OtherResultMarker}
                    isAnimationActive={!reduceMotion}
                />
                <Line
                    data={line}
                    dataKey="y"
                    type="linear"
                    stroke={PACE_COLOR}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={false}
                    tooltipType="none"
                    isAnimationActive={!reduceMotion}
                />
                <Scatter
                    data={points}
                    dataKey="y"
                    // oxlint-disable-next-line anti-slop/no-shape-in-symbol-names -- shape is the Recharts Scatter prop that draws a custom marker
                    shape={ResultMarker}
                    isAnimationActive={!reduceMotion}
                />
                <Scrubber periods={periods} from={from} to={to} />
            </ComposedChart>
        </ResponsiveContainer>
    )
})

export function PersonalBestsChart({
    pinnedStart,
    previewStart,
    onPin,
    onPreview,
    ...plot
}: Props) {
    const selection = useMemo(
        () => ({ pinnedStart, previewStart, onPin, onPreview }),
        [pinnedStart, previewStart, onPin, onPreview]
    )

    return (
        <SelectionContext value={selection}>
            <Plot {...plot} />
        </SelectionContext>
    )
}
