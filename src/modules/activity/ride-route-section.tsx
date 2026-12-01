'use client'

import { useMemo, useState, type ComponentType } from 'react'
import { toast } from 'sonner'
import type { TrackDTO } from '@/_bff/modules/training/types/progress'
import { DynamicRouteMap } from '@/modules/activity/dynamic-route-map'
import type { RunRouteMapProps } from '@/modules/activity/run-route-map'
import { RunTrackChart } from '@/modules/activity/run-track-chart'
import { routeCoordinates, toTrackSeries } from '@/modules/activity/track-utils'
import { useReplay } from '@/modules/activity/use-replay'

type MapComponentProp = ComponentType<RunRouteMapProps>

type Props = {
    track: TrackDTO | null
    avgSpeedMps: number | null
    avgHr: number | null
    MapComponent?: MapComponentProp
}

type LayoutProps = Omit<Props, 'track' | 'MapComponent'> & {
    track: TrackDTO
    MapComponent: MapComponentProp
}

const NO_HIGHLIGHT: number[] = []

function RideRouteLayout({ track, avgSpeedMps, avgHr, MapComponent }: LayoutProps) {
    const [cursorIndex, setCursorIndex] = useState<number | null>(null)
    const [mapFailed, setMapFailed] = useState(false)
    const replay = useReplay(track, setCursorIndex)

    const coordinates = useMemo(() => routeCoordinates(track), [track])
    const series = useMemo(() => toTrackSeries(track), [track])
    const showsMap = !mapFailed && coordinates.length >= 2

    const moveCursor = (index: number | null) => {
        replay.stop()
        setCursorIndex(index)
    }

    const failMap = () => {
        toast.error('Could not load the map.', { id: 'run-map' })
        setMapFailed(true)
    }

    return (
        <section data-testid="ride-route-section" aria-label="Route" className="space-y-8">
            {showsMap && (
                <div className="aspect-[4/3] overflow-hidden rounded-[var(--radius-surface-inner)] shadow-soft md:aspect-[16/9]">
                    <MapComponent
                        coordinates={coordinates}
                        dotIndex={cursorIndex}
                        highlightIndices={NO_HIGHLIGHT}
                        playing={replay.playing}
                        onTogglePlay={replay.toggle}
                        onError={failMap}
                    />
                </div>
            )}

            <RunTrackChart
                measure="speed"
                series={series}
                avgPaceSPerKm={null}
                avgSpeedMps={avgSpeedMps}
                avgHr={avgHr}
                cursorIndex={cursorIndex}
                onCursorChange={moveCursor}
            />
        </section>
    )
}

// The ride page section: the route map across the full width, then speed and heart rate over the
// distance. Without a stored track (not computed yet) it renders nothing.
export function RideRouteSection({ track, MapComponent = DynamicRouteMap, ...rest }: Props) {
    if (track === null) return null
    return <RideRouteLayout track={track} MapComponent={MapComponent} {...rest} />
}
