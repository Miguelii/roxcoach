import type { DashboardMode } from '@roxcoach/bff/core/constants/athlete.constants'
import {
    DASHBOARD_MODE_COOKIE,
    DASHBOARD_MODE_COOKIE_MAX_AGE,
} from '@/modules/dashboard/constants/dashboard.constants'

export const rememberDashboardMode = (mode: DashboardMode) => {
    document.cookie = `${DASHBOARD_MODE_COOKIE}=${mode}; path=/; max-age=${DASHBOARD_MODE_COOKIE_MAX_AGE}; samesite=lax`
}
