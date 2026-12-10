// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createRuntimeEnv } from '@roxcoach/env/presets/runtime.env'

describe('createRuntimeEnv', () => {
    it('defaults NODE_ENV to development and leaves NEXT_LOGS_PERSIST unset', () => {
        const env = createRuntimeEnv({})

        expect(env.NODE_ENV).toBe('development')
        expect(env.NEXT_LOGS_PERSIST).toBeUndefined()
    })

    it('reads NEXT_LOGS_PERSIST as a boolean', () => {
        expect(createRuntimeEnv({ NEXT_LOGS_PERSIST: 'false' }).NEXT_LOGS_PERSIST).toBe(false)
    })

    it('reads an empty NEXT_LOGS_PERSIST as unset', () => {
        expect(createRuntimeEnv({ NEXT_LOGS_PERSIST: '' }).NEXT_LOGS_PERSIST).toBeUndefined()
    })
})
