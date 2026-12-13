// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createSyncApiClientEnv } from '@roxcoach/env/sync-api-client.env'

describe('createSyncApiClientEnv', () => {
    it('leaves all variables unset when they are empty', () => {
        const env = createSyncApiClientEnv({
            SYNC_API_URL: '',
            SYNC_API_TOKEN: '',
            TRIGGER_SECRET_KEY: '',
        })

        expect(env.SYNC_API_URL).toBeUndefined()
        expect(env.SYNC_API_TOKEN).toBeUndefined()
        expect(env.TRIGGER_SECRET_KEY).toBeUndefined()
    })

    it('rejects a token shorter than 32 characters', () => {
        expect(() => createSyncApiClientEnv({ SYNC_API_TOKEN: 'short-token' })).toThrow()
    })
})
