// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createWebEnv } from '@roxcoach/env/presets/web.env'

describe('createWebEnv', () => {
    it('falls back to the Vercel commit for NEXT_BUILD_ID', () => {
        expect(createWebEnv({ VERCEL_GIT_COMMIT_SHA: 'abc' }).NEXT_BUILD_ID).toBe('abc')
    })

    it('prefers NEXT_BUILD_ID over the Vercel commit', () => {
        const env = createWebEnv({ NEXT_BUILD_ID: 'x', VERCEL_GIT_COMMIT_SHA: 'abc' })

        expect(env.NEXT_BUILD_ID).toBe('x')
    })
})
