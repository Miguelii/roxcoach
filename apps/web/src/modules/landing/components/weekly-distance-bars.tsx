import { WEEKLY_RUN_KM } from '@/modules/landing/constants/example-data.constants'

const CHART_TOP_KM = 40

export function WeeklyDistanceBars() {
    return (
        <ul className="flex h-full min-h-32 items-end gap-2 sm:gap-3">
            {WEEKLY_RUN_KM.map(({ week, km }) => (
                <li key={week} className="flex h-full flex-1 flex-col items-center gap-1.5">
                    <span className="flex w-full flex-1 items-end justify-center">
                        <span
                            className="flex w-full max-w-6 justify-center rounded-t-sm bg-ink"
                            style={{ height: `${(km / CHART_TOP_KM) * 100}%` }}
                        />
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">{km}</span>
                </li>
            ))}
        </ul>
    )
}
