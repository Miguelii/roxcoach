import type { Metadata, Viewport } from 'next'
import { VercelToolbar } from '@vercel/toolbar/next'
import { Geist, Geist_Mono } from 'next/font/google'
import '@/styles/globals.css'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { Toaster } from '@/components/ui/sonner'
import { WebEnv } from '@roxcoach/env/web.env'
import { RuntimeEnv } from '@roxcoach/env/runtime.env'
import { SITE_METADATA } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { InstallPrompt } from '@/modules/pwa/components/install-prompt'
import { StandaloneZoomLock } from '@/modules/pwa/components/standalone-zoom-lock'
import { TrpcContextProvider } from '@/providers/trpc-provider'

const geist = Geist({
    variable: '--font-geist',
    subsets: ['latin'],
    display: 'swap',
})

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
    display: 'swap',
})

export const viewport: Viewport = {
    colorScheme: 'light',
    width: 'device-width',
    initialScale: 1,
    // Lets the page use the safe areas of a notched phone when it runs as an installed app.
    viewportFit: 'cover',
    themeColor: '#ffffff',
}

export const metadata: Metadata = SITE_METADATA

export default function RootLayout({ children }: LayoutProps<'/'>) {
    return (
        <html
            data-scroll-behavior="smooth"
            lang="en"
            className={cn(geist.variable, geistMono.variable, 'h-full antialiased')}
        >
            <body className="min-h-full bg-background font-sans text-foreground">
                <NuqsAdapter>
                    <TrpcContextProvider>{children}</TrpcContextProvider>
                </NuqsAdapter>
                <Toaster />
                {/* In the root layout so it is offered on the login page too, before signing in. */}
                <InstallPrompt buildId={WebEnv.NEXT_BUILD_ID ?? null} />
                <StandaloneZoomLock />
                {RuntimeEnv.NODE_ENV === 'development' && <VercelToolbar />}
            </body>
        </html>
    )
}
