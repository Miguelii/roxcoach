import { IconLayoutGrid, IconTargetArrow } from '@tabler/icons-react'
import { AppPreview } from '@/modules/landing/components/app-preview'
import { Capabilities } from '@/modules/landing/components/capabilities'
import { CoachQuestions } from '@/modules/landing/components/coach-questions'
import { FeatureGrid } from '@/modules/landing/components/feature-grid'
import { LandingClosing } from '@/modules/landing/components/landing-closing'
import { LandingFaq } from '@/modules/landing/components/landing-faq'
import { LandingFooter } from '@/modules/landing/components/landing-footer'
import { LandingHero } from '@/modules/landing/components/landing-hero'
import { LandingNav } from '@/modules/landing/components/landing-nav'
import { RaceTypes } from '@/modules/landing/components/race-types'
import { SectionHeading } from '@/modules/landing/components/section-heading'

export function LandingPage() {
    return (
        <div className="px-4">
            <div className="relative mx-auto max-w-265 border-x border-hairline">
                <div
                    className="absolute inset-x-0 top-10.5 border-t border-hairline"
                    aria-hidden="true"
                />
                <LandingNav />
                <main>
                    <LandingHero />
                    <AppPreview />
                    <RaceTypes />
                    <section id="features" className="scroll-mt-6">
                        <SectionHeading
                            icon={IconLayoutGrid}
                            badge="Features"
                            title="Built for clear and focused training"
                            description="Everything you do, in one place, ready when you want to look back or plan ahead."
                        />
                        <FeatureGrid />
                    </section>
                    <section>
                        <SectionHeading
                            icon={IconTargetArrow}
                            badge="Goals"
                            title="From today to the start line"
                            description="Set the goal, plan the week and check what changed."
                        />
                        <Capabilities />
                    </section>
                    <CoachQuestions />
                    <LandingFaq />
                    <LandingClosing />
                </main>
                <LandingFooter />
            </div>
        </div>
    )
}
