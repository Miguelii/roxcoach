import type { ComponentProps, ReactNode } from 'react'
import { CoachBubbles } from '@/modules/landing/components/coach-bubbles'
import { ExampleTag } from '@/modules/landing/components/example-tag'
import { FeatureScheduleArt } from '@/modules/landing/components/feature-schedule-art'
import { FeatureSourcesArt } from '@/modules/landing/components/feature-sources-art'
import { FeatureVolumeArt } from '@/modules/landing/components/feature-volume-art'
import { HatchedRow } from '@/modules/landing/components/hatched-row'

type Feature = { title: string; description: string; art: ReactNode; isExample: boolean }

const MESSAGES: ComponentProps<typeof CoachBubbles>['messages'] = [
    { from: 'athlete', text: 'How was my long run?' },
    { from: 'coach', text: '14.2 km at 5:41 /km, your longest this month.' },
    { from: 'athlete', text: 'And my strength work?' },
    { from: 'coach', text: 'Two sessions done, one to go this week.' },
]

const FEATURES: Feature[] = [
    {
        title: 'One calendar for everything',
        description: 'Runs, rides, strength and races share one calendar, so a week makes sense.',
        art: <FeatureScheduleArt />,
        isExample: true,
    },
    {
        title: 'A coach that reads your training',
        description: 'Ask in your own words and get answers based on your workouts and goals.',
        art: <CoachBubbles messages={MESSAGES} className="mx-auto w-full max-w-90" />,
        isExample: true,
    },
    {
        title: 'Your workouts, from where they are',
        description:
            'Connect the apps you already use, upload your activity files, or log sets by hand.',
        art: <FeatureSourcesArt />,
        isExample: false,
    },
    {
        title: 'Numbers you can read',
        description: 'See volume, pace, heart rate and strength change over the months.',
        art: <FeatureVolumeArt />,
        isExample: true,
    },
]

export function FeatureGrid() {
    return (
        <HatchedRow>
            <div className="grid gap-px bg-hairline md:grid-cols-2">
                {FEATURES.map((feature) => (
                    <article
                        key={feature.title}
                        className="flex min-w-0 flex-col gap-8 bg-paper px-4 py-8 sm:p-12"
                    >
                        <div className="flex flex-col gap-2">
                            <h3 className="text-xl font-semibold tracking-tight">
                                {feature.title}
                            </h3>
                            <p className="leading-6.5 text-muted-foreground">
                                {feature.description}
                            </p>
                        </div>
                        <div className="flex flex-1 flex-col justify-center">{feature.art}</div>
                        {feature.isExample && (
                            <div className="flex justify-end">
                                <ExampleTag />
                            </div>
                        )}
                    </article>
                ))}
            </div>
        </HatchedRow>
    )
}
