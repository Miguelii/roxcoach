'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { IconLayoutDashboard, IconListDetails, IconLogout, IconSparkles } from '@tabler/icons-react'
import { GlassScene } from '@glass-sdk/liquid-glass/react'
import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
    DESKTOP_NAV_ITEMS,
    MOBILE_BAR_ITEMS,
    MORE_NAV_ITEMS,
    SETTINGS_NAV_ITEM,
    type NavItem,
} from '@/components/app-nav-items'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import type { DashboardMode } from '@/_bff/core/constants/athlete.constants'
import { useTRPC } from '@/lib/trpc'
import { cn } from '@/lib/utils'
import { MobileNav } from '@/components/mobile-nav'
import { MoreNavDrawer } from '@/components/more-nav-drawer'
import { DashboardModeDrawer } from '@/modules/dashboard/dashboard-mode-drawer'
import { DashboardModeToggle } from '@/modules/dashboard/dashboard-mode-toggle'
import { useCoachPanel } from '@/modules/coach/coach-panel-context'

type Props = {
    children: React.ReactNode
    isAdmin: boolean
    rememberedDashboardMode?: DashboardMode | null
}

const LOGS_NAV_ITEM: NavItem = {
    href: '/logs',
    label: 'Logs',
    Icon: IconListDetails,
    testId: 'nav-logs',
}

export function AppShell({ children, isAdmin, rememberedDashboardMode = null }: Props) {
    const {
        open: coachOpen,
        setOpen: setCoachOpen,
        enabled: coachEnabled,
        setEnabled: setCoachEnabled,
    } = useCoachPanel()
    const pathname = usePathname()
    const router = useRouter()
    const trpc = useTRPC()
    const queryClient = useQueryClient()
    const logout = useMutation(trpc.auth.logout.mutationOptions())
    const desktopNavItems = isAdmin ? [...DESKTOP_NAV_ITEMS, LOGS_NAV_ITEM] : DESKTOP_NAV_ITEMS
    const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
    const activeIndex = desktopNavItems.findIndex((item) => isActive(item.href))
    const moreActive = MORE_NAV_ITEMS.some((item) => isActive(item.href))
    const [moreOpen, setMoreOpen] = useState(false)
    const [modeOpen, setModeOpen] = useState(false)

    const onLogout = async () => {
        const request: Promise<{ status: 200 }> = logout.mutateAsync()
        try {
            await request
        } catch {
            toast.error('Could not log out. Please try again.')
            return
        }
        queryClient.clear()
        router.replace('/login')
        router.refresh()
    }

    return (
        <GlassScene
            appearance="light"
            className="min-h-dvh bg-background md:grid md:grid-cols-[15rem_minmax(0,1fr)]"
        >
            <aside className="sticky top-0 hidden h-dvh flex-col border-r border-hairline bg-sidebar px-4 py-6 md:flex">
                <Link href="/dashboard" className="display px-3 text-2xl font-extrabold text-ink">
                    ROXCOACH
                </Link>

                <nav
                    aria-label="Primary"
                    data-testid="nav-desktop"
                    className="relative mt-10 flex flex-col gap-1"
                >
                    {activeIndex >= 0 ? (
                        <span
                            aria-hidden="true"
                            data-testid="nav-desktop-indicator"
                            style={{
                                transform: `translateY(calc(${activeIndex} * (100% + 0.25rem)))`,
                            }}
                            className="pointer-events-none absolute inset-x-0 top-0 h-11 rounded-[var(--radius-surface-inner)] bg-sidebar-selected transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
                        />
                    ) : null}
                    {desktopNavItems.map(({ href, label, Icon, testId }) => (
                        <Link
                            key={href}
                            data-testid={testId}
                            href={href}
                            prefetch={true}
                            aria-current={isActive(href) ? 'page' : undefined}
                            className={cn(
                                'relative flex h-11 items-center gap-3 rounded-[var(--radius-surface-inner)] px-3 text-sm font-medium transition-colors duration-300',
                                isActive(href)
                                    ? 'text-ink'
                                    : 'text-muted-foreground hover:bg-ink/4 hover:text-foreground'
                            )}
                        >
                            <Icon className="size-5" />
                            {label}
                        </Link>
                    ))}
                    <div className="flex h-11 items-center gap-3 px-3 text-sm font-medium text-muted-foreground">
                        <IconSparkles className="size-5" />
                        <span id="coach-toggle-label" className="flex-1">
                            Coach
                        </span>
                        <Switch
                            data-testid="coach-toggle"
                            aria-labelledby="coach-toggle-label"
                            checked={coachEnabled}
                            onCheckedChange={setCoachEnabled}
                        />
                    </div>
                </nav>

                <div className="mt-auto space-y-4 border-t border-hairline pt-4">
                    <div className="space-y-1.5 px-1">
                        <p className="eyebrow text-muted-foreground">Dashboard</p>
                        <DashboardModeToggle
                            testIdPrefix="nav-mode"
                            compact
                            initialMode={rememberedDashboardMode}
                        />
                    </div>
                    <Link
                        href={SETTINGS_NAV_ITEM.href}
                        data-testid={SETTINGS_NAV_ITEM.testId}
                        prefetch={true}
                        aria-current={isActive(SETTINGS_NAV_ITEM.href) ? 'page' : undefined}
                        className={cn(
                            'flex h-9 items-center gap-3 rounded-[var(--radius-surface-inner)] px-3 text-sm font-medium transition-colors',
                            isActive(SETTINGS_NAV_ITEM.href)
                                ? 'bg-sidebar-selected text-ink'
                                : 'text-muted-foreground hover:bg-ink/4 hover:text-foreground'
                        )}
                    >
                        <SETTINGS_NAV_ITEM.Icon className="size-5" aria-hidden="true" />
                        {SETTINGS_NAV_ITEM.label}
                    </Link>
                    <Button
                        variant="ghost"
                        data-testid="logout-button"
                        disabled={logout.isPending}
                        onClick={onLogout}
                        className="w-full justify-start gap-3 px-3 text-muted-foreground"
                    >
                        <IconLogout className="size-5" aria-hidden="true" />
                        Log out
                    </Button>
                </div>
            </aside>

            <div className="min-w-0">
                <header className="sticky top-0 z-30 flex h-14 items-center border-b border-hairline bg-paper/95 px-4 backdrop-blur md:hidden">
                    <Link href="/dashboard" className="display text-xl font-extrabold text-ink">
                        ROXCOACH
                    </Link>
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label="Change dashboard"
                        data-testid="header-dashboard-mode"
                        onClick={() => setModeOpen(true)}
                        className="ml-auto"
                    >
                        <IconLayoutDashboard className="size-5" aria-hidden="true" />
                    </Button>
                </header>

                <div className="pb-24 md:pb-6">{children}</div>
            </div>

            <MobileNav
                items={MOBILE_BAR_ITEMS}
                isActive={isActive}
                onCoach={() => setCoachOpen(true)}
                onMore={() => setMoreOpen(true)}
                moreActive={moreActive}
                coachOpen={coachOpen}
                moreOpen={moreOpen}
            />
            <MoreNavDrawer
                open={moreOpen}
                onOpenChange={setMoreOpen}
                items={MORE_NAV_ITEMS}
                isActive={isActive}
                isLoggingOut={logout.isPending}
                onLogout={onLogout}
            />
            <DashboardModeDrawer
                open={modeOpen}
                onOpenChange={setModeOpen}
                initialMode={rememberedDashboardMode}
            />
        </GlassScene>
    )
}
