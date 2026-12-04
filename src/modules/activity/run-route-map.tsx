'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import {
    AttributionControl,
    FullscreenControl,
    LngLatBounds,
    Map as MapLibreMap,
    Marker,
    NavigationControl,
    ScaleControl,
    setWorkerUrl,
    type GeoJSONSource,
} from 'maplibre-gl'
import { useGlassScene } from '@glass-sdk/liquid-glass/react'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import { useEffect, useRef, useState } from 'react'
import { MAP_STYLE_URL, MAP_WORKER_URL } from '@/modules/activity/map-constants'
import type { RouteCoordinate } from '@/modules/activity/track-utils'

export type RunRouteMapProps = {
    coordinates: RouteCoordinate[]
    // Track point index the dot sits on (the replay or the chart cursor), null for no dot.
    dotIndex: number | null
    // Track point indices of the highlighted split.
    highlightIndices: number[]
    playing: boolean
    onTogglePlay: () => void
    onError: () => void
}

type Palette = { route: string; casing: string; highlight: string; dot: string }

const ROUTE_SOURCE = 'run-route'
const HIGHLIGHT_SOURCE = 'run-route-highlight'
const DOT_SOURCE = 'run-route-dot'
const FIT_PADDING = 40

// MapLibre paint properties take color strings, not `var(...)`, so the theme tokens are resolved.
function readPalette(): Palette {
    const styles = getComputedStyle(document.documentElement)
    const token = (name: string, fallback: string) =>
        styles.getPropertyValue(name).trim() || fallback
    return {
        route: token('--signal', '#ff5b2e'),
        casing: token('--card', '#ffffff'),
        highlight: token('--signal-deep', '#a8320f'),
        dot: token('--ink', '#121214'),
    }
}

const lineFeature = (lngLats: [number, number][]) => ({
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: lngLats },
})

const emptyCollection = () => ({ type: 'FeatureCollection' as const, features: [] })

// The positioned point at or before a track index (a point without GPS shows the last fix).
function lngLatAt(coordinates: RouteCoordinate[], index: number): [number, number] | null {
    let found: [number, number] | null = null
    for (const coordinate of coordinates) {
        if (coordinate.index > index) break
        found = coordinate.lngLat
    }
    return found ?? coordinates[0]?.lngLat ?? null
}

function markerElement(label: string, className: string) {
    const element = document.createElement('div')
    element.setAttribute('role', 'img')
    element.setAttribute('aria-label', label)
    element.className = className
    return element
}

