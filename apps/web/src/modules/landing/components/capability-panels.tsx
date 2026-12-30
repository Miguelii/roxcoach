import { IconFlag } from '@tabler/icons-react'
import { ExampleTag } from '@/modules/landing/components/example-tag'
import { GoalBars } from '@/modules/landing/components/goal-bars'
import { RUN_COMPARISON } from '@/modules/landing/constants/example-data.constants'

const PANEL_CARD_CLASSES =
    'flex w-full max-w-100 flex-col gap-6 rounded-xl bg-card p-5 shadow-lift sm:p-7'

const RACE_FACTS = [
    { label: 'Goal', value: '44:59' },
    { label: 'Pace to hold', value: '4:30 /km' },
    { label: 'Type', value: 'Running' },
]

export function RaceGoalPanel() {
    return (
        <div className={PANEL_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-amber-soft text-amber-deep">
                    <IconFlag className="size-5" stroke={1.5} aria-hidden="true" />
                </span>
                <ExampleTag />
            </div>
            <div className="flex flex-col gap-1">
                <p className="text-xl font-semibold tracking-tight">Autumn 10K</p>
                <p className="text-sm text-muted-foreground">42 days to go</p>
            </div>
            <dl className="flex flex-col divide-y divide-hairline text-sm">
                {RACE_FACTS.map((fact) => (
                    <div key={fact.label} className="flex justify-between gap-4 py-2.5">
                        <dt className="text-muted-foreground">{fact.label}</dt>
                        <dd className="font-medium tabular-nums">{fact.value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

export function WeeklyGoalsPanel() {
    return (
        <div className={PANEL_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-semibold tracking-tight">This week</p>
                <ExampleTag />
            </div>
            <GoalBars />
        </div>
    )
}

export function CompareRunsPanel() {
    return (
        <div className={PANEL_CARD_CLASSES}>
            <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-semibold tracking-tight">Two 10K runs</p>
                <ExampleTag />
            </div>
            <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                    <tr className="text-muted-foreground">
                        <th scope="col" className="pb-2 font-normal">
                            <span className="sr-only">Metric</span>
                        </th>
                        <th scope="col" className="pb-2 font-normal">
                            First
                        </th>
                        <th scope="col" className="pb-2 font-normal">
                            Second
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {RUN_COMPARISON.map((row) => (
                        <tr key={row.label} className="border-t border-hairline">
                            <th scope="row" className="py-2.5 pr-2 font-normal">
                                {row.label}
                            </th>
                            <td className="py-2.5 pr-2 tabular-nums">{row.first}</td>
                            <td className="py-2.5 font-medium tabular-nums">{row.second}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}
