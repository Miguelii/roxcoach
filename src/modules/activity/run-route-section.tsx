'use client'

import dynamic from 'next/dynamic'
import { useMemo, useState, type ComponentType } from 'react'
import { toast } from 'sonner'
import type { LapDTO } from '@/_bff/modules/training/types'
import type { TrackDTO } from '@/_bff/modules/training/types/progress'
import { Skeleton } from '@/components/ui/skeleton'
import type { RunRouteMapProps } from '@/modules/activity/run-route-map'
import { RunSplits, SplitsTable } from '@/modules/activity/run-splits'
import { RunTrackChart } from '@/modules/activity/run-track-chart'
import {
    hasSeries,
    indicesInRange,
    lapDistanceRanges,
    routeCoordinates,
    toTrackSeries,
} from '@/modules/activity/track-utils'
import { useReplay } from '@/modules/activity/use-replay'

type MapComponentProp = ComponentType<RunRouteMapProps>

type Props = {
    track: TrackDTO | null
    laps: LapDTO[]
    avgSpeedMps: number | null
    avgHr: number | null
    MapComponent?: MapComponentProp
}

type LayoutProps = Omit<Props, 'track' | 'MapComponent'> & {
    track: TrackDTO
    MapComponent: MapComponentProp
}

const DynamicRunRouteMap = dynamic(
    () => import('@/modules/activity/run-route-map').then((module) => module.RunRouteMap),
    { ssr: false, loading: () => <Skeleton className="size-full" /> }
)

function RunRouteLayout({ track, laps, avgSpeedMps, avgHr, MapComponent }: LayoutProps) {
    const [cursorIndex, setCursorIndex] = useState<number | null>(null)
    const [highlightedLap, setHighlightedLap] = useState<number | null>(null)
    const [mapFailed, setMapFailed] = useState(false)
    const replay = useReplay(track, setCursorIndex)

    const coordinates = useMemo(() => routeCoordinates(track), [track])
    const series = useMemo(() => toTrackSeries(track), [track])
    const highlightIndices = useMemo(() => {
        const range = lapDistanceRanges(laps).find((lap) => lap.lapIndex === highlightedLap)
        return range ? indicesInRange(track, range.fromM, range.toM) : []
    }, [track, laps, highlightedLap])

    const showsMap = !mapFailed && coordinates.length >= 2
    const showsChart = hasSeries(series, 'paceSPerKm') || hasSeries(series, 'hr')

    if (!showsMap && !showsChart) return <RunSplits laps={laps} />

    const moveCursor = (index: number | null) => {
        replay.stop()
        setCursorIndex(index)
    }

    const highlightLap = (lapIndex: number | null) => {
        replay.stop()
        setHighlightedLap(lapIndex)
    }

    const failMap = () => {
        toast.error('Could not load the map.', { id: 'run-map' })
        setMapFailed(true)
    }

    return (
        <section data-testid="run-route-section" aria-label="Route" className="space-y-8">
            {showsMap ? (
                <div className="grid gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:gap-y-3">
                    <div className="aspect-[4/3] overflow-hidden rounded-[var(--radius-surface-inner)] shadow-soft lg:col-span-2 lg:col-start-2 lg:row-start-2 lg:aspect-auto lg:min-h-[360px]">
                        <MapComponent
                            coordinates={coordinates}
                            dotIndex={cursorIndex}
                            highlightIndices={highlightIndices}
                            playing={replay.playing}
                            onTogglePlay={replay.toggle}
                            onError={failMap}
                        />
                    </div>
                    <SplitsTable
                        laps={laps}
                        highlightedLap={highlightedLap}
                        onHighlightLap={highlightLap}
                        className="lg:contents"
                        cardClassName="lg:col-start-1 lg:row-start-2 lg:max-h-[560px] lg:overflow-y-auto"
                    />
                </div>
            ) : (
                <SplitsTable
                    laps={laps}
                    highlightedLap={highlightedLap}
                    onHighlightLap={highlightLap}
                />
            )}

            <RunTrackChart
                series={series}
                avgPaceSPerKm={avgSpeedMps ? 1000 / avgSpeedMps : null}
                avgHr={avgHr}
                cursorIndex={cursorIndex}
                onCursorChange={moveCursor}
            />
        </section>
    )
}

// The run page section with the route map, the splits beside it and the pace and heart rate chart
// below. Without a stored track (not computed yet) it keeps the per kilometre splits and charts.
export function RunRouteSection({ track, MapComponent = DynamicRunRouteMap, ...rest }: Props) {
    if (track === null) return <RunSplits laps={rest.laps} />
    return <RunRouteLayout track={track} MapComponent={MapComponent} {...rest} />
}
