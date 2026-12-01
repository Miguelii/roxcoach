import { DASHBOARD_MODES, type DashboardMode } from '@/_bff/core/constants/athlete.constants'
import { addDays } from '@/_bff/core/utils/week-dates.utils'
import { DASHBOARD_MODE_COOKIE, DASHBOARD_MODE_COOKIE_MAX_AGE } from '@/modules/dashboard/constants'

// The calendar window behind the week strip and the run progress (the last five weeks). The
// server prefetch uses it too, so every caller builds the same query key.
export const weekStripWindow = (today: string) => ({ from: addDays(today, -34), to: today })

// The mode remembered in the cookie, or null when it is missing or not a mode (tampered, stale).
export const modeFromCookie = (value: string | undefined): DashboardMode | null =>
    DASHBOARD_MODES.find((mode) => mode === value) ?? null

export const rememberDashboardMode = (mode: DashboardMode) => {
    document.cookie = `${DASHBOARD_MODE_COOKIE}=${mode}; path=/; max-age=${DASHBOARD_MODE_COOKIE_MAX_AGE}; samesite=lax`
}

// Morning from 5:00, afternoon from 12:00, evening from 18:00 (night hours count as evening).
export const greetingFor = (displayName: string, hour: number) => {
    const part =
        hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'evening'
    const firstName = displayName.trim().split(/\s+/u)[0]
    return firstName ? `Good ${part}, ${firstName}` : `Good ${part}`
}

// The hour (0 to 23) of `now` in the given IANA timezone.
export const hourIn = (timezone: string, now: Date = new Date()) =>
    Number(
        new Intl.DateTimeFormat('en-GB', {
            timeZone: timezone,
            hour: 'numeric',
            hourCycle: 'h23',
        }).format(now)
    )
