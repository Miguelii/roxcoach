import type { ZoneNumber } from '@roxcoach/bff/core/constants/hr-zones.constants'

export type SeriesMarkerKind = 'circle' | 'square' | 'diamond' | 'triangle' | 'cross'

type ZoneStyle = {
    color: string
    // Text that sits on the color.
    ink: string
    dash: string | undefined
    marker: SeriesMarkerKind
}

export const E1RM_HINT =
    'Estimated one-rep max: the heaviest weight you could lift once, worked out from your best set of 1 to 12 reps (Epley formula). It is an estimate, not a tested max.'

export const SYNC_POLL_INTERVAL_MS = 5000

// Default staleTime of every query; screens that need fresher data override it.
export const QUERY_STALE_TIME_MS = 30_000

// The one source of the zone colors. Each zone also differs by dash and marker, so none relies on color alone.
export const ZONE_STYLES: Record<ZoneNumber, ZoneStyle> = {
    1: {
        color: 'var(--color-slate)',
        ink: 'var(--color-on-brand)',
        dash: undefined,
        marker: 'circle',
    },
    2: {
        color: 'var(--color-blue)',
        ink: 'var(--color-on-brand)',
        dash: undefined,
        marker: 'square',
    },
    3: {
        color: 'var(--color-green-deep)',
        ink: 'var(--color-on-brand)',
        dash: undefined,
        marker: 'diamond',
    },
    4: {
        color: 'var(--color-amber)',
        ink: 'var(--color-ink)',
        dash: undefined,
        marker: 'triangle',
    },
    5: { color: 'var(--color-red)', ink: 'var(--color-on-brand)', dash: '4 3', marker: 'cross' },
}
