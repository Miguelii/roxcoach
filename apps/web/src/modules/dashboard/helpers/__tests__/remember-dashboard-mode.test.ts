import { afterEach, describe, expect, it } from 'vitest'
import { DASHBOARD_MODE_COOKIE } from '@/modules/dashboard/constants/dashboard.constants'
import { rememberDashboardMode } from '@/modules/dashboard/helpers/remember-dashboard-mode'

describe('rememberDashboardMode', () => {
    afterEach(() => {
        document.cookie = `${DASHBOARD_MODE_COOKIE}=; path=/; max-age=0`
    })

    it('writes the mode cookie the server reads', () => {
        rememberDashboardMode('strength')

        expect(document.cookie).toContain(`${DASHBOARD_MODE_COOKIE}=strength`)
    })
})
