import { PACE_COLOR } from '@/modules/dashboard-progress/constants/series-styles.constants'

export type PointMarker = 'currentRecord' | 'newRecord' | 'periodBest' | 'race' | 'otherResult'

type Props = {
    marker: PointMarker
    currentRecord?: boolean
    x?: number
    y?: number
    testId?: string
}

export const POINT_MARKERS: PointMarker[] = [
    'currentRecord',
    'newRecord',
    'periodBest',
    'race',
    'otherResult',
]

export const POINT_MARKER_LABELS: Record<PointMarker, string> = {
    currentRecord: 'Current record',
    newRecord: 'New record',
    periodBest: 'Best of the period',
    race: 'Race result',
    otherResult: 'Other results',
}

const RACE_RESULT_COLOR = 'var(--color-signal-deep)'

const CURRENT_RECORD_COLOR = 'var(--color-green)'

const R = 4.5

const OTHER_RESULT_RADIUS = 2.5

export function PersonalBestMarker({ marker, currentRecord = false, x = 0, y = 0, testId }: Props) {
    const at = `translate(${x} ${y})`
    if (marker === 'currentRecord')
        return <circle data-testid={testId} transform={at} r={R} fill={CURRENT_RECORD_COLOR} />
    if (marker === 'race')
        return (
            <polygon
                data-testid={testId}
                transform={at}
                points={`0,${-R - 1.5} ${R + 1.5},0 0,${R + 1.5} ${-R - 1.5},0`}
                fill={currentRecord ? CURRENT_RECORD_COLOR : RACE_RESULT_COLOR}
            />
        )
    if (marker === 'newRecord')
        return (
            <circle
                data-testid={testId}
                transform={at}
                r={R}
                fill={currentRecord ? CURRENT_RECORD_COLOR : PACE_COLOR}
            />
        )
    if (marker === 'otherResult')
        return (
            <circle
                data-testid={testId}
                transform={at}
                r={OTHER_RESULT_RADIUS}
                fill="var(--color-muted-foreground)"
                fillOpacity={0.35}
            />
        )
    return (
        <circle
            data-testid={testId}
            transform={at}
            r={R - 0.75}
            fill="var(--color-card)"
            stroke={currentRecord ? CURRENT_RECORD_COLOR : PACE_COLOR}
            strokeWidth={1.5}
        />
    )
}
