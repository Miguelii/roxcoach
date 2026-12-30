'use client'

import { cn } from '@/lib/utils'
import {
    CompareRunsPanel,
    RaceGoalPanel,
    WeeklyGoalsPanel,
} from '@/modules/landing/components/capability-panels'
import { RotatingCard } from '@/modules/landing/components/rotating-card'
import { CAPABILITIES } from '@/modules/landing/constants/landing.constants'
import { useAutoAdvance } from '@/modules/landing/hooks/use-auto-advance'

const PANELS = [
    { id: 'race', Panel: RaceGoalPanel, className: 'from-paper to-amber-soft' },
    { id: 'week', Panel: WeeklyGoalsPanel, className: 'from-paper to-plum-soft' },
    { id: 'compare', Panel: CompareRunsPanel, className: 'from-paper to-green-soft' },
]

export function Capabilities() {
    const { activeIndex, isRotating, advance, select } = useAutoAdvance(CAPABILITIES.length)

    return (
        <div className="landing-rotation grid gap-6 border-t border-hairline px-4 py-8 md:grid-cols-[minmax(0,313fr)_minmax(0,582fr)] md:items-center md:gap-12 md:py-11 lg:px-9 lg:pr-20">
            <div className="flex flex-col gap-4 max-md:order-last">
                {CAPABILITIES.map((capability, index) => (
                    <RotatingCard
                        key={capability.title}
                        title={capability.title}
                        description={capability.description}
                        testId={`capability-card-${index}`}
                        isActive={index === activeIndex}
                        isRotating={isRotating}
                        onSelect={() => select(index)}
                        onAdvance={advance}
                        className="border border-hairline"
                    />
                ))}
            </div>
            <div className="grid overflow-hidden rounded-xl border border-hairline md:h-105">
                {PANELS.map(({ id, Panel, className }, index) => (
                    <div
                        key={id}
                        data-testid={`capability-panel-${id}`}
                        inert={index !== activeIndex}
                        className={cn(
                            'col-start-1 row-start-1 flex min-w-0 items-center justify-center bg-linear-to-br p-4 transition-opacity duration-500 ease-spring sm:p-8',
                            className,
                            index !== activeIndex && 'opacity-0'
                        )}
                    >
                        <Panel />
                    </div>
                ))}
            </div>
        </div>
    )
}
