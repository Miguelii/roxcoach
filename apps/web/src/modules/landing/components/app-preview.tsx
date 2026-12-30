'use client'

import { cn } from '@/lib/utils'
import { HatchedRow } from '@/modules/landing/components/hatched-row'
import { PreviewCalendar } from '@/modules/landing/components/preview-calendar'
import { PreviewCoach } from '@/modules/landing/components/preview-coach'
import { PreviewDashboard } from '@/modules/landing/components/preview-dashboard'
import { RotatingCard } from '@/modules/landing/components/rotating-card'
import { PREVIEW_CARDS } from '@/modules/landing/constants/landing.constants'
import { useAutoAdvance } from '@/modules/landing/hooks/use-auto-advance'

const SCREENS = [
    { id: 'dashboard', Screen: PreviewDashboard },
    { id: 'calendar', Screen: PreviewCalendar },
    { id: 'coach', Screen: PreviewCoach },
]

export function AppPreview() {
    const { activeIndex, isRotating, advance, select } = useAutoAdvance(PREVIEW_CARDS.length)

    return (
        <section aria-label="App preview" className="landing-rotation relative">
            <div className="mx-2 mb-8 grid overflow-hidden rounded-xl bg-card shadow-soft md:min-h-140 lg:mx-12 lg:mb-16">
                {SCREENS.map(({ id, Screen }, index) => (
                    <div
                        key={id}
                        data-testid={`preview-screen-${id}`}
                        inert={index !== activeIndex}
                        className={cn(
                            'col-start-1 row-start-1 min-w-0 transition-opacity duration-500 ease-spring',
                            index !== activeIndex && 'opacity-0'
                        )}
                    >
                        <Screen />
                    </div>
                ))}
            </div>
            <HatchedRow>
                <div className="grid divide-y divide-hairline md:grid-cols-3 md:divide-x md:divide-y-0">
                    {PREVIEW_CARDS.map((card, index) => (
                        <RotatingCard
                            key={card.title}
                            title={card.title}
                            description={card.description}
                            testId={`preview-card-${index}`}
                            isActive={index === activeIndex}
                            isRotating={isRotating}
                            onSelect={() => select(index)}
                            onAdvance={advance}
                        />
                    ))}
                </div>
            </HatchedRow>
        </section>
    )
}
