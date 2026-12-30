import { WEEKLY_GOALS } from '@/modules/landing/constants/example-data.constants'

export function GoalBars() {
    return (
        <ul className="flex flex-col gap-4">
            {WEEKLY_GOALS.map((goal) => (
                <li key={goal.label} className="flex flex-col gap-2 text-xs">
                    <span className="flex flex-wrap justify-between gap-x-3">
                        <span className="font-medium">{goal.label}</span>
                        <span className="text-muted-foreground tabular-nums">{goal.progress}</span>
                    </span>
                    <span className="h-1.5 rounded-full bg-sunken">
                        <span
                            className="block h-full rounded-full bg-ink"
                            style={{ width: `${goal.percent}%` }}
                        />
                    </span>
                </li>
            ))}
        </ul>
    )
}
