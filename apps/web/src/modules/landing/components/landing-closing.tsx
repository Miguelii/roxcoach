import { SignupCta } from '@/modules/landing/components/signup-cta'

export function LandingClosing() {
    return (
        <section className="landing-hatch flex flex-col items-center gap-4 border-y border-hairline px-5 py-18 text-center sm:py-20">
            <h2 className="max-w-140 text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
                Ready for your next start line?
            </h2>
            <p className="max-w-117 leading-7 font-medium text-balance text-muted-foreground">
                Bring your workouts together, set your goal and see how far you have come.
            </p>
            <SignupCta testId="landing-closing-cta" className="mt-4 min-w-44" />
        </section>
    )
}
