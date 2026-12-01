import {
    IconCalendar,
    IconChartLine,
    IconFlag,
    IconPlugConnected,
    IconSettings,
    IconTarget,
    type Icon,
} from '@tabler/icons-react'

export type NavItem = {
    href: string
    label: string
    Icon: Icon
    testId?: string
}

const DASHBOARD: NavItem = { href: '/dashboard', label: 'Dashboard', Icon: IconChartLine }
const CALENDAR: NavItem = { href: '/calendar', label: 'Calendar', Icon: IconCalendar }
const EVENTS: NavItem = { href: '/races', label: 'Events', Icon: IconFlag }
const GOALS: NavItem = { href: '/goals', label: 'Goals', Icon: IconTarget }
const INTEGRATIONS: NavItem = {
    href: '/integrations',
    label: 'Integrations',
    Icon: IconPlugConnected,
}

export const SETTINGS_NAV_ITEM: NavItem = {
    href: '/settings',
    label: 'Settings',
    Icon: IconSettings,
    testId: 'nav-settings',
}

export const DESKTOP_NAV_ITEMS: NavItem[] = [DASHBOARD, CALENDAR, EVENTS, GOALS, INTEGRATIONS]

export const MOBILE_BAR_ITEMS: NavItem[] = [DASHBOARD, CALENDAR, INTEGRATIONS]

export const MORE_NAV_ITEMS: NavItem[] = [EVENTS, GOALS, SETTINGS_NAV_ITEM]
