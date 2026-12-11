'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { GlassTab, GlassTabBar } from '@glass-sdk/liquid-glass/react'
import { IconDots, IconSparkles, type Icon } from '@tabler/icons-react'
import { usePrefersReducedTransparency } from '@/hooks/use-prefers-reduced-transparency'
import { cn } from '@/lib/utils'

type MobileNavItem = {
    href: string
    label: string
    Icon: Icon
}

type Props = {
    items: MobileNavItem[]
    isActive: (href: string) => boolean
    moreActive: boolean
    coachOpen: boolean
    moreOpen: boolean
    onCoach: () => void
    onMore: () => void
}

const COACH_TAB = 'coach'
const MORE_TAB = 'more'
const COACH_SLOT = 2
const NAV_ICON_STROKE = 1.5

// The library captures the pointer on press, so a click can land on the bar instead of on the tab.
function tabValueAt({ target, currentTarget, clientX }: React.MouseEvent<HTMLElement>) {
    const tab =
        (target instanceof Element ? target.closest<HTMLElement>('[data-value]') : null) ??
        [...currentTarget.querySelectorAll<HTMLElement>('[data-value]')].find((element) => {
            const { left, right } = element.getBoundingClientRect()
            return clientX >= left && clientX < right
        })
    return tab?.dataset.value
}

export function MobileNav({
    items,
    isActive,
    moreActive,
    coachOpen,
    moreOpen,
    onCoach,
    onMore,
}: Props) {
    const router = useRouter()
    const pathname = usePathname()
    const reducedTransparency = usePrefersReducedTransparency()
    const valueAtPress = useRef<string | null>(null)
    const [pendingHref, setPendingHref] = useState<string | null>(null)
    const [pendingPath, setPendingPath] = useState(pathname)
    const [lastTab, setLastTab] = useState(items[0]?.href ?? MORE_TAB)

    if (pathname !== pendingPath) {
        setPendingPath(pathname)
        setPendingHref(null)
    }

    const routeTab =
        items.find((item) => isActive(item.href))?.href ?? (moreActive ? MORE_TAB : null)
    if (routeTab !== null && routeTab !== lastTab) setLastTab(routeTab)

    const pageTab = pendingHref ?? routeTab ?? lastTab
    const openTab = moreOpen ? MORE_TAB : pageTab
    const value = coachOpen ? COACH_TAB : openTab

    const selectTab = (tab: string) => {
        if (tab === COACH_TAB) return onCoach()
        if (tab === MORE_TAB) return onMore()
        if (tab === pathname) return
        setPendingHref(tab)
        router.push(tab)
    }

    // The bar only reports changes, so a tap on the selected tab (More on /goals) is handled here.
    const onClickCapture = (event: React.MouseEvent<HTMLElement>) => {
        const before = valueAtPress.current ?? value
        valueAtPress.current = null
        if (tabValueAt(event) === before) selectTab(before)
    }

    const tabs = items.map(({ href, label, Icon }) => (
        <GlassTab
            key={href}
            value={href}
            data-testid={`nav-mobile-link-${href.slice(1)}`}
            icon={<Icon stroke={NAV_ICON_STROKE} />}
            label={label}
        />
    ))

    return (
        <nav
            aria-label="Primary"
            data-testid="nav-mobile"
            onPointerDownCapture={() => {
                valueAtPress.current = value
            }}
            onClickCapture={onClickCapture}
            className="fixed inset-x-4 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 md:hidden"
        >
            {/* Tabs are buttons and router.prefetch skips the page data, so these links fetch it. */}
            {items.map(({ href }) => (
                <Link
                    key={href}
                    href={href}
                    prefetch={true}
                    aria-hidden="true"
                    tabIndex={-1}
                    className="pointer-events-none absolute inset-0 opacity-0"
                />
            ))}
            <GlassTabBar
                aria-label="Pages"
                data-testid="nav-mobile-bar"
                value={value}
                onValueChange={selectTab}
                labelsInGlass={!reducedTransparency}
                className={cn(
                    'w-full font-normal text-ink',
                    reducedTransparency &&
                        'bg-card shadow-lift [&_[aria-selected=true]]:bg-muted [&_[data-lg-canvas]]:hidden!'
                )}
            >
                {tabs.slice(0, COACH_SLOT)}
                <GlassTab
                    value={COACH_TAB}
                    data-testid="nav-coach"
                    aria-label="Open coach chat"
                    className="[--lg-tab-icon-size:44px]"
                    icon={<CoachIcon />}
                    label={null}
                />
                {tabs.slice(COACH_SLOT)}
                <GlassTab
                    value={MORE_TAB}
                    data-testid="nav-more"
                    aria-label="Open more"
                    icon={<IconDots stroke={NAV_ICON_STROKE} />}
                    label="More"
                />
            </GlassTabBar>
        </nav>
    )
}

// One SVG: the glass draws the icons behind the page's own backgrounds, which would cover them.
function CoachIcon() {
    return (
        <svg viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="22" className="fill-ink" />
            <IconSparkles x={10} y={10} width={24} height={24} className="text-paper" />
        </svg>
    )
}
