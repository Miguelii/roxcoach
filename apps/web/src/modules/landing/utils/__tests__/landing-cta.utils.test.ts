import { describe, expect, it } from 'vitest'
import { landingCta } from '@/modules/landing/utils/landing-cta.utils'

describe('landingCta', () => {
    it('leads to sign-up while sign-up is open', () => {
        expect(landingCta(true)).toEqual({ href: '/signup', label: 'Get started' })
    })

    it('leads to sign-in while sign-up is closed, where /signup is a 404', () => {
        expect(landingCta(false)).toEqual({ href: '/login', label: 'Log in' })
    })
})
