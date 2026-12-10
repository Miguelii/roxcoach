// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSyncApiClientEnv } from '@roxcoach/env/presets/sync-api-client.env'

describe('createSyncApiClientEnv', () => {
    it('leaves both variables unset when they are empty', () => {
        const env = createSyncApiClientEnv({ SYNC_API_URL: '', SYNC_API_TOKEN: '' })

        expect(env.SYNC_API_URL).toBeUndefined()
        expect(env.SYNC_API_TOKEN).toBeUndefined()
    })

    it('rejects a token shorter than 32 characters', () => {
        expect(() => createSyncApiClientEnv({ SYNC_API_TOKEN: 'short-token' })).toThrow()
    })
})
