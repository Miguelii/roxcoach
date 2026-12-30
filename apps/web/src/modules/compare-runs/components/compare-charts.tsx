'use client'

import { useMemo, useState } from 'react'
import type { TrackDTO } from '@roxcoach/bff/modules/training/types/progress'
import { formatPaceSeconds } from '@roxcoach/bff/core/utils/formatters.utils'
import { SERIES_CONFIG } from '@/modules/activity/constants/track-chart.constants'
import {
    hasSeries,
    toTrackSeries,
    type TrackSeriesPoint,
} from '@/modules/activity/utils/track.utils'
import { CompareChart } from '@/modules/compare-runs/components/compare-chart'
import type { RunLabels } from '@/modules/compare-runs/utils/run-labels.utils'

export type ChartedRun = {
    track: TrackDTO | null
    avgPaceSPerKm: number | null
    avgHr: number | null
}

type Props = {
    first: ChartedRun
    second: ChartedRun
    dates: RunLabels
    names: RunLabels
}

const UNAVAILABLE = 'unavailable'

const isChartable = (series: TrackSeriesPoint[], key: 'paceSPerKm' | 'hr') =>
    hasSeries(series, key) && series.some((point) => point.km > 0)

const bpmLabel = (bpm: number | null) => (bpm === null ? null : `${Math.round(bpm)} bpm`)

export function CompareCharts({ first, second, dates, names }: Props) {
    const [cursorKm, setCursorKm] = useState<number | null>(null)
    const firstSeries = useMemo(
        () => (first.track === null ? [] : toTrackSeries(first.track)),
        [first.track]
    )
    const secondSeries = useMemo(
        () => (second.track === null ? [] : toTrackSeries(second.track)),
        [second.track]
    )

    const charts = [
        {
            id: 'pace' as const,
            key: 'paceSPerKm' as const,
            firstAverage: formatPaceSeconds(first.avgPaceSPerKm),
            secondAverage: formatPaceSeconds(second.avgPaceSPerKm),
        },
        {
            id: 'hr' as const,
            key: 'hr' as const,
            firstAverage: bpmLabel(first.avgHr),
            secondAverage: bpmLabel(second.avgHr),
        },
    ]

    return (
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-6">
            {charts.map(({ id, key, firstAverage, secondAverage }) => {
                const { label } = SERIES_CONFIG[id]
                const firstMissing = !isChartable(firstSeries, key)
                const secondMissing = !isChartable(secondSeries, key)
                const missingIn =
                    firstMissing && secondMissing
                        ? 'both runs'
                        : firstMissing
                          ? names.first
                          : names.second

                return (
                    <section key={id} aria-label={label} className="flex min-w-0 flex-col gap-3">
                        <h2 className="display text-3xl">{label}</h2>
                        {firstMissing || secondMissing ? (
                            <p
                                data-testid={`compare-chart-${id}-unavailable`}
                                className="text-sm text-muted-foreground"
                            >
                                {label} over the distance is unavailable for {missingIn}.
                            </p>
                        ) : (
                            <CompareChart
                                id={id}
                                first={firstSeries}
                                second={secondSeries}
                                dates={dates}
                                summary={`${label} over the distance. ${dates.first} average ${firstAverage ?? UNAVAILABLE}, ${dates.second} average ${secondAverage ?? UNAVAILABLE}.`}
                                cursorKm={cursorKm}
                                onCursorChange={setCursorKm}
                            />
                        )}
                    </section>
                )
            })}
        </div>
    )
}