export function RunRouteMap({
    coordinates,
    dotIndex,
    highlightIndices,
    playing,
    onTogglePlay,
    onError,
}: RunRouteMapProps) {
    const container = useRef<HTMLDivElement>(null)
    const map = useRef<MapLibreMap | null>(null)
    const failed = useRef(false)
    const onErrorRef = useRef(onError)
    const [ready, setReady] = useState(false)
    const glassScene = useGlassScene()

    useEffect(() => {
        onErrorRef.current = onError
    }, [onError])

    useEffect(() => {
        if (container.current === null || coordinates.length < 2) return
        const lngLats = coordinates.map((coordinate) => coordinate.lngLat)
        const bounds = lngLats.reduce(
            (box, lngLat) => box.extend(lngLat),
            new LngLatBounds(lngLats[0], lngLats[0])
        )
        setWorkerUrl(MAP_WORKER_URL)
        const instance = new MapLibreMap({
            container: container.current,
            style: MAP_STYLE_URL,
            bounds,
            fitBoundsOptions: { padding: FIT_PADDING },
            attributionControl: false,
            // Lets the glass tab bar read the map's pixels.
            canvasContextAttributes: { preserveDrawingBuffer: true },
            cooperativeGestures: window.matchMedia('(pointer: coarse)').matches,
        })
        map.current = instance
        instance.addControl(new NavigationControl({ showCompass: false }), 'top-left')
        instance.addControl(new FullscreenControl(), 'top-right')
        instance.addControl(new ScaleControl(), 'bottom-left')
        instance.addControl(new AttributionControl({ compact: true }), 'bottom-left')

        new Marker({
            element: markerElement(
                'Start',
                'size-4 rounded-full border-2 border-card bg-green shadow-soft'
            ),
        })
            .setLngLat(lngLats[0]!)
            .addTo(instance)
        new Marker({
            element: markerElement(
                'Finish',
                'size-4 rounded-full border-2 border-card bg-[repeating-conic-gradient(var(--color-ink)_0_25%,var(--color-card)_0_50%)] bg-[length:6px_6px] shadow-soft'
            ),
        })
            .setLngLat(lngLats.at(-1)!)
            .addTo(instance)

        instance.on('load', () => {
            const palette = readPalette()
            instance.addSource(ROUTE_SOURCE, { type: 'geojson', data: lineFeature(lngLats) })
            instance.addSource(HIGHLIGHT_SOURCE, { type: 'geojson', data: emptyCollection() })
            instance.addSource(DOT_SOURCE, { type: 'geojson', data: emptyCollection() })
            const round = { 'line-join': 'round', 'line-cap': 'round' } as const
            instance.addLayer({
                id: `${ROUTE_SOURCE}-casing`,
                type: 'line',
                source: ROUTE_SOURCE,
                layout: round,
                paint: { 'line-color': palette.casing, 'line-width': 7 },
            })
            instance.addLayer({
                id: ROUTE_SOURCE,
                type: 'line',
                source: ROUTE_SOURCE,
                layout: round,
                paint: { 'line-color': palette.route, 'line-width': 4 },
            })
            instance.addLayer({
                id: HIGHLIGHT_SOURCE,
                type: 'line',
                source: HIGHLIGHT_SOURCE,
                layout: round,
                paint: { 'line-color': palette.highlight, 'line-width': 7 },
            })
            instance.addLayer({
                id: DOT_SOURCE,
                type: 'circle',
                source: DOT_SOURCE,
                paint: {
                    'circle-radius': 6,
                    'circle-color': palette.dot,
                    'circle-stroke-color': palette.casing,
                    'circle-stroke-width': 2,
                },
            })
            setReady(true)
        })

        instance.on('error', () => {
            if (failed.current) return
            failed.current = true
            onErrorRef.current()
        })

        return () => {
            instance.remove()
            map.current = null
            setReady(false)
        }
    }, [coordinates])

    useEffect(() => {
        if (!ready || !map.current) return
        return glassScene?.addSource(map.current.getCanvas())
    }, [ready, glassScene])

    useEffect(() => {
        const source = map.current?.getSource<GeoJSONSource>(DOT_SOURCE)
        if (!ready || !source) return
        const lngLat = dotIndex === null ? null : lngLatAt(coordinates, dotIndex)
        source.setData(
            lngLat === null
                ? emptyCollection()
                : {
                      type: 'Feature',
                      properties: {},
                      geometry: { type: 'Point', coordinates: lngLat },
                  }
        )
    }, [ready, dotIndex, coordinates])

    useEffect(() => {
        const source = map.current?.getSource<GeoJSONSource>(HIGHLIGHT_SOURCE)
        if (!ready || !source) return
        const wanted = new Set(highlightIndices)
        const lngLats = coordinates.flatMap((coordinate) =>
            wanted.has(coordinate.index) ? [coordinate.lngLat] : []
        )
        source.setData(lngLats.length < 2 ? emptyCollection() : lineFeature(lngLats))
    }, [ready, highlightIndices, coordinates])

    return (
        <div data-testid="run-route-map" className="relative size-full">
            <div ref={container} className="size-full" />
            <button
                type="button"
                data-testid="run-route-replay"
                aria-label={playing ? 'Pause replay' : 'Replay run'}
                onClick={onTogglePlay}
                className="absolute right-3 bottom-8 grid size-11 place-items-center rounded-full bg-signal-strong text-primary-foreground shadow-soft transition-transform outline-none hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none"
            >
                {playing ? (
                    <IconPlayerPauseFilled aria-hidden="true" className="size-5" />
                ) : (
                    <IconPlayerPlayFilled aria-hidden="true" className="size-5" />
                )}
            </button>
        </div>
    )
}
