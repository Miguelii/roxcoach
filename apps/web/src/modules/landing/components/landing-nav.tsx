import { AUTH_PAGE_PATH } from '@roxcoach/bff/core/constants/auth.constants'
import { LandingLink } from '@/modules/landing/components/landing-link'
import { NAV_LINKS } from '@/modules/landing/constants/landing.constants'

export function LandingNav() {
    return (
        <header className="pointer-events-none sticky top-0 z-20 flex justify-center px-4 pt-4">
            <nav
                aria-label="Main"
                className="pointer-events-auto flex h-13 w-full max-w-175 items-center justify-between rounded-full bg-paper/80 pr-2 pl-4 shadow-lift ring-2 ring-card backdrop-blur-xl"
            >
                <div className="flex items-center gap-5">
                    <span className="text-xl font-medium tracking-tight">Roxcoach</span>
                    <ul className="hidden items-center gap-4 sm:flex">
                        {NAV_LINKS.map((link) => (
                            <li key={link.href}>
                                <a
                                    href={link.href}
                                    className="rounded-sm text-[13px] font-medium text-muted-foreground transition-colors duration-200 hover:text-ink"
                                >
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
                <LandingLink
                    href={AUTH_PAGE_PATH}
                    label="Log in"
                    testId="landing-login"
                    tone="light"
                    className="h-9 px-4 text-[13px] sm:h-9"
                />
            </nav>
        </header>
    )
}
