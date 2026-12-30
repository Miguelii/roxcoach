import type { Viewport } from 'next'
import { Instrument_Serif, Inter } from 'next/font/google'
import { cn } from '@/lib/utils'

const inter = Inter({
    variable: '--font-inter',
    subsets: ['latin'],
    display: 'swap',
})

const instrumentSerif = Instrument_Serif({
    variable: '--font-instrument-serif',
    subsets: ['latin'],
    weight: '400',
    display: 'swap',
})

export const viewport: Viewport = {
    themeColor: '#f7f5f3',
}

export default function LandingLayout({ children }: LayoutProps<'/'>) {
    return (
        <div
            className={cn(
                inter.variable,
                instrumentSerif.variable,
                'landing-theme min-h-dvh overflow-x-clip bg-paper font-sans text-ink'
            )}
        >
            {children}
        </div>
    )
}
