import { RUN_LINES } from '@/modules/compare-runs/constants/compare-runs.constants'

type Props = { run: 'first' | 'second' }

export function RunMarker({ run }: Props) {
    const { color, dash } = RUN_LINES[run]
    return (
        <svg aria-hidden="true" viewBox="0 0 22 6" className="h-1.5 w-[22px] shrink-0">
            <line
                x1="1"
                x2="21"
                y1="3"
                y2="3"
                stroke={color}
                strokeWidth="2.5"
                strokeDasharray={dash}
            />
        </svg>
    )
}
