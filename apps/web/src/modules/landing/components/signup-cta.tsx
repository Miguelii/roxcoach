import type { ComponentProps } from 'react'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { WebEnv } from '@roxcoach/env/web.env'
import { cn } from '@/lib/utils'
import { LandingLink } from '@/modules/landing/components/landing-link'
import { landingCta } from '@/modules/landing/utils/landing-cta.utils'

type Props = Omit<ComponentProps<typeof LandingLink>, 'href' | 'label'>

async function SignupCtaLink(props: Props) {
    await connection()
    const cta = landingCta(WebEnv.NEXT_SIGNUP_ACCESS_CODE !== undefined)
    return <LandingLink {...props} href={cta.href} label={cta.label} />
}

export function SignupCta({ className, ...props }: Props) {
    return (
        <Suspense
            fallback={
                <LandingLink
                    {...props}
                    {...landingCta(false)}
                    className={cn(className, 'invisible')}
                />
            }
        >
            <SignupCtaLink {...props} className={className} />
        </Suspense>
    )
}
