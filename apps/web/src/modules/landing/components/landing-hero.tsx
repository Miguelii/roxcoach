import { SignupCta } from '@/modules/landing/components/signup-cta'

export function LandingHero() {
    return (
        <section className="relative flex flex-col items-center px-5 pt-16 pb-14 text-center sm:pt-38 sm:pb-20">
            <h1
                data-testid="landing-title"
                className="landing-serif max-w-187 text-[42px] text-balance sm:text-6xl lg:text-[80px] lg:leading-[96px]"
            >
                Every workout, one clear picture
            </h1>
            <p className="mt-5 max-w-126 text-base leading-7 font-medium text-balance text-muted-foreground sm:text-lg">
                Runs, rides and strength in one place, with a coach that knows your goals.
            </p>
            <div className="relative mt-9 sm:mt-10">
                <div
                    className="landing-glow absolute top-2 left-1/2 h-60 w-90 -translate-x-1/2"
                    aria-hidden="true"
                />
                <div
                    className="landing-rings absolute -top-14 left-1/2 h-60 w-80 -translate-x-1/2"
                    aria-hidden="true"
                />
                <SignupCta testId="landing-hero-cta" size="lg" className="relative" />
            </div>
        </section>
    )
}
