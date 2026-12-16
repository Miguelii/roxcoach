import { PACE_COLOR } from '@/modules/dashboard/progress/series-styles'

export type PointMarker = 'newRecord' | 'periodBest' | 'race' | 'otherResult'

type Props = {
    marker: PointMarker
    x?: number
    y?: number
}

export const POINT_MARKERS: PointMarker[] = ['newRecord', 'periodBest', 'race', 'otherResult']

export const POINT_MARKER_LABELS: Record<PointMarker, string> = {
    newRecord: 'New record',
    periodBest: 'Best of the period',
    race: 'Best in a race',
    otherResult: 'Other results',
}

const RACE_RESULT_COLOR = 'var(--color-signal-deep)'

const R = 4.5

const OTHER_RESULT_RADIUS = 2.5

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
    if (marker === 'newRecord') return <circle transform={at} r={R} fill={PACE_COLOR} />
    if (marker === 'otherResult')
        return (
            <circle
                transform={at}
                r={OTHER_RESULT_RADIUS}
                fill="var(--color-muted-foreground)"
                fillOpacity={0.35}
            />
        )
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
