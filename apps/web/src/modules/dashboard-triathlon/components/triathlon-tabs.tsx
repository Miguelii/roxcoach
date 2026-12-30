'use client'

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
    TRIATHLON_VIEWS,
    type TriathlonView,
} from '@/modules/dashboard/constants/dashboard.constants'

type Props = {
    value: TriathlonView
    onChange?: (view: TriathlonView) => void
}

const VIEW_LABELS: Record<TriathlonView, string> = {
    overview: 'Overview',
    run: 'Run',
    bike: 'Bike',
}

const asView = (value: string) => TRIATHLON_VIEWS.find((view) => view === value)

export function TriathlonTabs({ value, onChange }: Props) {
    return (
        <Tabs
            value={value}
            onValueChange={(next) => {
                const view = asView(next)
                if (view !== undefined) onChange?.(view)
            }}
        >
            <TabsList
                aria-label="Triathlon dashboard"
                className="grid h-auto w-full grid-cols-3 sm:w-fit"
            >
                {TRIATHLON_VIEWS.map((view) => (
                    <TabsTrigger
                        key={view}
                        value={view}
                        data-testid={`triathlon-tab-${view}`}
                        className="h-11 sm:h-9 sm:px-5"
                    >
                        {VIEW_LABELS[view]}
                    </TabsTrigger>
                ))}
            </TabsList>
        </Tabs>
    )
}
