import { AUTH_PAGE_PATH, SIGNUP_PAGE_PATH } from '@roxcoach/bff/core/constants/auth.constants'

type LandingCta = { href: string; label: string }

export const landingCta = (isSignupOpen: boolean): LandingCta =>
    isSignupOpen
        ? { href: SIGNUP_PAGE_PATH, label: 'Get started' }
        : { href: AUTH_PAGE_PATH, label: 'Log in' }
