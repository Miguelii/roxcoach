import { PACE_COLOR } from '@/modules/dashboard/progress/series-styles'

export type PointMarker = 'newBest' | 'otherRun' | 'race'

type Props = {
    marker: PointMarker
    x?: number
    y?: number
}

export const POINT_MARKERS: PointMarker[] = ['newBest', 'otherRun', 'race']

export const POINT_MARKER_LABELS: Record<PointMarker, string> = {
    newBest: 'New best in a run',
    otherRun: 'Other run',
    race: 'Race result',
}

const RACE_RESULT_COLOR = 'var(--color-signal-deep)'

const R = 4.5

export function PersonalBestMarker({ marker, x = 0, y = 0 }: Props) {
    const at = `translate(${x} ${y})`
    if (marker === 'race')
        return (
            <polygon
                transform={at}
                points={`0,${-R - 1.5} ${R + 1.5},0 0,${R + 1.5} ${-R - 1.5},0`}
                fill={RACE_RESULT_COLOR}
            />
        )
    if (marker === 'newBest') return <circle transform={at} r={R} fill={PACE_COLOR} />
    return (
        <circle
            transform={at}
            r={R - 0.75}
            fill="var(--color-card)"
            stroke={PACE_COLOR}
            strokeWidth={1.5}
        />
    )
}
