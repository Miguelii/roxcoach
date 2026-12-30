import { AppFrame } from '@/modules/landing/components/app-frame'
import { GoalBars } from '@/modules/landing/components/goal-bars'
import { WeeklyDistanceBars } from '@/modules/landing/components/weekly-distance-bars'
import { WEEK_STATS } from '@/modules/landing/constants/example-data.constants'

export function PreviewDashboard() {
    return (
        <AppFrame section="Dashboard" title="Good morning">
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {WEEK_STATS.map((stat) => (
                    <li
                        key={stat.label}
                        className="flex flex-col gap-2 rounded-xl border border-hairline p-3 md:p-4"
                    >
                        <span className="text-xs text-muted-foreground">{stat.label}</span>
                        <span className="text-xl font-semibold tracking-tight tabular-nums md:text-2xl">
                            {stat.value}{' '}
                            <span className="text-xs font-normal text-muted-foreground">
                                {stat.unit}
                            </span>
                        </span>
                    </li>
                ))}
            </ul>
            <div className="grid flex-1 gap-3 md:grid-cols-2">
                <div className="flex flex-col gap-5 rounded-xl border border-hairline p-4 md:p-5">
                    <p className="text-sm font-semibold">Weekly goals</p>
                    <GoalBars />
                </div>
                <div className="hidden flex-col gap-5 rounded-xl border border-hairline p-5 md:flex">
                    <p className="text-sm font-semibold">Running distance, km per week</p>
                    <div className="flex-1">
                        <WeeklyDistanceBars />
                    </div>
                </div>
            </div>
        </AppFrame>
    )
}
