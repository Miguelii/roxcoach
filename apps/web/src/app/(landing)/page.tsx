import type { Metadata } from 'next'
import { LandingPage } from '@/modules/landing/components/landing-page'

export const metadata: Metadata = {
    title: { absolute: 'Roxcoach: every workout, one clear picture' },
    alternates: { canonical: '/' },
}

export default function Page() {
    return <LandingPage />
}
