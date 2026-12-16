// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { User } from '@supabase/supabase-js'
import {
    createCorosCallbackHandler,
    createCorosStartHandler,
} from '@roxcoach/bff/modules/coros/helpers/oauth-handlers.helper'

const SITE = 'https://roxcoach.test'
const CALLBACK = `${SITE}/api/coros/oauth/callback`
const NO_ACCESS: User = {
    id: 'user-1',
    app_metadata: {},
    user_metadata: {},
    aud: 'authenticated',
    created_at: '2026-01-01T00:00:00Z',
}
const USER: User = { ...NO_ACCESS, app_metadata: { roxcoach: true } }

const request = (query = '') => new Request(`${CALLBACK}${query}`)
const location = (response: Response) => response.headers.get('location')

describe('COROS OAuth start', () => {
    it('sends the athlete to COROS with the fixed callback', async () => {
        const start = vi.fn(async () => 'https://mcpeu.coros.com/oauth2/authorize?state=s')
        const handler = createCorosStartHandler({ siteUrl: SITE, getUser: async () => USER, start })

        const response = await handler()

        expect(response.status).toBe(303)
        expect(location(response)).toBe('https://mcpeu.coros.com/oauth2/authorize?state=s')
        expect(response.headers.get('cache-control')).toBe('no-store')
        expect(start).toHaveBeenCalledWith(USER, CALLBACK)
    })

    it.each([
        ['nobody is signed in', null],
        ['the user has no access', NO_ACCESS],
    ])('starts nothing when %s', async (_case, user) => {
        const start = vi.fn(async () => 'https://mcpeu.coros.com')
        const handler = createCorosStartHandler({ siteUrl: SITE, getUser: async () => user, start })

        expect(location(await handler())).toBe(`${SITE}/login`)
        expect(start).not.toHaveBeenCalled()
    })

    it('returns to Integrations when the start fails', async () => {
        const handler = createCorosStartHandler({
            siteUrl: SITE,
            getUser: async () => USER,
            start: async () => null,
        })

        expect(location(await handler())).toBe(`${SITE}/integrations?tab=coros&coros=failed`)
    })
})

describe('COROS OAuth callback', () => {
    const setup = (user: User | null = USER) => {
        const complete = vi.fn(async () => 'connected' as const)
        const handler = createCorosCallbackHandler({
            siteUrl: SITE,
            getUser: async () => user,
            complete,
        })
        return { complete, handler }
    }

    it('passes only the OAuth parameters and returns to a fixed page', async () => {
        const { complete, handler } = setup()

        const response = await handler(
            request('?state=s&code=c&return_to=https://example.com&redirect=/x')
        )

        expect(complete).toHaveBeenCalledWith(
            USER,
            { state: 's', code: 'c', denied: false },
            CALLBACK
        )
        expect(location(response)).toBe(`${SITE}/integrations?tab=coros&coros=connected`)
        expect(response.headers.get('referrer-policy')).toBe('no-referrer')
    })

    it('reports a refusal of the athlete', async () => {
        const { complete, handler } = setup()

        await handler(request('?state=s&error=access_denied&error_description=secret'))

        expect(complete).toHaveBeenCalledWith(
            USER,
            { state: 's', code: null, denied: true },
            CALLBACK
        )
    })

    it('consumes nothing when nobody is signed in', async () => {
        const { complete, handler } = setup(null)

        expect(location(await handler(request('?state=s&code=c')))).toBe(`${SITE}/login`)
        expect(complete).not.toHaveBeenCalled()
    })

    it('returns a failure when the session lookup breaks', async () => {
        const handler = createCorosCallbackHandler({
            siteUrl: SITE,
            getUser: async () => {
                throw new Error('down')
            },
            complete: async () => 'connected',
        })

        expect(location(await handler(request('?state=s&code=c')))).toBe(
            `${SITE}/integrations?tab=coros&coros=failed`
        )
    })
})
